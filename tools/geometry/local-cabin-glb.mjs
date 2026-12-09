import assert from 'node:assert/strict';
import { Mesh,Box3,Matrix4,Vector3,BufferAttribute } from 'three';
import {MeshoptEncoder} from 'meshoptimizer/encoder';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { sha } from './local-reference-review.mjs';
await MeshoptEncoder.ready;

export function compactPart(group) {
  group.updateMatrixWorld(true);
  const toLocal=group.matrixWorld.clone().invert(),byMaterial=new Map();
  group.traverse(child=>{
    if (!child.isMesh) return;
    const geometry=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone();
    geometry.deleteAttribute('uv');
    const transform=toLocal.clone().multiply(child.matrixWorld);
    geometry.applyMatrix4(transform);
    // A baked reflection must retain the outward triangle winding that the
    // renderer would otherwise recover from a negative object scale.
    if(transform.determinant()<0)for(const attribute of Object.values(geometry.attributes)){
      const values=attribute.array,size=attribute.itemSize;
      for(let i=0;i<attribute.count;i+=3)for(let axis=0;axis<size;axis++){
        const a=(i+1)*size+axis,b=(i+2)*size+axis,value=values[a];values[a]=values[b];values[b]=value;
      }
    }
    const list=byMaterial.get(child.material)||[];
    list.push(geometry);
    byMaterial.set(child.material,list);
  });
  group.clear();
  for (const [material,list] of byMaterial) group.add(new Mesh(mergeVertices(mergeGeometries(list)),material));
}

export function compactPositionedPart(group,cache){
 let frame=new Matrix4();
 if(group.children.length===1&&group.children[0].isGroup){
  const child=group.children[0];child.updateMatrix();frame=child.matrix.clone();
  const children=[...child.children];group.clear();for(const object of children)group.add(object);
 }
 compactPart(group);
 return frame.multiply(new Matrix4().fromArray(centerPart(group,cache))).toArray();
}

/** Local coordinates let repeated hardware share glTF accessors instead of copying world-space vertices. */
export function centerPart(group,cache){
 const center=new Box3().setFromObject(group,true).getCenter(new Vector3());
 group.traverse(object=>{
  if(!object.isMesh)return;
  const geometry=object.geometry;geometry.translate(-center.x,-center.y,-center.z);
  for(const name of ['position','normal']){
   const attribute=geometry.getAttribute(name),precision=name==='position'?1e6:1e5;
   for(let i=0;i<attribute.array.length;i++)attribute.array[i]=Math.round(attribute.array[i]*precision)/precision;
  }
  const indices=new Uint32Array(geometry.index.array),[remap,count]=MeshoptEncoder.reorderMesh(indices,true,true);
  for(const [name,attribute]of Object.entries(geometry.attributes)){
   const packed=new attribute.array.constructor(count*attribute.itemSize);
   for(let i=0;i<remap.length;i++)if(remap[i]!==0xffffffff)for(let j=0;j<attribute.itemSize;j++)packed[remap[i]*attribute.itemSize+j]=attribute.array[i*attribute.itemSize+j];
   geometry.setAttribute(name,new BufferAttribute(packed,attribute.itemSize,attribute.normalized));
  }
  geometry.setIndex(Array.from(indices));
  const arrays=[geometry.getAttribute('position').array,geometry.getAttribute('normal').array,geometry.index.array];
  const key=sha(Buffer.concat(arrays.map(array=>Buffer.from(array.buffer,array.byteOffset,array.byteLength))));
  if(cache.has(key)){object.geometry=cache.get(key);geometry.dispose();}else cache.set(key,geometry);
 });
 return new Matrix4().makeTranslation(center.x,center.y,center.z).toArray();
}

/** Adjust one decoded mesh while retaining its original textures and UVs. */
export function fitTexturedMesh(bytes,node,object,adjust,sourceIndex){
 const size=bytes.readUInt32LE(12),doc=JSON.parse(bytes.subarray(20,20+size)),data=bytes.subarray(28+size);
 const source=sourceIndex===undefined?doc.nodes.find(n=>n.name===object.name):doc.nodes[sourceIndex];
 assert(source?.mesh!==undefined);const mesh=doc.meshes[source.mesh];assert.equal(mesh.primitives.length,1);
 const geometry=object.geometry.clone(),positions=geometry.getAttribute('position'),world=new Matrix4().fromArray(node.matrix).multiply(object.matrixWorld),inverse=world.clone().invert(),point=new Vector3();
 const packed=new Float32Array(positions.count*3);
 for(let i=0;i<positions.count;i++){
  point.fromBufferAttribute(positions,i).applyMatrix4(world);adjust(point);point.applyMatrix4(inverse);
  packed.set(point.toArray(),i*3);
 }
 geometry.setAttribute('position',new BufferAttribute(packed,3));geometry.computeVertexNormals();geometry.computeBoundingBox();
 const blocks=[data];let offset=data.length;
 const attribute=(array,type,count,limits={})=>{
  const block=Buffer.from(array.buffer,array.byteOffset,array.byteLength),padding=Buffer.alloc((4-block.length%4)%4),view=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:block.length,target:34962})-1;
  blocks.push(block,padding);offset+=block.length+padding.length;
  return doc.accessors.push({bufferView:view,componentType:5126,count,type,...limits})-1;
 };
 const bounds=geometry.boundingBox,primitive=mesh.primitives[0];
 primitive.attributes.POSITION=attribute(packed,'VEC3',positions.count,{min:bounds.min.toArray(),max:bounds.max.toArray()});
 primitive.attributes.NORMAL=attribute(geometry.getAttribute('normal').array,'VEC3',positions.count);
 doc.buffers[0].byteLength=offset;
 const json=Buffer.from(JSON.stringify(doc)),pad=Buffer.alloc((4-json.length%4)%4,32),header=Buffer.from(bytes.subarray(0,20)),chunk=Buffer.alloc(8);
 header.writeUInt32LE(28+json.length+pad.length+offset,8);header.writeUInt32LE(json.length+pad.length,12);chunk.writeUInt32LE(offset,0);chunk.write('BIN\0',4);
 geometry.dispose();return Buffer.concat([header,json,pad,chunk,...blocks]);
}

// Preserve the previous small asset and reuse repeated hardware meshes.
export function appendGeometry(base, added) {
  function readGlb(bytes) {
    const length=bytes.readUInt32LE(12);
    return {doc:JSON.parse(bytes.subarray(20,20+length)),data:bytes.subarray(28+length)};
  }
  const {doc,data} = readGlb(base);
  const {doc:extra,data:appended} = readGlb(added);
  assert.equal(doc.buffers.length,2);
  assert.equal(extra.buffers.length,2);
  assert(!extra.images?.length);
  const start=doc.nodes.length,materialStart=doc.materials.length;
  const blocks=[data];
  let offset=data.length,fallback=doc.buffers[1].byteLength;
  const cached=new Map();
  const accessors=extra.accessors.map(({bufferView,...attributes})=>{
    const view=extra.bufferViews[bufferView],compressed=view.extensions.EXT_meshopt_compression;
    assert.equal(compressed.buffer,0);
    assert.equal(view.buffer,1);
    const encoded=appended.subarray(compressed.byteOffset,compressed.byteOffset+compressed.byteLength);
    const key=JSON.stringify([attributes,view.target,compressed.mode,compressed.byteStride])+sha(encoded);
    if (cached.has(key)) return cached.get(key);
    const rebased=doc.bufferViews.push({...view,byteOffset:fallback,extensions:{EXT_meshopt_compression:{...compressed,byteOffset:offset}}})-1;
    const padding=(4-encoded.length%4)%4;
    blocks.push(encoded,Buffer.alloc(padding));
    offset+=encoded.length+padding;
    fallback+=view.byteLength+(4-view.byteLength%4)%4;
    const index=doc.accessors.push({...attributes,bufferView:rebased})-1;
    cached.set(key,index);
    return index;
  });
  doc.materials.push(...extra.materials);
  const meshIndexes=extra.meshes.map(mesh=>{
    const primitives=mesh.primitives.map(p=>({...p,
      attributes:Object.fromEntries(Object.entries(p.attributes).map(([key,value])=>[key,accessors[value]])),
      ...(p.indices===undefined?{}:{indices:accessors[p.indices]}),material:p.material+materialStart,
    }));
    const key=JSON.stringify(primitives);
    if (cached.has(key)) return cached.get(key);
    const index=doc.meshes.push({...mesh,primitives})-1;
    cached.set(key,index);
    return index;
  });
  doc.nodes.push(...extra.nodes.map(node=>({...node,...(node.mesh===undefined?{}:{mesh:meshIndexes[node.mesh]}),
    ...(node.children?{children:node.children.map(child=>child+start)}:{})})));
  doc.scenes[doc.scene||0].nodes.push(...extra.scenes[extra.scene||0].nodes.map(node=>node+start));
  doc.buffers[0].byteLength=offset;
  doc.buffers[1].byteLength=fallback;
  const json=Buffer.from(JSON.stringify(doc)),padding=Buffer.alloc((4-json.length%4)%4,32);
  const header=Buffer.from(base.subarray(0,20));
  header.writeUInt32LE(json.length+padding.length,12);
  header.writeUInt32LE(28+json.length+padding.length+doc.buffers[0].byteLength,8);
  const chunk=Buffer.alloc(8);
  chunk.writeUInt32LE(doc.buffers[0].byteLength,0);
  chunk.writeUInt32LE(0x004e4942,4);
  return Buffer.concat([header,json,padding,chunk,...blocks]);
}


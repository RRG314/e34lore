import {MeshoptEncoder} from 'meshoptimizer/encoder';
import {MeshoptDecoder} from 'meshoptimizer/decoder';

// Original geometry-only GLBs from Three's exporter use one tightly packed
// accessor per buffer view. Keep all values, names and transforms intact.
export async function compressGeometryGlb(glb,{normalBits}={}){
  const jsonSize=glb.readUInt32LE(12);
  const doc=JSON.parse(glb.subarray(20,20+jsonSize));
  const original=glb.subarray(28+jsonSize);
  if(doc.buffers.length!==1||doc.images?.length)throw Error('Expected one geometry buffer');
  const ext='EXT_meshopt_compression';
  const normals=new Set(doc.meshes.flatMap(mesh=>mesh.primitives.map(part=>part.attributes.NORMAL)).filter(index=>index!==undefined));
  const blocks=[];
  let offset=0,fallbackOffset=0;
  await MeshoptEncoder.ready;
  for(const [index,view] of doc.bufferViews.entries()){
    const accesses=doc.accessors.filter(accessor=>accessor.bufferView===index);
    if(accesses.length!==1)throw Error('Expected one accessor per geometry buffer view');
    const [accessor]=accesses;
    const mode=view.target===34963?'TRIANGLES':'ATTRIBUTES';
    let stride=mode==='TRIANGLES'?({5123:2,5125:4}[accessor.componentType]):view.byteLength/accessor.count;
    let length=accessor.count*stride;
    // A 16-bit index buffer with an odd element count has two bytes of GLB padding.
    if(!Number.isInteger(stride)||Math.ceil(length/4)*4!==view.byteLength||view.buffer!==0||accessor.byteOffset)
      throw Error('Unexpected geometry stride');
    const start=view.byteOffset||0;
    let input=original.subarray(start,start+length),filter;
    if(normalBits&&normals.has(doc.accessors.indexOf(accessor))&&accessor.componentType===5126){
      if(stride!==12)throw Error('Expected float32 VEC3 normals');
      const floats=new Float32Array(accessor.count*4);
      for(let i=0;i<accessor.count;i++)for(let j=0;j<3;j++)floats[i*4+j]=input.readFloatLE(i*12+j*4);
      stride=8;input=MeshoptEncoder.encodeFilterOct(floats,accessor.count,stride,normalBits);length=input.length;filter='OCTAHEDRAL';
      accessor.componentType=5122;accessor.normalized=true;delete accessor.min;delete accessor.max;view.byteStride=stride;
    }
    const block=Buffer.from(MeshoptEncoder.encodeGltfBuffer(input,
      accessor.count,stride,mode,0));
    const pad=Buffer.alloc((4-block.length%4)%4);
    view.extensions={...view.extensions,[ext]:{
      buffer:0,byteOffset:offset,byteLength:block.length,byteStride:stride,count:accessor.count,mode,...(filter?{filter}:{}),
    }};
    view.buffer=1;
    view.byteOffset=fallbackOffset;fallbackOffset+=Math.ceil(length/4)*4;
    view.byteLength=length;
    blocks.push(block,pad);
    offset+=block.length+pad.length;
  }
  doc.buffers=[{byteLength:offset},{byteLength:fallbackOffset,extensions:{[ext]:{fallback:true}}}];
  doc.extensionsUsed=[...new Set([...(doc.extensionsUsed||[]),ext])];
  doc.extensionsRequired=[...new Set([...(doc.extensionsRequired||[]),ext])];
  if(normalBits){doc.extensionsUsed=[...new Set([...doc.extensionsUsed,'KHR_mesh_quantization'])];doc.extensionsRequired=[...new Set([...doc.extensionsRequired,'KHR_mesh_quantization'])];}
  const json=Buffer.from(JSON.stringify(doc));
  const padding=Buffer.alloc((4-json.length%4)%4,32);
  const header=Buffer.from(glb.subarray(0,20));
  const chunk=Buffer.alloc(8);
  header.writeUInt32LE(28+json.length+padding.length+offset,8);
  header.writeUInt32LE(json.length+padding.length,12);
  chunk.writeUInt32LE(offset,0);
  chunk.writeUInt32LE(0x004e4942,4);
  return Buffer.concat([header,json,padding,chunk,...blocks]);
}

/** Preserve positions and topology while repacking untextured static meshes with 12-bit normals. */
export async function repackGeometryGlb(glb){
  const size=glb.readUInt32LE(12),doc=JSON.parse(glb.subarray(20,20+size)),data=glb.subarray(28+size);
  if(doc.images?.length||doc.skins?.length||doc.animations?.length)throw Error('Expected static untextured geometry');
  const blocks=[];let offset=0;await MeshoptDecoder.ready;
  for(const view of doc.bufferViews){
    const ext=view.extensions?.EXT_meshopt_compression;if(!ext)throw Error('Expected meshopt input');
    const decoded=Buffer.alloc(ext.count*ext.byteStride);
    MeshoptDecoder.decodeGltfBuffer(decoded,ext.count,ext.byteStride,data.subarray(ext.byteOffset,ext.byteOffset+ext.byteLength),ext.mode,ext.filter);
    const pad=Buffer.alloc((4-decoded.length%4)%4);view.buffer=0;view.byteOffset=offset;view.byteLength=decoded.length+pad.length;
    delete view.extensions;blocks.push(decoded,pad);offset+=decoded.length+pad.length;
  }
  doc.buffers=[{byteLength:offset}];doc.extensionsUsed=(doc.extensionsUsed??[]).filter(x=>x!=='EXT_meshopt_compression');doc.extensionsRequired=(doc.extensionsRequired??[]).filter(x=>x!=='EXT_meshopt_compression');
  const json=Buffer.from(JSON.stringify(doc)),pad=Buffer.alloc((4-json.length%4)%4,32),header=Buffer.from(glb.subarray(0,20)),chunk=Buffer.alloc(8);
  header.writeUInt32LE(28+json.length+pad.length+offset,8);header.writeUInt32LE(json.length+pad.length,12);chunk.writeUInt32LE(offset);chunk.writeUInt32LE(0x004e4942,4);
  return compressGeometryGlb(Buffer.concat([header,json,pad,chunk,...blocks]),{normalBits:12});
}

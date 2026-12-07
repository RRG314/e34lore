import fs from 'node:fs';
import {BufferGeometry,BufferAttribute,Matrix4,Mesh,MeshBasicMaterial,Group,Quaternion,Raycaster,Vector3,DoubleSide} from 'three';

/** Query an uncompressed preparation mesh before its textured glTF is compressed. */
export function staticPartSurface(file,name){
 const bytes=fs.readFileSync(file),length=bytes.readUInt32LE(12),doc=JSON.parse(bytes.subarray(20,20+length)),bin=bytes.subarray(28+length);
 const root=new Group(),worlds=new Map();
 const walk=(i,parent)=>{
  const n=doc.nodes[i],local=n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4().compose(new Vector3(...(n.translation??[0,0,0])),new Quaternion(...(n.rotation??[0,0,0,1])),new Vector3(...(n.scale??[1,1,1]))),world=parent.clone().multiply(local);
  worlds.set(i,world);for(const child of n.children??[])walk(child,world);
 };
 for(const n of doc.scenes[doc.scene??0].nodes)walk(n,new Matrix4());
 const read=index=>{
  const a=doc.accessors[index],v=doc.bufferViews[a.bufferView],count=a.type==='VEC3'?3:1,size={5123:2,5125:4,5126:4}[a.componentType];
  if(!size||v.extensions?.EXT_meshopt_compression||a.sparse)throw Error('Surface query needs plain glTF accessors');
  const offset=(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??count*size,values=[];
  for(let i=0;i<a.count;i++)for(let j=0;j<count;j++){const at=offset+i*stride+j*size;values.push(a.componentType===5126?bin.readFloatLE(at):size===2?bin.readUInt16LE(at):bin.readUInt32LE(at));}return values;
 };
 for(const [i,node]of doc.nodes.entries())if(node.name===name&&node.mesh!==undefined)for(const p of doc.meshes[node.mesh].primitives){
  if(p.mode!==undefined&&p.mode!==4)throw Error('Surface is not triangular');
  const geo=new BufferGeometry();geo.setAttribute('position',new BufferAttribute(new Float32Array(read(p.attributes.POSITION)),3));if(p.indices!==undefined)geo.setIndex(read(p.indices));geo.applyMatrix4(worlds.get(i));
  root.add(new Mesh(geo,new MeshBasicMaterial({side:DoubleSide})));
 }
 if(!root.children.length)throw Error('Missing preparation surface: '+name);root.updateMatrixWorld(true);
 return (origin,direction)=>{const hit=new Raycaster(new Vector3(...origin),new Vector3(...direction).normalize()).intersectObject(root,true)[0];return hit?.point.toArray()??null;};
}

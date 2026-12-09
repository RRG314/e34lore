import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

/** Read the editable Blender/FreeCAD surfaces without changing installed datums. */
export async function authoredHeroDetails(family,materials,frames){
 const base='data/digital-twin/source-geometry/hero-details/'+family+'-details';
 const record=JSON.parse(await fs.readFile(base+'.json','utf8')),bytes=await fs.readFile(base+'.glb');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256,'Detailed source mesh differs from its authoring record.');
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');gltf.scene.updateMatrixWorld(true);
 const used=new Set();
 function draw(id,target){
  const part=record.parts[id];if(!part)return false;
  const source=gltf.scene.getObjectByName(part.node);assert(source,'Missing authored component '+id);const group=new T.Group();
  source.traverse(object=>{if(!object.isMesh)return;const key=object.material.name;assert(materials[key],'Unknown authored material '+key);const geometry=object.geometry.clone().applyMatrix4(object.matrixWorld);group.add(new T.Mesh(geometry,materials[key]));});
  assert(group.children.length,'Empty authored component '+id);
  if(!['vehicle','wheel'].includes(part.frame)){assert(frames[part.frame],'Unknown authoring frame '+part.frame);group.applyMatrix4(frames[part.frame]);}
  target.add(group);used.add(id);return true;
 }
 return {draw,record,register(api){for(const [id,part]of Object.entries(record.parts))if(part.definition){const {name,...options}=part.definition;api.add(id,name,()=>{},options);}},assertUsed(){for(const id of Object.keys(record.parts))assert(used.has(id),'Unbound authored component '+id);}};
}

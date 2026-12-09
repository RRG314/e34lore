import fs from 'node:fs/promises';
import path from 'node:path';
import {e92BodySource} from './geometry/e92-source-body.mjs';
const target=path.resolve(process.argv[2]??'work/model-quality');
await fs.mkdir(target,{recursive:true});
const body=await e92BodySource(JSON.parse(await fs.readFile('data/digital-twin/e92-eddie-sources.json','utf8'))),surfaces={};
for(const key of ['Shell005','GrillRim','Grill','Light','Shell011','Shell012','Shell006','Shell007','Shell015','Window002','Window004','Shell013','Shell014']){
 const geometry=body.geometry.get(key);
 surfaces[key]={position:Array.from(geometry.attributes.position.array),normal:Array.from(geometry.attributes.normal.array),index:Array.from(geometry.index.array)};
}
// Fit period cabin trim to the same pinned 2002ti source transform as its body.
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
globalThis.ProgressEvent=class {constructor(type,options){Object.assign(this,{type},options);}};
const doc=JSON.parse(await fs.readFile('work/2002-turbo/source/scene.gltf','utf8'));
doc.buffers[0].uri='data:application/octet-stream;base64,'+(await fs.readFile('work/2002-turbo/source/scene.bin')).toString('base64');
const loader=new GLTFLoader().register(()=>({name:'surface-only',loadMaterial(){return Promise.resolve(new T.MeshStandardMaterial());}}));
const {scene}=await loader.parseAsync(JSON.stringify(doc),'');scene.updateMatrixWorld(true);
const wb=2.5/(.9815+1.1915),h=1.410/(1.187+.004),fit=new T.Matrix4().makeScale(-wb,h,-1.15).setPosition(-.105*wb,.004*h,0);
scene.traverse(o=>{if(o.isMesh&&o.name==='rear_hood__CP_Body_Orange_0'){
 const g=o.geometry.clone().applyMatrix4(fit.clone().multiply(o.matrixWorld));
 surfaces.E20Body={position:Array.from(g.attributes.position.array),normal:Array.from(g.attributes.normal.array),index:Array.from(g.index.array)};
}});
await fs.writeFile(path.join(target,'source-surfaces.json'),JSON.stringify(surfaces));

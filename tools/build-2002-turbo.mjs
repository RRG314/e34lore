import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {MeshoptSimplifier} from 'meshoptimizer';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {compactPart,centerPart} from './geometry/local-cabin-glb.mjs';
import {compressGeometryGlb} from './geometry/compress-glb.mjs';
import {turboExterior,turboRoadWheels} from './geometry/2002-turbo-exterior.mjs';
import {turboPowertrain,turboDrivetrain} from './geometry/2002-turbo-powertrain.mjs';
import {turboChassis,turboAncillaries} from './geometry/2002-turbo-chassis.mjs';
import {turboInterior} from './geometry/2002-turbo-interior.mjs';
import {M} from './geometry/2002-turbo-common.mjs';
import {engineFrame} from './geometry/2002-turbo-datums.mjs';
import {authoredHeroDetails} from './geometry/authored-hero-details.mjs';
import {smoothSurfaceNormals} from './geometry/surface-normals.mjs';
import {heroBayDetails} from './geometry/hero-bay-details.mjs';
const details=await authoredHeroDetails('e20',{...M,polished:M.chrome},{'m10-engine':engineFrame});

const sourceRoot=path.resolve(process.argv[2]??'work/2002-turbo/source');
const output=path.resolve(process.argv[3]??'public/models/e20-lore/r1');
const sourceRecord=JSON.parse(await fs.readFile('data/digital-twin/2002-turbo-sources.json','utf8'));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=async name=>fs.readFile(path.join(sourceRoot,name));
const sourceBytes=await read('scene.gltf'),bin=await read('scene.bin'),license=await read('license.txt');
assert.equal(sha(sourceBytes),'149e4406ec4b13c91d552d9f2af548fafe6d34207e21e16602b70289ba117ec0','The source model differs from the reviewed archive.');
assert.equal(sha(bin),'2c4dba2dc66b2041395c698827e41070b83159ff23e8ecdba20f84f00b4a05da','The source geometry differs from the reviewed archive.');
assert.equal(sha(license),'263162a59cbaeb17d09afafde714e2e80a25044c21f8c7025c6a27d8bebef438','The source license differs from the reviewed archive.');
assert(license.toString().includes('CC-BY-4.0')&&license.toString().includes('be22631374fd4cf086be3a6271cb6838'),'Use the reviewed creator archive, including its license.');
const doc=JSON.parse(sourceBytes.toString());
assert.equal(doc.asset.extras?.source,'https://sketchfab.com/3d-models/bmw-2002ti-be22631374fd4cf086be3a6271cb6838');
doc.buffers[0].uri='data:application/octet-stream;base64,'+bin.toString('base64');
globalThis.ProgressEvent=class {constructor(type,options){Object.assign(this,{type},options);}};
globalThis.FileReader=class {async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();}};
const loader=new GLTFLoader().register(parser=>({name:'e20-source-materials',loadMaterial(i){
 const m=parser.json.materials[i],p=m.pbrMetallicRoughness??{};
 return Promise.resolve(new T.MeshStandardMaterial({name:m.name,color:new T.Color(...(p.baseColorFactor??[1,1,1]).slice(0,3)),metalness:p.metallicFactor??0,roughness:p.roughnessFactor??.5}));
}}));
const {scene}=await loader.parseAsync(JSON.stringify(doc),'');scene.updateMatrixWorld(true);
await MeshoptSimplifier.ready;
const wheelbase=2.5/(.9815+1.1915),height=1.410/(1.187+.004);
const fit=new T.Matrix4().makeScale(-wheelbase,height,-1.15).setPosition(-.105*wheelbase,.004*height,0);
const sourceMeshes=new Map();
scene.traverse(mesh=>{
 if(!mesh.isMesh)return;
 const g=mesh.geometry.clone();g.applyMatrix4(fit.clone().multiply(mesh.matrixWorld));
 for(const attr of Object.keys(g.attributes))if(!['position','normal'].includes(attr))g.deleteAttribute(attr);
 if(mesh.name==='rear_hood__CP_Body_Orange_0')smoothSurfaceNormals(g,52);
 sourceMeshes.set(mesh.name,g);
});
const nodes=[],partGroups={body:new T.Group(),mechanical:new T.Group()},geometryCache=new Map();
const identity=new T.Matrix4().toArray();
const sourceIds=new Set(sourceRecord.sources.map(s=>s.id));
const nodeById=new Map();
function assembly(id,name,parent='vehicle',systems=[],description){
 assert(!nodeById.has(id),'Duplicate identity '+id);
 const n={id,name,parentId:parent,kind:id.startsWith('system:')?'system':'assembly',systemIds:systems,assetId:null,meshNames:[],matrix:identity,bounds:null,internal:false,canonicalId:null,oem:null,guideIds:[],thumbnail:null,...(description?{description}:{})};
 nodes.push(n);nodeById.set(id,n);return id;
}
assembly('vehicle','1974 BMW 2002 Turbo',null,[],sourceRecord.geometryBasis);
for(const [id,name,description]of [
 ['body','Body, opening panels and trim','Steel body, Turbo flares, air dam, rear spoiler and Motorsport stripes.'],
 ['glazing','Glass and window seals','Opening-door glazing and fixed front and rear windows.'],
 ['structure','Floor and body structure','Floor, tunnel, bulkheads, rails and suspension mounting structure.'],
 ['engine','M10 engine','Single overhead camshaft, four 89 mm bores and 80 mm stroke.'],
 ['turbo','KKK turbocharger','Period compressor, turbine, lubrication and pressure-limiting components.'],
 ['transmission','Clutch and four-speed gearbox','Manual transmission, dry clutch and mechanical selector linkage.'],
 ['driveline','Driveshaft and final drive','Two-piece shaft, flexible coupling, limited-slip differential and half shafts.'],
 ['suspension','Suspension','Front MacPherson struts and rear semi-trailing arms.'],
 ['front-suspension','Front suspension','Struts, control arms, radius rods and anti-roll bar.'],
 ['rear-suspension','Rear suspension','Carrier, semi-trailing arms, springs and dampers.'],
 ['steering','Steering box and linkage','Worm-and-roller steering, centre link, idler and tie rods.'],
 ['wheels','Wheels and tires','Styled steel 13-inch wheels and 185/70 R13 tires.'],
 ['brakes','Disc and drum brakes','Four-piston front disc brakes and rear drums with parking brake.'],
 ['cooling','Cooling system','Radiator, mechanically driven fan, water pump, thermostat and hoses.'],
 ['lubrication','Lubrication','Oil pump, pickup, sump, filter and oil cooler.'],
 ['fuel','Fuel delivery and injection','Tank, electric delivery pump and mechanical Kugelfischer injection.'],
 ['exhaust','Exhaust','Turbo outlet, pipework, silencers and hangers.'],
 ['interior','Interior','Seats, dashboard, controls, floor, trim and belts.'],
 ['hvac','Heating and ventilation','Heater matrix, blower, casing, ducts, seals and clips.'],
 ['electrical','Electrical','Battery, charging and starting components, lights and representative looms.'],
 ['luggage','Trunk and spare wheel','Floor, spare wheel, fuel tank cover, trim and jack.'],
 ])assembly('system:'+id,name,'vehicle',[],description);

function add(id,name,draw,options={}){
 assert(!nodeById.has(id),'Duplicate component '+id);
 const g=new T.Group();g.name=id.replaceAll(/[^a-zA-Z0-9_-]/g,'_');if(!details.draw(id,g))draw(g);g.updateMatrixWorld(true);
 assert(g.children.length,'Empty geometry '+id);
 const source=options.sourceGeometry===true,assetId=source?'body:2002ti':'authored:2002-turbo';
 compactPart(g);
 if(source)g.traverse(o=>{
  if(!o.isMesh||o.geometry.index.count<2500||o.material===M.paint)return;
  const geo=o.geometry,indices=Uint32Array.from(geo.index.array),target=Math.max(1200,Math.floor(indices.length*.22/3)*3);
  const [simplified]=MeshoptSimplifier.simplify(indices,geo.attributes.position.array,3,target,.0006,['LockBorder','ErrorAbsolute']);
  geo.setIndex(Array.from(simplified));
 });
 const matrix=centerPart(g,geometryCache),bounds=new T.Box3().setFromObject(g,true);
 const systems=options.systems??[],exterior=options.exterior??(systems.includes('system:body')&&!systems.includes('system:interior'));
 let paint=false;g.traverse(o=>{if(o.isMesh&&o.material===M.paint)paint=true;});
 const n={id,name,parentId:options.parent??'vehicle',kind:'component',systemIds:systems,assetId,meshNames:[g.name],matrix,
  bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},internal:options.internal??false,canonicalId:null,oem:null,guideIds:[],thumbnail:null,
  exterior,paintSurface:paint,displayDirection:options.shift??[0,.5,0],
  ...(options.behindTrim?{behindTrim:true}:{}),...(options.cabinVisible?{cabinVisible:true}:{}),...(options.cabinGlazing?{cabinGlazing:true}:{}),
  ...(options.description?{description:options.description}:{}),
  evidence:{basis:options.basis??(source?'photo-matched':'illustrative'),sourceIds:options.sources??['bmw-m-turbo','bmw-brochure']},
 };
 for(const source of n.evidence.sourceIds)assert(sourceIds.has(source),'Unknown evidence source '+source);
 nodes.push(n);nodeById.set(id,n);partGroups[source?'body':'mechanical'].add(g);
 return id;
}
const vertex=(g,index)=>({p:new T.Vector3().fromBufferAttribute(g.attributes.position,index),n:new T.Vector3().fromBufferAttribute(g.attributes.normal,index)});
function cut(poly,plane,inside){
 const out=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],da=plane(a.p)*(inside?1:-1),db=plane(b.p)*(inside?1:-1),ain=da>=-1e-8,bin=db>=-1e-8;
  if(ain)out.push(a);
  if(ain!==bin){const t=da/(da-db);out.push({p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t).normalize()});}
 }return out;
}
function partition(poly,planes){
 let current=poly;const outside=[];
 for(const plane of planes){if(current.length<3)break;const excluded=cut(current,plane,false);if(excluded.length>=3)outside.push(excluded);current=cut(current,plane,true);}
 return {inside:current.length>=3?[current]:[],outside};
}
function sourceIslands(name){
 const g=sourceMeshes.get(name);assert(g,name);const a=g.attributes.position,idx=g.index.array,parent=new Map(),key=i=>[a.getX(i),a.getY(i),a.getZ(i)].map(v=>Math.round(v*1e5)).join(',');
 function find(i){const p=parent.get(i);if(p===i)return i;const root=find(p);parent.set(i,root);return root;}
 for(let i=0;i<a.count;i++)parent.set(key(i),key(i));
 for(let i=0;i<idx.length;i+=3){const p=find(key(idx[i]));for(let j=1;j<3;j++)parent.set(find(key(idx[i+j])),p);}
 const groups=new Map();for(let i=0;i<idx.length;i+=3){const p=find(key(idx[i]));if(!groups.has(p))groups.set(p,[]);groups.get(p).push(...idx.slice(i,i+3));}
 return [...groups.values()].map(indices=>{const copy=g.clone();copy.setIndex(indices);const b=new T.Box3();for(const i of indices)b.expandByPoint(new T.Vector3().fromBufferAttribute(a,i));return {geometry:copy,triangles:indices.length/3,center:b.getCenter(new T.Vector3())};});
}
function sourcePart(id,name,input,options={}){
 const original=typeof input==='string'?sourceMeshes.get(input):input?.geometry;assert(original,'Missing source '+input);
 const g=new T.BufferGeometry(),positions=[],normals=[],idx=original.index.array;
 for(let i=0;i<idx.length;i+=3){
  let polygons=[[vertex(original,idx[i]),vertex(original,idx[i+1]),vertex(original,idx[i+2])]];
  if(options.exclude)polygons=polygons.flatMap(p=>partition(p,options.exclude).outside);
  if(options.include)polygons=polygons.flatMap(p=>partition(p,options.include).inside);
  for(const p of polygons)for(let j=1;j<p.length-1;j++)for(const v of [p[0],p[j],p[j+1]]){const point=v.p.clone();if(options.inset){point.x+=options.inset[0];point.y+=options.inset[1];point.z+=options.inset[2];}if(options.fitGlazing){const side=Math.sign(point.z),p=side?bodyPoint(point.x,point.y,side,0,false):null;if(p&&p[2]*side>0&&point.z*side>p[2]*side-.001)point.z=p[2]-side*.001;}positions.push(...point.toArray());normals.push(...(options.inward?v.n.clone().negate():v.n).toArray());}
 }
 assert(positions.length,'Source clip is empty '+id);g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 const geometry=mergeVertices(g,.000001);g.dispose();if(options.fitGlazing)geometry.computeVertexNormals();
 if(options.inward){const idx=geometry.index;for(let i=0;i<idx.count;i+=3){const b=idx.getX(i+1);idx.setX(i+1,idx.getX(i+2));idx.setX(i+2,b);}}
 const material=options.material??M.paint;
 add(id,name,group=>group.add(new T.Mesh(geometry,material)),{...options,sourceGeometry:true,cabinGlazing:material===M.glass});
}
// Index projected triangles once. Fitting repeated trim vertices must not raycast
// the entire body thousands of times during authoring.
function surfaceSampler(geometry,axis){
 const a=geometry.attributes.position,index=geometry.index,axes=[0,1,2].filter(v=>v!==axis),bins=new Map(),step=.05;
 const coord=(i,k)=>a.getComponent(i,k),triangles=[];
 for(let i=0;i<index.count;i+=3){
  const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)],p=ids.map(id=>[coord(id,axes[0]),coord(id,axes[1]),coord(id,axis)]),[v,w,t]=p;
  const den=(w[1]-t[1])*(v[0]-t[0])+(t[0]-w[0])*(v[1]-t[1]);if(Math.abs(den)<1e-12)continue;
  const n=triangles.push({p,den})-1;
  for(let x=Math.floor(Math.min(...p.map(p=>p[0]))/step);x<=Math.floor(Math.max(...p.map(p=>p[0]))/step);x++)for(let y=Math.floor(Math.min(...p.map(p=>p[1]))/step);y<=Math.floor(Math.max(...p.map(p=>p[1]))/step);y++){const key=x+','+y;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(n);}
 }
 return(x,y,side=1)=>{
  let best=null;for(const n of bins.get(Math.floor(x/step)+','+Math.floor(y/step))??[]){const {p:[a,b,c],den}=triangles[n],u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den;
   if(u< -1e-7||v< -1e-7||u+v>1+1e-7)continue;const value=u*a[2]+v*b[2]+(1-u-v)*c[2];if(best===null||value*side>best*side)best=value;
  }return best;
 };
}
const sideSurface=surfaceSampler(sourceMeshes.get('rear_hood__CP_Body_Orange_0'),2),roofSurface=surfaceSampler(sourceMeshes.get('rear_hood__CP_Body_Orange_0'),1);
function bodyPoint(x,y,side,offset=.003,required=true){
 const z=sideSurface(x,y,side);if(z===null&&!required)return null;
 assert(z!==null,`A body fitting has no supporting surface at ${x}, ${y}`);return[x,y,z+side*offset];
}
function topPoint(x,z,offset=0){
 const y=roofSurface(x,z);assert(y!==null,`A top fitting has no supporting surface at ${x}, ${z}`);return[x,y+offset,z];
}
const surfaceMeshes=new Map();
function surfacePoint(name,y,z,front,offset=0){
 let sample=surfaceMeshes.get(name);if(!sample){sample=surfaceSampler(sourceMeshes.get(name),0);surfaceMeshes.set(name,sample);}
 const x=sample(y,z,front?1:-1);return x===null?null:[x+(front?offset:-offset),y,z];
}
function windscreenBase(z){const p=surfacePoint('front_windshield_CP_Glass_0',.932,z,true);assert(p,'Missing windscreen base reference');p[0]-=.014;p[1]-=.018;const roof=roofSurface(p[0],z);if(roof!==null&&roof<1.1)p[1]=Math.min(p[1],roof-.008);return p;}
const fasciaPoint=(y,z,offset=.002)=>surfacePoint('front_panel_CP_Black_0',y,z,true,offset);
function rearPoint(y,z,offset=0){
 const raw=(v)=>surfacePoint('rear_hood__CP_Body_Orange_0',v,z,false);
 let p=raw(y);
 if(!p||p[0]>-1.9){
  const nearby=[raw(y-.105),raw(y+.105)].filter(p=>p&&p[0]<-1.9);
  assert(nearby.length,'A rear fitting has no supporting panel');p=[nearby.reduce((sum,p)=>sum+p[0],0)/nearby.length,y,z];
 }
 p[0]-=offset;return p;
}
function pillarPoint(side,y,inset=0){const a=bodyPoint(-.43,.88,side,0),b=topPoint(-.43,side*.515,-.008),t=(y-a[1])/(b[1]-a[1]);return[-.43,y,a[2]+(b[2]-a[2])*t-side*inset];}
const api={add,assembly,detailPart:details.draw,sourcePart,sourceIslands,bodyPoint,topPoint,rearPoint,fasciaPoint,pillarPoint,windscreenBase};
const panels=turboExterior(api);turboRoadWheels(api);turboPowertrain(api);turboDrivetrain(api);turboChassis(api);turboAncillaries(api);turboInterior({...api,panels});details.register(api);heroBayDetails(api,'e20',M);
details.assertUsed();
// Opening-panel hinge frames are in the same installed coordinates as all trim.
const openingPanels=[
 {id:panels.hood,label:'Hood',pivot:[1.82,.79,0],axis:[0,0,1],angle:-68,slide:[0,0,0]},
 {id:panels.doorLeft,label:'Left door',pivot:[.68,.56,-.748],axis:[0,1,0],angle:-67,slide:[0,0,0]},
 {id:panels.doorRight,label:'Right door',pivot:[.68,.56,.748],axis:[0,1,0],angle:67,slide:[0,0,0]},
 {id:'e20:dashboard:glovebox',label:'Glove box',pivot:[.54,.662,.32],axis:[0,0,1],angle:68,slide:[0,0,0],camera:{position:[-.10,1.02,.33],target:[.59,.72,.32]}},
 {id:panels.trunk,label:'Trunk',pivot:[-1.47,.89,0],axis:[0,0,1],angle:-63,slide:[0,0,0]},
];
const credits=[
 {author:'Kemal Çolak',url:'https://sketchfab.com/colakart',license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/'},
 {author:'E34 Lore',url:'https://github.com/RRG314/e34lore',license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/'},
 {author:'MAGENTA Ltd. — Helvetiker / MgOpen',url:'https://github.com/mrdoob/three.js/tree/dev/examples/fonts',license:'MgOpen font license',licenseUrl:'https://github.com/mrdoob/three.js/blob/dev/examples/fonts/LICENSE'},
];
const assets=[],files=[];await fs.mkdir(output,{recursive:true});
let triangles=0,meshes=0;
for(const [key,root]of Object.entries(partGroups)){
 root.traverse(o=>{if(o.isMesh){triangles+=o.geometry.index.count/3;meshes++;}});
 const raw=Buffer.from(await new GLTFExporter().parseAsync(root,{binary:true,onlyVisible:false}));
 const bytes=await compressGeometryGlb(raw,{normalBits:12}),digest=sha(bytes),file=digest+'.glb';
 await fs.writeFile(path.join(output,file),bytes);
 assets.push({id:key==='body'?'body:2002ti':'authored:2002-turbo',url:'/models/e20-lore/r1/'+file,bytes:bytes.length,sha256:digest});files.push(file);
}
const manifest={schemaVersion:2,units:'m',id:'e20-2002-turbo',revision:1,reference:'1974 BMW 2002 Turbo · four-speed manual',mechanicalExplosion:true,explosionLayout:'components',studioLighting:true,
 vehicleReference:{id:'e20-2002-turbo',year:1974,model:'2002 Turbo',body:'Two-door sedan',engine:'M10 turbo',transmission:'Manual'},
 cabin:{driver:{position:[-.20,1.09,-.32],target:[.64,.82,-.28]},rear:{position:[-.80,1.05,0],target:[.52,.81,0]},movement:{min:[-1.12,.37,-.61],max:[.64,1.32,.61]}},
 openingPanels,steering:{maxAngle:28,groups:[
  ...[-1,1].map(s=>({ids:[`wheel:front-${s<0?'left':'right'}`,`e20:brake:front-${s<0?'left':'right'}`,`e20:front-${s<0?'left':'right'}:strut:tube`],pivot:[1.25,.2946,s*.60],axis:[0,.526,-s*.08],ratio:1})),
  {ids:['e20:interior:steering-wheel'],pivot:[.30,.895,-.32],axis:[-.92,.39,0],ratio:18},
 ]},assets,nodes,credit:credits[0],credits,sources:sourceRecord.sources,limits:sourceRecord.geometryBasis};
const encoded=Buffer.from(JSON.stringify(manifest)),digest=sha(encoded),file='manifest.'+digest+'.json';await fs.writeFile(path.join(output,file),encoded);files.push(file);
const release={id:manifest.id,revision:manifest.revision,manifestUrl:'/models/e20-lore/r1/'+file,sha256:digest,renderableCount:nodes.filter(n=>n.assetId).length,assetBytes:assets.reduce((n,a)=>n+a.bytes,0),label:'2002 Turbo · Motorsport',year:1974,model:'2002 Turbo',body:'Two-door sedan',engine:'M10 turbo',transmission:'Manual'};
await fs.writeFile('data/digital-twin/2002-turbo-reference.json',JSON.stringify(release,null,2)+'\n');
const worldBounds=new T.Box3();for(const n of nodes.filter(n=>n.assetId))worldBounds.union(new T.Box3(new T.Vector3(...n.bounds.min),new T.Vector3(...n.bounds.max)).applyMatrix4(new T.Matrix4().fromArray(n.matrix)));
const coverage={vehicle:sourceRecord.vehicle,release,sourceArchive:{gltfSha256:sha(sourceBytes),bufferSha256:sha(bin),licenseSha256:sha(license)},
 editableSources:['tools/build-2002-turbo.mjs','tools/digital-twin/hero_castings.py','tools/digital-twin/hero_coachwork.py','tools/digital-twin/hero_interiors.py','tools/geometry/hero-bay-details.mjs','tools/geometry/surface-normals.mjs','tools/prepare-hero-detail-sources.mjs','data/digital-twin/source-geometry/hero-details/e20-details.glb','data/digital-twin/source-geometry/hero-details/e20-details.json'],
 runtimeSurfaceTextures:{resolution:64,patterns:['cast metal','vinyl','rubber','cloth'],externalTextureBytes:0},
 componentCount:release.renderableCount,assemblyCount:nodes.filter(n=>!n.assetId&&!n.id.startsWith('system:')).length,triangles,meshCount:meshes,textureBytes:0,textureCount:0,
 installedBounds:{min:worldBounds.min.toArray(),max:worldBounds.max.toArray()},
 systems:nodes.filter(n=>n.kind==='system').map(n=>({id:n.id,name:n.name,components:nodes.filter(p=>p.assetId&&p.systemIds.includes(n.id)).length})),
 geometryBasisCounts:Object.fromEntries(['published-dimensions','photo-matched','illustrative'].map(basis=>[basis,nodes.filter(n=>n.evidence?.basis===basis).length])),
 components:nodes.filter(n=>n.assetId).map(({id,name,parentId,evidence})=>({id,name,parentId,...evidence})),
 limits:[sourceRecord.geometryBasis,'No OEM catalog bindings, repair instructions, scanner recognition claims or maintenance database are supplied for this demonstration vehicle.','The represented harness branches do not establish circuit diagrams or pinouts.','This is a road-car reference, not a reconstruction of a business-owned vehicle.'],
};
await fs.writeFile('data/digital-twin/2002-turbo-coverage.json',JSON.stringify(coverage,null,2)+'\n');
const fontNotice=await fs.readFile('data/digital-twin/standards/helvetiker/LICENSE.txt','utf8');
await fs.writeFile(path.join(output,'NOTICE.txt'),sourceRecord.assetReview[1].attribution+'\nSource: '+sourceRecord.assetReview[1].url+'\nLicense: https://creativecommons.org/licenses/by/4.0/\nChanges: '+sourceRecord.assetReview[1].changes+'\n\nOriginal reconstruction: E34 Lore, CC BY 4.0, to the extent applicable. Vehicle names and marks identify the reference and do not imply endorsement.\n\nGeometric lettering uses the following font license:\n'+fontNotice);
// Keep one generated revision during development, never accumulate iterations.
for(const entry of await fs.readdir(output))if(/^(?:manifest\.)?[a-f0-9]{64}\.(?:glb|json)$/.test(entry)&&!files.includes(entry))await fs.unlink(path.join(output,entry));
console.log(JSON.stringify({release,triangles,meshCount:meshes,bounds:coverage.installedBounds,geometryBasisCounts:coverage.geometryBasisCounts},null,2));

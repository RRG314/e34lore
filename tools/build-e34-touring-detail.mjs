import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {Box3, Color, DoubleSide, Group, Matrix4, MeshStandardMaterial,Raycaster,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {build} from 'esbuild';
import {siteContent} from '../scripts/site-content.mjs';
import {appendGeometry, compactPart,centerPart,fitTexturedMesh} from './geometry/local-cabin-glb.mjs';
import {compressGeometryGlb} from './geometry/compress-glb.mjs';
import {immutable, readJson, replaceJson, sha, linkAssemblyManuals} from './geometry/local-reference-review.mjs';
import {touringCabin,e34FrontRoofFittings} from './geometry/e34-touring-cabin.mjs';
import {engineConnections, engineConnectionSources} from './geometry/e34-engine-connections.mjs';
import {box, visualMaterials as M} from './geometry/525i-visual-details.mjs';
import {loft, pin as rod} from './geometry/525i-fabrication.mjs';
import {addEngineBay} from './geometry/525i-engine-bay.mjs';
import {cutCabinOpenings} from './geometry/cut-cabin-openings.mjs';
import {e34Console} from './geometry/center-console.mjs';
import {touringLevelControl,touringStrutMounts,touringHydraulicSources} from './geometry/e34-touring-suspension.mjs';
import {zf5hp18Sump,zfManualServicePlugs} from './geometry/zf-5hp18-sump.mjs';
import {build525iFrontBrakes} from './geometry/525i-front-brakes.mjs';
import {buildRearBrakes} from './geometry/rear-brakes.mjs';

const {publicDir}=siteContent(),root='work/e34-detail-candidate';
const excludedPositions=new Set((await readJson('data/catalog-position-exclusions.json')).excludedPositions);
let previousReceipt={releases:[],archives:[],files:[]};
try {previousReceipt=await readJson(root+'/review.json');}catch(error){if(error.code!=='ENOENT')throw error;}
const firstRevision=Number(process.argv[2]??Math.max(2100,...previousReceipt.releases.filter(r=>r.body==='Touring').map(r=>r.revision))+1);
const sedanRevision=Number(process.argv[3]??Math.max(1062,...previousReceipt.releases.filter(r=>r.id==='e34-525i-sedan-automatic').map(r=>r.revision))+1);
assert(Number.isSafeInteger(firstRevision)&&firstRevision>=2100&&firstRevision<2200);
assert(Number.isSafeInteger(sedanRevision)&&sedanRevision>=1063&&sedanRevision<2000);
await fs.mkdir(root,{recursive:true});
globalThis.FileReader=class {async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();}};
const bundle=await build({stdin:{contents:"export {parseReference,visibleNodes,defaultView,members,toggleOpening} from './src/digital-twin/public/model.ts';export {availableAssemblyServices,assemblyCatalogParts,assemblyGeometryParts,assemblyProcedures} from './src/digital-twin/public/assembly-service.ts';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const {parseReference,visibleNodes,defaultView,members,toggleOpening,availableAssemblyServices,assemblyCatalogParts,assemblyGeometryParts,assemblyProcedures}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const sedanReceipt=await readJson('work/525i-service-candidate/fit-review.json');
assert(sedanRevision>sedanReceipt.release.revision,'Use a newer sedan revision');
async function assetBytes(asset) {
  for(const p of [root+'/'+asset.url.split('/').at(-1),'work/525i-service-candidate/'+asset.url.split('/').at(-1),publicDir+asset.url]) {
    try {const bytes=await fs.readFile(p);assert.equal(sha(bytes),asset.sha256);return bytes;}
    catch(e){if(e.code!=='ENOENT')throw e;}
  }
  throw Error('Missing source '+asset.url);
}
const sedan=JSON.parse(await assetBytes({...sedanReceipt.release,url:sedanReceipt.release.manifestUrl}));
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(parser=>({
  name:'e34-static-materials',loadMaterial(index){
    const source=parser.json.materials[index],p=source.pbrMetallicRoughness??{},rgba=p.baseColorFactor??[1,1,1,1];
    return Promise.resolve(new MeshStandardMaterial({name:source.name??'E34 component',color:new Color(...rgba.slice(0,3)),
      metalness:p.metallicFactor??1,roughness:p.roughnessFactor??1,opacity:rgba[3],transparent:source.alphaMode==='BLEND',
      ...(source.doubleSided?{side:DoubleSide}:{})}));
  },
}));
const identity=new Matrix4().toArray();
const bounds=object=>{const b=new Box3().setFromObject(object,true);return {min:b.min.toArray(),max:b.max.toArray()};};
const partGeometryCache=new Map();
const installedBox=node=>new Box3().setFromArray([...node.bounds.min,...node.bounds.max]).applyMatrix4(new Matrix4().fromArray(node.matrix));
const enclosingBody=node=>node.assetId&&(node.id.startsWith('e34body:')||node.assetId.startsWith('assembled:body-touring'))&&
  !node.id.endsWith('-trim')&&!/mirror|body-trim|wiper|inner-frame/.test(node.id);
async function roofEnvelope(model){
  const roof=new Group(),loaded=new Map();
  for(const node of model.nodes.filter(enclosingBody)){
    if(!loaded.has(node.assetId))loaded.set(node.assetId,(await loader.parseAsync(Uint8Array.from(await assetBytes(model.assets.find(a=>a.id===node.assetId))).buffer,'')).scene);
    const scene=loaded.get(node.assetId);scene.updateMatrixWorld(true);
    const group=new Group();
    for(const name of node.meshNames){const object=scene.getObjectByName(name),copy=object.clone(true);object.matrixWorld.decompose(copy.position,copy.quaternion,copy.scale);group.add(copy);}
    group.applyMatrix4(new Matrix4().fromArray(node.matrix));roof.add(group);
  }
  roof.updateMatrixWorld(true);const ray=new Raycaster(),sample=new Vector3();
  const point=(sample,strict=false)=>{
    if(sample.y<1.26)return;
    ray.set(new Vector3(sample.x,2,sample.z),new Vector3(0,-1,0));
    const hit=ray.intersectObject(roof,true).find(hit=>hit.point.y>1.26);
    if(strict)assert(hit,'Roof trim lies outside the retained body: '+sample.toArray());
    if(hit)sample.y=Math.min(sample.y,hit.point.y-.014);
  };
  const fit=group=>group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const geometry=mesh.geometry,positions=geometry.getAttribute('position');
    for(let i=0;i<positions.count;i++){
      sample.fromBufferAttribute(positions,i);point(sample,true);positions.setY(i,sample.y);
    }
    positions.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingBox();
  });
  fit.point=point;return fit;
}
async function cabinSideEnvelope(model){
  const shell=new Group(),loaded=new Map();
  for(const node of model.nodes.filter(enclosingBody)){
    if(!loaded.has(node.assetId))loaded.set(node.assetId,(await loader.parseAsync(Uint8Array.from(await assetBytes(model.assets.find(a=>a.id===node.assetId))).buffer,'')).scene);
    const scene=loaded.get(node.assetId);scene.updateMatrixWorld(true);const group=new Group();
    for(const name of node.meshNames){const object=scene.getObjectByName(name),copy=object.clone(true);object.matrixWorld.decompose(copy.position,copy.quaternion,copy.scale);group.add(copy);}
    group.applyMatrix4(new Matrix4().fromArray(node.matrix));shell.add(group);
  }
  shell.updateMatrixWorld(true);const ray=new Raycaster(),samples=new Map();
  return point=>{
    if(point.y<.85||Math.abs(point.z)<.25)return;
    const sign=Math.sign(point.z),key=[point.x,point.y,sign].join(':');
    if(!samples.has(key)){
      ray.set(new Vector3(point.x,point.y,sign*2),new Vector3(0,0,-sign));
      samples.set(key,ray.intersectObject(shell,true).find(hit=>hit.point.z*sign>0)?.point.z);
    }
    const outside=samples.get(key);
    if(outside!==undefined)point.z=sign*Math.min(Math.abs(point.z),Math.max(0,Math.abs(outside)-.012));
  };
}
const touringBasePin=(await readJson('data/digital-twin/vehicle-references.json')).find(pin=>pin.body==='Touring');
const touringBase=JSON.parse(await assetBytes({...touringBasePin,url:touringBasePin.manifestUrl})),fitCabinSide=await cabinSideEnvelope(touringBase);
const sharedRoof=await roofEnvelope(touringBase);
const fitSharedPoint=point=>{fitCabinSide(point);sharedRoof.point(point);fitCabinSide(point);};
const sharedScope=/^system:(?:front-seat-|dashboard-trim|door-trim-|carpet-trim|center-console|front-seat-belts|hvac)/;
const sharedNode=n=> n.assetId&&n.id!=='e34sys:heater-hoses'&&(
  n.systemIds.some(s=>sharedScope.test(s))||
  ['e34sys:dashboard','e34sys:instrument-cluster','e34sys:steering-wheel','e34sys:steering-column','e34sys:cabin-carpet',
    'e34sys:floor-pan','e34sys:firewall','e34sys:transmission-tunnel','e34sys:sill-1','e34sys:sill--1','e34sys:handbrake-lever',
    'e34trim:glove-box-door','e34trim:glove-box-bin','e34trim:storing-partition','e34sys:pedal-box','e34auto:brake-pedal-pad'].includes(n.id)||
  /^e34trim:(?:a-pillar|b-pillar|door-opening-seal|shoulder-|belt-height|belt-adjuster|front-belt|front-buckle)/.test(n.id)
);
const shared=sedan.nodes.filter(sharedNode).map(n=>structuredClone(n));
function fitFrontDoorTrim(nodes) {
  for(const n of nodes) {
    const side=n.systemIds?.includes('system:door-trim-front-left')?-1:n.systemIds?.includes('system:door-trim-front-right')?1:0;
    if(side&&n.assetId&&!n.id.startsWith('e34body:'))n.matrix[14]+=side*.105;
  }
}
fitFrontDoorTrim(shared);
const subset=new Group(),sharedId='authored:e34-shared-cabin';
const sourceAssets=new Map();
// Retain the small textured dashboard/seats asset. Other shared parts are
// exported as a single geometry subset rather than loading the entire M50 bay.
for(const assetId of new Set(shared.map(n=>n.assetId))) {
  const a=sedan.assets.find(a=>a.id===assetId);
  sourceAssets.set(assetId,structuredClone(a));
  if(assetId==='assembled:body-v7')continue;
  const {scene}=await loader.parseAsync(Uint8Array.from(await assetBytes(a)).buffer,'');
  scene.updateMatrixWorld(true);
  const used=new Set();
  for(const node of shared.filter(n=>n.assetId===assetId))for(const name of node.meshNames) {
    if(used.has(name))continue;
    const object=scene.getObjectByName(name);assert(object,name);
    const clone=object.clone(true);object.matrixWorld.decompose(clone.position,clone.quaternion,clone.scale);
    if(/^e34trim:(?:[ab]-pillar-|door-opening-seal-)/.test(node.id)){
      clone.updateMatrixWorld(true);
      clone.traverse(mesh=>{
        if(!mesh.isMesh)return;
        mesh.geometry=mesh.geometry.clone();const position=mesh.geometry.getAttribute('position'),point=new Vector3(),world=new Matrix4().fromArray(node.matrix).multiply(mesh.matrixWorld),inverse=world.clone().invert();
        for(let i=0;i<position.count;i++){point.fromBufferAttribute(position,i).applyMatrix4(world);fitSharedPoint(point);point.applyMatrix4(inverse);position.setXYZ(i,...point.toArray());}
        position.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingBox();
      });
      node.bounds=bounds(clone);
    }
    if(/^e34sys:front-seat-(?:-?1)(?::(?:backrest|headrest))?$/.test(node.id))clone.traverse(mesh=>{
      if(!mesh.isMesh)return;
      mesh.material=mesh.material.clone();mesh.material.color.set('#30332f');mesh.material.roughness=.76;mesh.material.metalness=0;
    });
    subset.add(clone);used.add(name);
  }
}
{
  const source=sourceAssets.get('assembled:body-v7');let bytes=await assetBytes(source);
  let loaded=await loader.parseAsync(Uint8Array.from(bytes).buffer,'');loaded.scene.updateMatrixWorld(true);
  const dashboard=shared.find(node=>node.id==='e34sys:dashboard');
  for(const name of dashboard.meshNames){
    const root=loaded.scene.getObjectByName(name),meshes=[];root.traverse(object=>{if(object.isMesh)meshes.push(object);});
    for(const mesh of meshes)bytes=fitTexturedMesh(bytes,dashboard,mesh,fitCabinSide,loaded.parser.associations.get(mesh)?.nodes);
  }
  const hash=sha(bytes),file=hash+'.glb';await immutable(root+'/'+file,bytes);
  Object.assign(source,{url:`/models/e34-lore/r${firstRevision}/${file}`,sha256:hash,bytes:bytes.length});
  loaded=await loader.parseAsync(Uint8Array.from(bytes).buffer,'');loaded.scene.updateMatrixWorld(true);
  const box=new Box3();for(const name of dashboard.meshNames)box.union(new Box3().setFromObject(loaded.scene.getObjectByName(name),true));
  dashboard.bounds={min:box.min.toArray(),max:box.max.toArray()};
}
const sharedBytes=await compressGeometryGlb(Buffer.from(await new GLTFExporter().parseAsync(subset,{binary:true})));
assert(sharedBytes.length<4*1024*1024,'Shared cabin exceeded budget');
const sharedHash=sha(sharedBytes),sharedUrl=`/models/e34-lore/r${firstRevision}/${sharedHash}.glb`;
await immutable(root+'/'+sharedHash+'.glb',sharedBytes);
const fittedBody=sourceAssets.get('assembled:body-v7');
const outputFiles=[{url:sharedUrl,file:sharedHash+'.glb',sha256:sharedHash},{url:fittedBody.url,file:fittedBody.url.split('/').at(-1),sha256:fittedBody.sha256}];
const validation=[],releases=[],routing=[];
async function separateEmbeddedMirror(model,revision,nodeId) {
  const node=model.nodes.find(n=>n.id===nodeId);if(!node)return;
  const asset=model.assets.find(a=>a.id===node.assetId);let bytes=await assetBytes(asset),changed=false;
  let loaded=await loader.parseAsync(Uint8Array.from(bytes).buffer,'');loaded.scene.updateMatrixWorld(true);
  const names=[];
  for(const rootName of node.meshNames)loaded.scene.getObjectByName(rootName).traverse(o=>{
    if(!o.isMesh)return;
    const p=o.geometry.getAttribute('position'),matrix=new Matrix4().fromArray(node.matrix).multiply(o.matrixWorld);
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const point=[matrix.elements[0]*x+matrix.elements[4]*y+matrix.elements[8]*z+matrix.elements[12],
        matrix.elements[1]*x+matrix.elements[5]*y+matrix.elements[9]*z+matrix.elements[13],
        matrix.elements[2]*x+matrix.elements[6]*y+matrix.elements[10]*z+matrix.elements[14]];
      if(point[0]>.20&&point[0]<.45&&point[1]>1.10&&point[1]<1.35&&Math.abs(point[2])<.18){names.push(o.name);break;}
    }
  });
  for(const name of names) {
    loaded=await loader.parseAsync(Uint8Array.from(bytes).buffer,'');loaded.scene.updateMatrixWorld(true);
    const object=loaded.scene.getObjectByName(name);
    bytes=cutCabinOpenings(bytes,node,object,[{low:[.20,1.10,-.18],high:[.45,1.35,.18]}],
      {sourceIndex:loaded.parser.associations.get(object)?.nodes});changed=true;
  }
  if(changed) {
    const hash=sha(bytes),file=hash+'.glb',url=`/models/e34-lore/r${revision}/${file}`;
    await immutable(root+'/'+file,bytes);outputFiles.push({url,file,sha256:hash});Object.assign(asset,{url,bytes:bytes.length,sha256:hash});
    loaded=await loader.parseAsync(Uint8Array.from(bytes).buffer,'');
    const box=new Box3();for(const name of node.meshNames)box.union(new Box3().setFromObject(loaded.scene.getObjectByName(name),true));
    node.bounds={min:box.min.toArray(),max:box.max.toArray()};
  }
}
async function catalogPages(model) {
  const map=new Map();
  for(const a of Object.values(model.catalog.assemblies)) {
    const bytes=await assetBytes(a);map.set(a.id,JSON.parse(bytes));
  }
  return map;
}
function bind(model,node,pages,titles,numbers=[]) {
  const aliases={
    'Rear Seat Parts':['Through-Loading Facility - Seat Cover','Through-Loading Facility / Single Parts'],
    'Headrest Rear':['Headrest, Rear'],
    'Fuel Injection System - Injection Valve':['Valves / Pipes Of Fuel Injection System'],
  };
  const accepted=new Set(titles.flatMap(title=>[title,...(aliases[title]??[])]));
  const normal=value=>value.toLowerCase().replaceAll(/[^a-z0-9]/g,'');
  const keys=new Set([...accepted].map(normal));
  const assemblies=Object.values(model.catalog.assemblies).filter(a=>keys.has(normal(a.title)));
  const positions=assemblies.flatMap(a=>pages.get(a.id).items.filter(p=>numbers.includes(p.number)&&!excludedPositions.has(p.id))
    .map(p=>({id:p.id,assemblyId:a.id,partId:p.partId,number:p.number})));
  // Catalog category labels can group the accelerator with brake pedals.
  // Choose the relevant chapter explicitly; do not inherit an unrelated job.
  const title=titles.join(' '),scopes=node.systemIds;
  const chapters=[
    [scopes.includes('system:touring-level-control'),'330','Rear suspension and hydraulic levelling'],
    [scopes.includes('system:touring-automatic-gearbox'),'240','Automatic transmission'],
    [scopes.includes('system:touring-manual-gearbox'),'230','Manual transmission'],
    [scopes.includes('system:braking'),'340','Brakes'],
    [/Accelerator|Bowden|Throttle Cable/i.test(title+' '+node.name),'020','Maintenance program'],
    [/Water Valve|Water Hose/i.test(title)||scopes.some(s=>/^system:hvac/.test(s)),'640','Heating and air conditioning'],
    [/Windshield Cleaning|washer/i.test(title+' '+node.name),'611','Wipers and washers'],
    [/Safety Belt/i.test(title)||scopes.some(s=>/seat-belts/.test(s)),'720','Seat belts'],
    [/Slide Lifting|Sunroof/i.test(title)||scopes.includes('system:sunroof-trim'),'540','Sunroof'],
    [/Depression|Power Brake/i.test(title),'340','Brakes'],
    [/Expansion Tank|Radiator/i.test(title),'170','Cooling system'],
    [/Injection|Intake|Ventilation/i.test(title),'130','Fuel injection'],
    [/Seat|Headrest/i.test(title)||scopes.some(s=>/seat-trim|front-seat-/.test(s)),'520','Seats'],
    [/Steering Column/i.test(title),'320','Steering'],
    [/Various Lamps/i.test(title),'612','Switches and electrical accessories'],
    [/Roof|Trim|Panel|Glove|Floor|Mirror|Storing Partition/i.test(title)||scopes.some(s=>/trim|center-console/.test(s)),'513','Interior trim'],
  ].find(([matches])=>matches);
  const manuals=chapters?[{chapter:chapters[1],page:0,pdf:0,printed:'chapter index',title:chapters[2]+' · chapter',href:'/manual/'+chapters[1],guides:[]}]:[];
  model.catalog.bindings[node.id]={nodeId:node.id,title:node.name,kind:positions.length?'component':'reference',
    note:'Check production date, trim colour and equipment in the source drawing. Installed shape and routing are photo matched.',
    assemblyIds:assemblies.map(a=>a.id),positions,manual:manuals,guideIds:[],visualSources:assemblies.slice(0,3).map(a=>({title:a.title,url:a.sourceUrl}))};
  node.canonicalId=positions.length===1?positions[0].partId:null;
  node.oem=positions.length===1?positions[0].number:null;
  if(assemblies[0])node.sourceContext={contextId:model.catalog.context.id,assemblyId:assemblies[0].id,
    ...(positions.length===1?{positionId:positions[0].id}:{})};
}
function group(model,id,name,parent='vehicle') {
  if(model.nodes.some(n=>n.id===id))return;
  model.nodes.push({id,name,parentId:parent,kind:'system',systemIds:[],assetId:null,meshNames:[],matrix:identity,
    bounds:null,internal:false,canonicalId:null,oem:null,guideIds:[],thumbnail:null});
}
function refresh(model,revision) {
  model.revision=revision;model.catalog.modelRevision=revision;
  linkAssemblyManuals(model,assemblyProcedures,assemblyGeometryParts);
  const used=new Set(model.nodes.map(n=>n.assetId).filter(Boolean));
  model.assets=model.assets.filter(a=>used.has(a.id));
  for(const id of Object.keys(model.catalog.bindings))if(!model.nodes.some(n=>n.id===id))delete model.catalog.bindings[id];
  model.catalog.coverage.renderable=model.nodes.filter(n=>n.assetId).length;
  model.catalog.coverage.bound=Object.keys(model.catalog.bindings).length;
  model.catalog.coverage.withCandidates=Object.values(model.catalog.bindings).filter(b=>b.positions.length).length;
  for(const n of model.nodes.filter(n=>!n.assetId&&n.id.startsWith('system:')))model.catalog.systems[n.id]=[
    ...new Set(model.nodes.filter(p=>p.systemIds.includes(n.id)).flatMap(p=>model.catalog.bindings[p.id]?.assemblyIds??[]))];
}
// Refit retained underfloor rails and fuel lines below the molded carpet surface.
// Longitudinal cross-sections move together; their thickness and separate IDs remain.
async function fitTouringFloor(model,revision) {
  const floor=new Group(),loaded=new Map();
  async function source(assetId){
    if(!loaded.has(assetId)){const asset=model.assets.find(a=>a.id===assetId);const {scene}=await loader.parseAsync(Uint8Array.from(await assetBytes(asset)).buffer,'');scene.updateMatrixWorld(true);loaded.set(assetId,scene);}
    return loaded.get(assetId);
  }
  for(const node of model.nodes.filter(n=>['e34sys:cabin-carpet','e34trim:rear-carpet'].includes(n.id))) {
    const scene=await source(node.assetId),group=new Group();
    for(const name of node.meshNames){const object=scene.getObjectByName(name),copy=object.clone(true);object.matrixWorld.decompose(copy.position,copy.quaternion,copy.scale);copy.traverse(mesh=>{if(mesh.isMesh){mesh.material=mesh.material.clone();mesh.material.side=DoubleSide;}});group.add(copy);}
    group.applyMatrix4(new Matrix4().fromArray(node.matrix));floor.add(group);
  }
  floor.updateMatrixWorld(true);const ray=new Raycaster(),point=new Vector3();
  const rails=model.nodes.filter(n=>/^e34sys:chassis-rail-/.test(n.id)||n.id==='e34sys:fuel-supply-return-lines');
  // The retained overview loom belongs behind the carpet/trim; the dedicated
  // Wiring view provides the independently selectable circuit branches.
  const loom=model.nodes.find(n=>n.id==='e34sys:body-wiring-harness');if(loom)loom.behindTrim=true;
  for(const assetId of new Set(rails.map(n=>n.assetId))) {
    const scene=await source(assetId);
    for(const node of rails.filter(n=>n.assetId===assetId)) {
      const meshes=[];for(const name of node.meshNames)scene.getObjectByName(name).traverse(mesh=>{if(mesh.isMesh)meshes.push(mesh);});
      const profile=new Map(),bin=x=>Math.round(x/.025);
      for(const mesh of meshes){const matrix=new Matrix4().fromArray(node.matrix).multiply(mesh.matrixWorld),positions=mesh.geometry.getAttribute('position');
        for(let i=0;i<positions.count;i++){point.fromBufferAttribute(positions,i).applyMatrix4(matrix);if(point.x< -1.14||point.x>.74||Math.abs(point.z)<.25||Math.abs(point.z)>.68)continue;
          ray.set(new Vector3(point.x,1.4,point.z),new Vector3(0,-1,0));const hit=ray.intersectObject(floor,true)[0];
          if(hit)profile.set(bin(point.x),Math.max(profile.get(bin(point.x))??0,point.y-hit.point.y+.014));
        }
      }
      const offset=x=>{const k=bin(x);return Math.max(0,...[-1,0,1].map(i=>profile.get(k+i)??0));};
      for(const mesh of meshes){mesh.geometry=mesh.geometry.clone();const positions=mesh.geometry.getAttribute('position'),matrix=new Matrix4().fromArray(node.matrix).multiply(mesh.matrixWorld),inverse=matrix.clone().invert();
        for(let i=0;i<positions.count;i++){point.fromBufferAttribute(positions,i).applyMatrix4(matrix);point.y-=offset(point.x);point.applyMatrix4(inverse);positions.setXYZ(i,...point.toArray());}
        positions.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingBox();
      }
      const group=new Group();for(const name of node.meshNames){const object=scene.getObjectByName(name),copy=object.clone(true);object.matrixWorld.decompose(copy.position,copy.quaternion,copy.scale);group.add(copy);}node.bounds=bounds(group);
    }
    const bytes=await compressGeometryGlb(Buffer.from(await new GLTFExporter().parseAsync(scene,{binary:true}))),hash=sha(bytes),file=hash+'.glb',url=`/models/e34-lore/r${revision}/${file}`;
    await immutable(root+'/'+file,bytes);outputFiles.push({url,file,sha256:hash});Object.assign(model.assets.find(a=>a.id===assetId),{url,sha256:hash,bytes:bytes.length});
  }
}
async function save(model,pin,revision) {
  if(model.vehicleReference.body==='Touring')await fitTouringFloor(model,revision);
  refresh(model,revision);
  const parsed=parseReference(model);
  const ids=new Set(parsed.nodes.map(n=>n.id));
  for(const n of parsed.nodes) {assert(!n.parentId||ids.has(n.parentId),n.id+' orphan');for(const s of n.systemIds)assert(ids.has(s),n.id+' system');}
  if(parsed.vehicleReference.body==='Touring') {
    assert(members(parsed,'system:engine-bay').has('m60b30:engine'),'Engine bay must contain its engine');
    assert(!ids.has('e34sys:heater-hoses'),'M50 underbonnet hoses must not enter the M60 cabin transfer');
    assert(!parsed.nodes.some(n=>/^(?:m50:|m50connection:)/.test(n.id)),'M50 engine geometry leaked into the M60');
    for(const side of ['front','rear'])assert(members(parsed,'system:sunroof-trim').has('touring:sunroof-'+side),'Roof scope omitted its lid');
    for(const sign of [-1,1]){
      const strut=parsed.nodes.find(n=>n.id==='e34sys:rear-damper-'+(sign<0?'1':'-1')),
        {lower,upper}=touringStrutMounts(sign),b=installedBox(strut),
        rod=installedBox(parsed.nodes.find(n=>n.id==='touringsls:strut-'+(sign<0?'left':'right')+'-rod'));
      assert(b.min.x>-1.7&&b.max.x<-1.3,'Rear strut is not at the rear axle');
      assert(b.min.y>.28&&b.max.y<.94,'Rear strut outside its body envelope');
      assert(b.min.y<lower[1]&&rod.max.y>=upper[1]-.001,'Strut axis is detached');
    }
  }
  for(const n of parsed.nodes.filter(n=>/connection:accelerator/.test(n.id)))
    assert(parsed.catalog.bindings[n.id].manual.every(m=>m.chapter==='020'),'Accelerator linked to an unrelated manual chapter');
  for(const [i,z]of[-.15,-.03,.09].entries()) {
    const pipe=parsed.nodes.find(n=>n.id==='e34hvac:heater-pipe-'+(i+1));
    assert(Math.hypot(pipe.matrix[12]+pipe.bounds.max[0]-.790,pipe.matrix[13]+pipe.bounds.max[1]-.682,pipe.matrix[14]-z)<.003,'Heater hose interface differs');
  }
  for(const panel of parsed.openingPanels??[]) {
    assert(ids.has(panel.id));
    const open=toggleOpening(parsed,defaultView(),panel.id);assert(open.openPanels.includes(panel.id));
    const closed=toggleOpening(parsed,open,panel.id);assert(!closed.openPanels.includes(panel.id));
  }
  const visible=visibleNodes(parsed,defaultView());
  const expanded=visibleNodes(parsed,{...defaultView(),explosion:1,internals:true});
  assert(expanded.length>=visible.length);
  for(const n of parsed.nodes.filter(n=>n.cabinVisible&&!n.behindTrim))assert(visibleNodes(parsed,{...defaultView(),cabin:'driver'}).some(v=>v.id===n.id),n.id+' absent in cabin');
  const bytes=Buffer.from(JSON.stringify(model)),hash=sha(bytes),file='manifest.'+hash+'.json';
  await immutable(root+'/'+file,bytes);
  outputFiles.push({url:`/models/e34-lore/r${revision}/${file}`,file,sha256:hash});
  const release={...pin,revision,manifestUrl:`/models/e34-lore/r${revision}/${file}`,sha256:hash,
    renderableCount:parsed.catalog.coverage.renderable,assetBytes:model.assets.reduce((sum,a)=>sum+a.bytes,0)};
  releases.push(release);validation.push({id:model.id,revision,parts:release.renderableCount,visible:visible.length,
    expanded:expanded.length,panels:model.openingPanels.length,assetBytes:release.assetBytes,
    sharedCabinParts:model.nodes.filter(n=>shared.some(s=>s.id===n.id)).length,
    cargoParts:model.nodes.filter(n=>n.assetId&&n.systemIds.includes('system:luggage-trim')).length});
}

// Build from the retained body revision, never from the output of this builder.
const variants=[...await readJson('data/digital-twin/vehicle-references.json'),...await readJson('data/digital-twin/workshop-panel-archives.json')]
  .filter(pin=>pin.body==='Touring'&&[46,47].includes(pin.revision));
assert(variants.length===2,'Missing retained Touring source revisions');
for(const [index,pin] of variants.filter(v=>v.body==='Touring').entries()) {
  const model=JSON.parse(await assetBytes({...pin,url:pin.manifestUrl})),pages=await catalogPages(model),revision=firstRevision+index;
  const openingBindings=new Map(model.openingPanels.map(panel=>[panel.id,structuredClone(model.catalog.bindings[panel.id])]));
  const fitRoof=await roofEnvelope(model);
  const remove=new Set(['touring:rear-seat','touring:interior-trim','touring:cabin-lining','touring:cargo-trim',
    'e34sys:rear-belt-1','e34sys:rear-belt--1','e34sys:rear-center-lap-belt']);
  const manual=pin.transmission==='Manual';
  for(const n of model.nodes)if(/^installed-.*:selector$/.test(n.id)||(!manual&&/^installed-.*:pedals$/.test(n.id))||/^zf-5hp18:pan-bolt:/.test(n.id))remove.add(n.id);
  model.nodes=model.nodes.filter(n=>!remove.has(n.id));
  for(const source of shared) {
    if(manual&&(/^e34trim:(?:selector-|program-switch)/.test(source.id)||['e34sys:gear-lever','e34sys:pedal-box','e34auto:brake-pedal-pad'].includes(source.id)))continue;
    const n=structuredClone(source);
    n.parentId=n.parentId?.replace(/^e34body:(front|rear)-door-(left|right)$/,'touring:$1-door-$2')??'vehicle';
    if(!model.nodes.some(p=>p.id===n.parentId)) {
      const parent=sedan.nodes.find(p=>p.id===n.parentId);
      if(parent&&!parent.assetId)group(model,parent.id,parent.name);
      else n.parentId='system:interior';
    }
    for(const id of n.systemIds)if(!model.nodes.some(p=>p.id===id))group(model,id,sedan.nodes.find(p=>p.id===id)?.name??id);
    if(n.parentId==='e34sys:headliner')n.parentId='system:headliner-trim';
    if(n.assetId!=='assembled:body-v7')n.assetId=sharedId;
    delete n.sourceContext;n.canonicalId=null;n.oem=null;n.thumbnail=null;n.guideIds=[];
    const old=model.nodes.find(p=>p.id===n.id);
    if(old)Object.assign(old,n);else model.nodes.push(n);
    const oldBinding=sedan.catalog.bindings[n.id];
    const titles=oldBinding?.assemblyIds.map(id=>sedan.catalog.assemblies[id]?.title).filter(Boolean)??[];
    bind(model,n,pages,titles,oldBinding?.positions.map(p=>p.number)??[]);
  }
  const body=sourceAssets.get('assembled:body-v7');
  model.assets[model.assets.findIndex(a=>a.id===body.id)]=body;
  model.assets.push({id:sharedId,url:sharedUrl,sha256:sharedHash,bytes:sharedBytes.length});
  for(const [id,name] of [['system:luggage-trim','Touring cargo compartment'],['system:headliner-trim','Touring headliner and roof trim'],
    ['system:pillar-trim','Pillar trim and door seals'],['system:rear-seat-trim','Split folding rear seats'],['system:rear-seat-belts','Rear seat belts'],
    ['system:sunroof-trim','Double sunroof'],['system:engine-bay','M60 engine bay'],
    ['system:rear-suspension','Touring rear suspension'],['system:touring-level-control','Hydraulic self-levelling suspension'],
    ...(manual?[['system:touring-manual-gearbox','ZF S5D 310Z external service']]:[['system:touring-automatic-gearbox','ZF 5HP18 pan and filter']]),
    ['system:front-brakes','Front brakes'],['system:rear-brakes','Rear and parking brakes'],['system:parking-brakes','Parking brake mechanisms']])group(model,id,name);
  const added=new Group(),assetId='authored:e34-touring-detail';
  function add(id,name,draw,options={}) {
    const part=new Group();part.name=id.replaceAll(/[^a-zA-Z0-9_]/g,'_')+'_detail';draw(part);compactPart(part);
    if(/^touring:(?:headliner-|roof-side-lining-|grab-handle-|[cd]-pillar-)/.test(id)||/^e34trim:(?:sunvisor|front-roof-lamp)/.test(id))fitRoof(part);
    if(id==='touring:tailgate-seal')part.traverse(mesh=>{
      if(!mesh.isMesh)return;const p=mesh.geometry.getAttribute('position'),point=new Vector3();
      for(let i=0;i<p.count;i++){point.fromBufferAttribute(p,i);fitCabinSide(point);p.setXYZ(i,...point.toArray());}
      p.needsUpdate=true;mesh.geometry.computeVertexNormals();
    });
    const matrix=centerPart(part,partGeometryCache);added.add(part);
    const n={id,name,parentId:options.parent??'system:interior',kind:'component',systemIds:options.systems??['system:interior'],
      assetId,meshNames:[part.name],matrix,bounds:bounds(part),internal:false,canonicalId:null,oem:null,guideIds:[],thumbnail:null,
      ...(options.cabin?{cabinVisible:true}:{}),...(options.behind?{behindTrim:true}:{}),...(options.cover?{trimCover:true}:{}),
      ...(options.linkage?{linkage:options.linkage}:{})};
    const old=model.nodes.find(p=>p.id===id);if(old)Object.assign(old,n);else model.nodes.push(n);
    bind(model,n,pages,options.catalog?[options.catalog]:[],options.numbers??[]);
    const binding=model.catalog.bindings[id];
    if(options.manual)binding.manual=options.manual;
    if(options.sources)binding.visualSources=options.sources;
    return n;
  }
  const hydraulic=touringLevelControl((id,name,draw,options)=>{
    const node=add(id,name,draw,options),binding=model.catalog.bindings[id];
    const page=/strut|rear-(damper|coil)/.test(id)?3:/regulator|accumulator|bleed-screw|control-link|link-locknut/.test(id)?13:/reservoir/.test(id)?12:10;
    binding.manual=[{chapter:'330',page,pdf:298+page,printed:'330-'+page,title:'LAD hydraulic system reference',href:'/manual/330?pdf='+(298+page),guides:[]}];
    binding.visualSources=[...(binding.visualSources??[]),{title:'BMW hydraulic level-control training',url:touringHydraulicSources.training}];
    if(/strut|rear-(damper|coil)/.test(id)){
      binding.positions=[];binding.assemblyIds=[];binding.kind='reference';node.canonicalId=null;node.oem=null;delete node.sourceContext;
      binding.note='Hydraulic LAD assembly. Match production date, market, spring markings and S227 sport equipment in the linked levelling-strut catalog. A U.S.-market part identity has not been confirmed.';
      binding.visualSources=[{title:'BMW Touring LAD strut catalog · Europe; verify market and S227',url:touringHydraulicSources.catalog},...binding.visualSources];
    }
    return node;
  });
  routing.push({id:model.id,hydraulic});
  if(manual)zfManualServicePlugs(add);else zf5hp18Sump(add);
  for(const [side,sign,suffix]of [['left',-1,'1'],['right',1,'-1']]){
    const hub=model.nodes.find(n=>n.id==='e34sys:hub-front-'+suffix),at=hub.matrix.slice(12,15);
    build525iFrontBrakes(side,(key,label,number,draw,previousId)=>{
      if(key==='wear-sensor'&&side==='right')return;
      const id=previousId??'touringbrake:front-'+side+'-'+key;
      add(id,side+' front '+label,g=>{const local=new Group();draw(local);local.scale.z=sign;local.position.fromArray(at);g.add(local);},
       {parent:/^(guide-|cap-)/.test(key)?'e34sys:brake-caliper-front-'+suffix:hub.id,systems:['system:braking','system:front-brakes'],
        catalog:key.startsWith('disc')?'Front Brake / Brake Disc':'Front Wheel Brake, Brake Pad Sensor',numbers:[number]});
    });
    for(const id of [hub.id,'e34sys:brake-shield-front-'+suffix,'wheel:front-'+side]){
      const n=model.nodes.find(n=>n.id===id);n.systemIds=[...new Set([...n.systemIds,'system:front-brakes'])];
    }
  }
  const rearIds=(side,key)=>{
    const suffix=side==='left'?'1':'-1';
    return ({hub:'e34sys:hub-rear-'+suffix,rotor:'e34sys:brake-disc-rear-'+suffix,
      caliper:'e34sys:brake-caliper-rear-'+suffix,'pad-outer':'e34sys:brake-pad-rear-'+suffix,
      shield:'e34sys:brake-shield-rear-'+suffix,'shoe-forward':'e34sys:parking-brake-shoes-'+suffix})[key]??'touringbrake:rear-'+side+'-'+key;
  };
  buildRearBrakes('e34',(key,label,draw)=>{
    for(const [side,sign]of [['left',-1],['right',1]]){
      if(key==='wear-sensor'&&side==='left')continue;
      const id=rearIds(side,key),wheel=model.nodes.find(n=>n.id==='wheel:rear-'+side),at=wheel.matrix.slice(12,15);
      const parking=/^(shoe-|hold-|return-|adjuster$|expander$)/.test(key);
      const numbers=key==='rotor'?['34216756537']:key==='caliper'?[side==='left'?'34211160927':'34211160928']
        :key==='carrier'?['34211160383']:key.startsWith('guide-')?['34111157041']:key.startsWith('cap-')?['34111154979']
        :key.startsWith('carrier-bolt-')?['34203414763']:key==='disc-screw'?['34111123072']:[];
      add(id,side+' rear '+label,g=>{
        const local=new Group(),direction=draw(local)??1;local.scale.set(direction,1,sign);local.position.fromArray(at);g.add(local);
      },{parent:/^(guide-|cap-)/.test(key)?rearIds(side,'caliper'):key==='hub'?'system:braking':rearIds(side,'hub'),
        systems:['system:braking','system:rear-brakes',...(parking?['system:parking-brakes']:[])],
        catalog:parking?'Parking Brake / Brake Shoes':'Rear Wheel Brake, Brake Pad Sensor',numbers});
      wheel.systemIds=[...new Set([...wheel.systemIds,'system:rear-brakes'])];
    }
  });
  touringCabin(add);e34FrontRoofFittings(add);routing.push({id:model.id,...engineConnections(add,'M60B30',{
    heaterAssemblyId:model.nodes.find(n=>/^installed-.*:heater-hoses$/.test(n.id))?.id,
  })});
  if(!manual)e34Console((id,draw)=>{
    if(id!=='e34trim:selector-bezel')return;
    const prior=model.nodes.find(n=>n.id===id);
    add(id,'ZF 5HP18 selector gate · P R N D 4 3 2',draw,{parent:prior.parentId,systems:prior.systemIds,
      catalog:'Storing Partition',cabin:true});
  },{automaticLegend:'PRND432'});
  if(manual) {
    add('touring:manual-shift-boot','Manual gear lever gaiter and retaining frame',g=>{
      box(g,[.168,.009,.151],[.179,.563,0],M.dark,.012);
      loft(g,[[[.179,.569,0],.071,.075],[[.178,.585,0],.057,.061],
        [[.171,.612,0],.034,.034],[[.156,.660,0],.011,.012]],M.rubber,{up:[1,0,0],roundness:.35,sides:24});
    },{parent:'e34trim:center-console',systems:['system:interior','system:center-console'],catalog:'Gearshift Knobs / Coverings / Plaques',cabin:true});
    add('touring:manual-gear-lever','Manual gear lever and shift knob',g=>{
      rod(g,[.156,.640,0],[.134,.709,0],.009,M.dark);
      box(g,[.051,.064,.044],[.132,.728,0],M.dark,.013);
    },{parent:'touring:manual-shift-boot',systems:['system:interior','system:center-console'],catalog:'Gearshift Knobs / Coverings / Plaques',cabin:true});
  }
  const bytes=await compressGeometryGlb(Buffer.from(await new GLTFExporter().parseAsync(added,{binary:true})));
  const hash=sha(bytes),file=hash+'.glb',url=`/models/e34-lore/r${revision}/${file}`;
  await immutable(root+'/'+file,bytes);outputFiles.push({url,file,sha256:hash});
  model.assets.push({id:assetId,url,bytes:bytes.length,sha256:hash});
  model.cabin={...structuredClone(sedan.cabin),movement:{min:[-2.15,.70,-.55],max:[.19,1.23,.55]}};
  for(const n of model.nodes) {
    if(n.id.startsWith('zf-5hp18:'))n.systemIds=[...new Set([...n.systemIds,'system:touring-automatic-gearbox'])];
    if(n.id.startsWith('zf-s5d310z:'))n.systemIds=[...new Set([...n.systemIds,'system:touring-manual-gearbox'])];
    if(n.id.startsWith('m60b30:')||/^installed-.*:(?:airbox|air-filter|intake-boot|(?:upper|lower)-radiator-hose|engine-mount.*|brake-booster|booster-linkage|heater-hoses)$/.test(n.id)||
      /^e34sys:(?:radiator|fan-shroud|expansion-tank|front-fuse-relay-box|electronics-box|fresh-air-snorkel|abs-hydraulic-unit|firewall|steering-gearbox)$/.test(n.id))
      n.systemIds=[...new Set([...n.systemIds,'system:engine-bay'])];
    if(/^touring:sunroof-(?:front|rear)$/.test(n.id))n.systemIds=[...new Set([...n.systemIds,'system:sunroof-trim'])];
    if(/^installed-.*:pedals$/.test(n.id))n.cabinVisible=true;
  }
  for(const n of model.nodes.filter(n=>n.assetId?.startsWith('assembled:body-touring')))n.cabinVisible=true;
  for(const n of model.nodes.filter(n=>/^touring:(?:windscreen|.*glass|mirror-)/.test(n.id))) {
    n.cabinVisible=true;if(/windscreen|glass/.test(n.id))n.cabinGlazing=true;
  }
  // The new inner door fittings must follow the actual Touring door nodes.
  for(const side of ['left','right'])for(const position of ['front','rear']) {
    const scope='system:door-trim-'+position+'-'+side;
    const panel='touring:'+position+'-door-'+side;
    for(const n of model.nodes.filter(n=>n.assetId&&n.systemIds.includes(scope)))
      if(n.parentId==='vehicle'||n.parentId==='system:interior'||/^e34body:/.test(n.parentId??''))n.parentId=panel;
  }
  const cover=model.openingPanels.find(p=>p.id==='e34trim:luggage-floor-carpet');
  Object.assign(cover,{pivot:[-1.326,.513,0],angle:-67});
  model.openingPanels.push(...['left','right'].map(side=>({id:'touring:rear-backrest-'+side,label:side==='left'?'Left folding backrest':'Right folding backrest',
    pivot:[-1.014,.520,0],axis:[0,0,1],angle:-75,slide:[0,0,0]})));
  const frontRoof=model.openingPanels.find(p=>p.id==='touring:sunroof-front'),rearRoof=model.openingPanels.find(p=>p.id==='touring:sunroof-rear');
  Object.assign(frontRoof,{pivot:[-.103,1.384,0],axis:[0,0,1],angle:-8,slide:[-.55,.038,0],liftBeforeSlide:true,
    exclusiveWith:[rearRoof.id],coupled:{whenOpen:rearRoof.id,angle:-8,slide:[0,.038,0]}});delete frontRoof.dropBeforeSlide;
  Object.assign(rearRoof,{slide:[.50,-.015,0],exclusiveWith:[frontRoof.id]});
  for(const id of [frontRoof.id,rearRoof.id])model.catalog.bindings[id].visualSources=[{
    title:'BMW S.I. 54 05 92 (3614) · Double sliding/vent roof, pages 8–15',
    url:'https://www.e34chassis.com/wp-content/uploads/2023/08/touring_sun_roof.pdf#page=9',
  }];
  model.explosionLayout='components';model.mechanicalExplosion=true;
  refresh(model,revision);
  const parsedServiceModel=parseReference(model),services=availableAssemblyServices(parsedServiceModel);
  const expected=Object.values(assemblyProcedures).filter(job=>job.modelId===model.id&&job.minimumRevision>=2125);
  for(const job of expected){
    const missing=[...assemblyGeometryParts(job)].filter(id=>!model.nodes.some(n=>n.id===id&&n.assetId));
    assert.equal(missing.length,0,job.id+' missing '+missing.join(', '));
  }
  assert.equal(services.length,10,'Touring repair coverage differs');
  for(const job of services){
    model.catalog.guides[job.guide]={title:job.title,kind:'replacement',status:'draft',sourceChecked:true};
    for(const id of assemblyCatalogParts(job)){
      const node=model.nodes.find(n=>n.id===id),binding=model.catalog.bindings[id];
      if(!node||!binding)continue;
      node.guideIds=[...new Set([...node.guideIds,job.guide])];binding.guideIds=[...new Set([...binding.guideIds,job.guide])];
    }
  }
  model.limits='Shared E34 cabin components with Touring-specific cargo lining, split seats, extended roof and tailgate fittings. Cable and hose routes follow the M60B30 configuration. Geometry is a photo-matched reference, not manufacturer CAD; installed dimensions, option-specific hardware and overhaul tolerances require further verification.';
  for(const [id,previous] of openingBindings){
    const binding=model.catalog.bindings[id];if(!previous||!binding)continue;
    binding.assemblyIds=[...new Set([...previous.assemblyIds,...binding.assemblyIds])];
    binding.positions=[...new Map([...previous.positions,...binding.positions].map(position=>[position.id,position])).values()];
    binding.guideIds=[...new Set([...previous.guideIds,...binding.guideIds])];
    binding.manual=[...new Map([...previous.manual,...binding.manual].map(link=>[link.href,link])).values()];
  }
  await separateEmbeddedMirror(model,revision,'touring:mirror-left');
  await save(model,pin,revision);
}
// The sedan receives its own M50 routes; no M60 hardware is copied across.
{
  const model=structuredClone(sedan),pages=await catalogPages(model),revision=sedanRevision;
  const fitSide=await cabinSideEnvelope(model),fitRoof=await roofEnvelope(model),fitPoint=point=>{fitSide(point);fitRoof.point(point);fitSide(point);};
  fitFrontDoorTrim(model.nodes);
  const added=new Group(),assetId='authored:525i-bay-suspension';
  function add(id,name,draw,options={}) {
    const part=new Group();part.name=id.replaceAll(/[^a-zA-Z0-9_]/g,'_')+'_detail';draw(part);compactPart(part);
    if(/^e34trim:(?:sunvisor|front-roof-lamp)/.test(id))fitRoof(part);
    const matrix=centerPart(part,partGeometryCache);added.add(part);
    const n={id,name,parentId:options.parent??'system:engine-bay',kind:'component',systemIds:options.systems??['system:engine-bay'],
      assetId,meshNames:[part.name],matrix,bounds:bounds(part),internal:false,canonicalId:null,oem:null,guideIds:[],thumbnail:null,
      ...(options.cabin?{cabinVisible:true}:{}),...(options.behind?{behindTrim:true}:{})};
    const old=model.nodes.find(p=>p.id===id),prior=model.catalog.bindings[id];
    if(old)Object.assign(old,n);else model.nodes.push(n);
    bind(model,n,pages,options.catalog?[options.catalog]:[],options.numbers??[]);
    if(prior) {
      const binding=model.catalog.bindings[id];
      binding.manual=[...new Map([...prior.manual,...binding.manual].map(link=>[link.href,link])).values()];
      binding.guideIds=prior.guideIds;n.guideIds=prior.guideIds;if(old)old.guideIds=prior.guideIds;
    }
  }
  // The former throttle mesh contained a cable. Rebuild its housing once so
  // the separately selectable cable does not overlay the old geometry.
  addEngineBay((id,name,draw)=>{
    if(id!=='m50:throttle-body')return;
    const prior=model.nodes.find(n=>n.id===id);add(id,name,draw,{parent:prior.parentId,systems:prior.systemIds});
  });
  e34FrontRoofFittings(add);routing.push({id:model.id,...engineConnections(add,'M50TU',{heaterAssemblyId:'e34sys:heater-hoses'})});
  const extra=await compressGeometryGlb(Buffer.from(await new GLTFExporter().parseAsync(added,{binary:true})));
  const a=model.assets.find(a=>a.id===assetId),bytes=appendGeometry(await assetBytes(a),extra),hash=sha(bytes);
  assert(bytes.length<8*1024*1024,'Engine bay asset exceeded budget');
  const file=hash+'.glb',url=`/models/e34-lore/r${revision}/${file}`;
  await immutable(root+'/'+file,bytes);outputFiles.push({url,file,sha256:hash});Object.assign(a,{url,sha256:hash,bytes:bytes.length});
  // Refit retained textured components without replacing their materials or UVs.
  const fittings=model.nodes.filter(n=>n.assetId&&(n.id==='e34sys:headliner'||n.id==='e34hvac:windshield-header-seal'||
    /^e34trim:(?:[ab]-pillar-|door-opening-seal-)/.test(n.id)));
  for(const assetId of new Set(fittings.map(n=>n.assetId))){
    const asset=model.assets.find(a=>a.id===assetId);let bytes=await assetBytes(asset);
    let loaded=await loader.parseAsync(Uint8Array.from(bytes).buffer,'');loaded.scene.updateMatrixWorld(true);
    for(const node of fittings.filter(n=>n.assetId===assetId))for(const name of node.meshNames){
      const meshes=[];loaded.scene.getObjectByName(name).traverse(mesh=>{if(mesh.isMesh)meshes.push(mesh);});
      for(const mesh of meshes)bytes=fitTexturedMesh(bytes,node,mesh,fitPoint,loaded.parser.associations.get(mesh)?.nodes);
    }
    assert(bytes.length<8*1024*1024,'Fitted cabin asset exceeded budget');
    const hash=sha(bytes),file=hash+'.glb',url=`/models/e34-lore/r${revision}/${file}`;
    await immutable(root+'/'+file,bytes);outputFiles.push({url,file,sha256:hash});Object.assign(asset,{url,sha256:hash,bytes:bytes.length});
    loaded=await loader.parseAsync(Uint8Array.from(bytes).buffer,'');loaded.scene.updateMatrixWorld(true);
    for(const node of fittings.filter(n=>n.assetId===assetId)){
      const box=new Box3();for(const name of node.meshNames)box.union(new Box3().setFromObject(loaded.scene.getObjectByName(name),true));
      node.bounds={min:box.min.toArray(),max:box.max.toArray()};
    }
  }
  await separateEmbeddedMirror(model,revision,'e34body:mirror-left');
  await save(model,sedanReceipt.release,revision);
}
const archives=[...new Map([...(previousReceipt.archives??[]),...previousReceipt.releases].filter(r=>
  !releases.some(current=>current.id===r.id&&current.revision===r.revision)).map(r=>[r.id+':'+r.revision,r])).values()];
const retainedFiles=[...new Map([...(previousReceipt.files??[]),...outputFiles].map(file=>[file.url,file])).values()];
await replaceJson(root+'/review.json',{schema:1,releases,archives,files:retainedFiles,validation,routing,sources:engineConnectionSources});
console.log(JSON.stringify({sharedBytes:sharedBytes.length,validation}));

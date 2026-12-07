import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {Group,Box3} from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {buildE36ServiceParts,replacedE36ServiceParts} from './e36-service-parts.mjs';
import {configureE36ClimateRoof,removedE36ClimateParts,e36ClimateRoofPages} from './e36-climate-roof-bindings.mjs';
import {bindE36ServiceGuides,bindE36M50TUPlugs} from './e36-service-bindings.mjs';
import {compactPositionedPart} from '../geometry/local-cabin-glb.mjs';
import {compressGeometryGlb,repackGeometryGlb} from '../geometry/compress-glb.mjs';
import {pruneModelGlb} from '../geometry/prune-model-glb.mjs';
import {immutable,readJson,sha,localReferenceTools} from '../geometry/local-reference-review.mjs';

const [basePin,revisionText,contentRoot,outputRoot]=process.argv.slice(2);
const revision=Number(revisionText);
assert(basePin&&contentRoot&&outputRoot&&Number.isInteger(revision),'Usage: build-e36-service-parts.mjs base-reference.json revision public-root output-root');
const pin=await readJson(basePin),model=await readJson(contentRoot+pin.manifestUrl);
assert.equal(model.id,'e36-325i-coupe-manual');assert(revision>model.revision);
const {parseReference,e36Guides,assemblyProcedures,assemblyCatalogParts,specsForNode}=await localReferenceTools();
const scene=new Group(),assetId='e36:service-parts';
const geometryCache=new Map();
assert(!model.assets.some(a=>a.id===assetId),'Compose from the base revision, not from an already composed service asset');
const assemblies=new Map(Object.values(model.catalog.assemblies).map(a=>[a.key,a]));
const assemblyData=new Map();
const requiredPages=['water_pump_thermostat','cooling_system_water_hoses','lubrication_system_oil_filter','oil_pan_oil_level_indicator','engine_block_mounting_parts','radiator_expansion_tank_frame','final_drive_cover_trigger_contact','drive_shaft_center_bearing_universal_joint','drive_shaft_swivel_joint','wheel_bearings','side_shaft_wheel_bearings','output_shaft','parking_brake_brake_shoes','steering_linkage_tie_rods','power_steering','heat_insulation_and_air_duct'];
for(const key of [...requiredPages,...e36ClimateRoofPages]){const a=assemblies.get(key);assert(a,'Missing catalog assembly: '+key);assemblyData.set(key,await readJson(contentRoot+a.url));}
const originalNodes=model.nodes;
const nodes=originalNodes.filter(n=>!replacedE36ServiceParts.has(n.id)&&!removedE36ClimateParts.has(n.id));
for(const id of [...replacedE36ServiceParts,...removedE36ClimateParts])delete model.catalog.bindings[id];
function add(id,name,parentId,systems,draw,options={}){
 name=name.charAt(0).toUpperCase()+name.slice(1);
 assert(!nodes.some(n=>n.id===id),'Duplicate component: '+id);
 const old=model.nodes.find(n=>n.id===id),group=new Group();group.name=id.replace(/[^a-zA-Z0-9_-]/g,'_');draw(group);
 assert(group.children.length,'Empty service part: '+id);const matrix=compactPositionedPart(group,geometryCache),bounds=new Box3().setFromObject(group,true);
 const page=assemblies.get(options.page),data=assemblyData.get(options.page);assert(page&&data,'Missing source: '+id);
 const matches=options.number?data.items.filter(item=>item.number===options.number):[];
 if(options.number)assert(matches.length,'Part number absent from source assembly: '+id+' '+options.number);
 const positions=matches.map(item=>({assemblyId:page.id,id:item.id,number:item.number,partId:item.partId}));
 const node={...(old??model.nodes[0]),id,name,parentId,kind:'part',assetId,meshNames:[group.name],matrix,bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},
  systemIds:[...new Set(systems.map(s=>'system:'+s))],internal:!!options.internal,exterior:false,paintSurface:false,
  ...(options.cabin?{cabinVisible:true}:{}),...(options.behindTrim?{behindTrim:true}:{}),...(options.trimCover?{trimCover:true}:{}),
  ...(id.startsWith('e36gearbox:')?{gearbox:options.gearbox??{section:false,spread:options.direction??[0,-.4,.2]}}:{}),
  canonicalId:matches[0]?.partId??null,oem:options.number??null,guideIds:[],thumbnail:null,displayDirection:options.direction??[0,.2,.2],
  sourceContext:{contextId:model.catalog.context.id,assemblyId:page.id,...(positions.length===1?{positionId:positions[0].id}:{})}};
 nodes.push(node);scene.add(group);
 model.catalog.bindings[id]={nodeId:id,title:name,kind:positions.length?'component':'assembly',note:positions.length?'Match production and equipment conditions before ordering.':'Assembly reference; no exact ordering identity is inferred from its shape.',assemblyIds:[page.id],positions,manual:page.manual,guideIds:[],visualSources:[{title:page.title,url:page.sourceUrl}]};
 return node;
}
for(const key of ['housing_mounting_parts_s5d','inner_gear_shifting_parts_s5d','drive_shaft_output_shaft_s5d']){
 const page=assemblies.get(key);assert(page,'Missing Getrag source: '+key);
 assemblyData.set(key,await readJson(contentRoot+page.url));
}
buildE36ServiceParts(add);
model.nodes=nodes;
configureE36ClimateRoof(model);
const thermostat=nodes.find(n=>n.id==='m50:thermostat'),thermostatPage=assemblies.get('water_pump_thermostat');
const item=assemblyData.get('water_pump_thermostat').items.find(item=>item.number==='11537511580');
thermostat.oem=item.number;thermostat.canonicalId=item.partId;
thermostat.sourceContext={contextId:model.catalog.context.id,assemblyId:thermostatPage.id,positionId:item.id};
Object.assign(model.catalog.bindings[thermostat.id],{kind:'component',positions:[{assemblyId:thermostatPage.id,id:item.id,number:item.number,partId:item.partId}]});
for(const node of nodes){
 assert(!node.parentId||nodes.some(n=>n.id===node.parentId),'Missing parent: '+node.id);
 const jobs=Object.values(assemblyProcedures).filter(job=>job.modelId===model.id&&assemblyCatalogParts(job).includes(node.id));
 node.guideIds=[...new Set([...node.guideIds,...jobs.map(job=>job.topic).filter(Boolean)])];
 const binding=model.catalog.bindings[node.id];
 if(binding){
  binding.guideIds=node.guideIds;
  const manual=jobs.map(job=>job.manuals[0]).map(link=>({chapter:'BMW',page:1,pdf:1,printed:'1995 325is',title:link.title,href:link.href,guides:jobs.filter(job=>job.manuals.some(source=>source.href===link.href)).map(job=>job.topic)}));
  binding.manual=[...new Map([...manual,...binding.manual].map(link=>[link.href,link])).values()];
 }
}
model.nodes=nodes;
const ignitionAssembly=assemblies.get('ignition_coil_spark_plug');
bindE36M50TUPlugs(model,ignitionAssembly,await readJson(contentRoot+ignitionAssembly.url));
bindE36ServiceGuides(model,{assemblyProcedures,assemblyCatalogParts,e36Guides,specsForNode});
globalThis.FileReader=class{async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();}async readAsDataURL(blob){this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onloadend?.();}};
const bytes=await compressGeometryGlb(Buffer.from(await new GLTFExporter().parseAsync(scene,{binary:true})),{normalBits:12}),hash=sha(bytes);
assert(bytes.length<2.5*1024*1024,'Service asset exceeds 2.5 MiB budget: '+bytes.length+' bytes');
const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const loaded=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const names=new Set();loaded.scene.traverse(object=>names.add(object.name));for(const n of nodes.filter(n=>n.assetId===assetId))assert(n.meshNames.every(name=>names.has(name)),'Missing exported mesh: '+n.id);
const folder='/models/e36-lore/r'+revision+'/',url=folder+hash+'.glb';await immutable(outputRoot+url,bytes);
const prunedFiles=[];let removedBytes=0;
for(const asset of model.assets){
 const names=new Set(nodes.filter(node=>node.assetId===asset.id).flatMap(node=>node.meshNames));
 if(!originalNodes.some(node=>node.assetId===asset.id&&node.meshNames.some(name=>!names.has(name))))continue;
 const original=await fs.readFile(contentRoot+asset.url),retained=pruneModelGlb(original,names);
 const repacked=await repackGeometryGlb(retained),pruned=repacked.length<retained.length?repacked:retained;
 if(pruned.length>=original.length)continue;
 const prunedHash=sha(pruned),prunedUrl=folder+prunedHash+'.glb';
 await immutable(outputRoot+prunedUrl,pruned);
 prunedFiles.push({url:prunedUrl,sha256:prunedHash,bytes:pruned.length});
 removedBytes+=original.length-pruned.length;
 asset.url=prunedUrl;asset.sha256=prunedHash;asset.bytes=pruned.length;
}
model.assets.push({id:assetId,url,sha256:hash,bytes:bytes.length});model.nodes=nodes;model.revision=revision;model.catalog.modelRevision=revision;
model.catalog.guides=Object.fromEntries(e36Guides.map(g=>[g.slug,{title:g.title,kind:g.kind,status:g.reviewStatus,sourceChecked:g.sourceChecked}]));
for(const a of Object.values(model.catalog.assemblies))a.systemIds=[...new Set(nodes.filter(n=>n.sourceContext?.assemblyId===a.id).flatMap(n=>n.systemIds))];
model.catalog.systems={};for(const a of Object.values(model.catalog.assemblies))for(const system of a.systemIds)(model.catalog.systems[system]??=[]).push(a.id);
model.catalog.coverage={...model.catalog.coverage,renderable:nodes.filter(n=>n.assetId).length,bound:Object.keys(model.catalog.bindings).length,withCandidates:Object.values(model.catalog.bindings).filter(b=>b.positions.length).length};
try{parseReference(model);}catch(error){throw new Error('Invalid E36 service reference: '+JSON.stringify(error.issues??error.message));}
const manifest=Buffer.from(JSON.stringify(model)),manifestHash=sha(manifest),manifestUrl=folder+'manifest.'+manifestHash+'.json';await immutable(outputRoot+manifestUrl,manifest);
const release={...pin,revision,manifestUrl,sha256:manifestHash,renderableCount:model.catalog.coverage.renderable,assetBytes:model.assets.reduce((sum,a)=>sum+a.bytes,0)};
await fs.mkdir(outputRoot,{recursive:true});await fs.writeFile(outputRoot+'/review.json',JSON.stringify({release,files:[{url:manifestUrl,sha256:manifestHash,bytes:manifest.length},{url,sha256:hash,bytes:bytes.length},...prunedFiles]},null,2)+'\n');
console.log(JSON.stringify({revision,parts:model.catalog.coverage.renderable,newAssetBytes:bytes.length,removedBytes,reusedAssets:model.assets.length-1-prunedFiles.length}));

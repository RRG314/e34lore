import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {Group,Box3} from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import definition from '../../data/digital-twin/e30-m20-engine.json' with {type:'json'};
import {buildM20Engine,replacedM20Parts,m20Scopes,alignM20Attachments} from './e30-m20-engine.mjs';
import {compactPositionedPart,appendGeometry} from '../geometry/local-cabin-glb.mjs';
import {compressGeometryGlb,repackGeometryGlb} from '../geometry/compress-glb.mjs';
import {pruneModelGlb} from '../geometry/prune-model-glb.mjs';
import {immutable,readJson,sha,localReferenceTools} from '../geometry/local-reference-review.mjs';
import {bindReferenceServiceGuides} from './service-guide-bindings.mjs';

const [pinPath,revisionText,publicRoot,outputRoot]=process.argv.slice(2),revision=Number(revisionText);
assert(pinPath&&publicRoot&&outputRoot&&Number.isInteger(revision),'Usage: build-e30-m20-engine.mjs reference.json revision public-root output-root');
const pin=await readJson(pinPath),model=await readJson(publicRoot+pin.manifestUrl);
assert.equal(model.id,'e30-325i-coupe-manual');assert(revision>model.revision);
assert(!model.nodes.some(n=>n.id==='m20:main-cap-1'),'Use the revision before M20 composition');
const tools=await localReferenceTools(),assetId='e30:325i-mechanical',scene=new Group(),cache=new Map();
const original=model.nodes,nodes=original.filter(n=>!replacedM20Parts.has(n.id));
const assemblies=new Map(Object.values(model.catalog.assemblies).map(a=>[a.key.replace(/\.html$/,''),a]));
const pages=new Map();for(const [key,a]of assemblies)if(/crank|engine_block|cylinder_head|valve_timing|oil_pan|oil_pump|tooth_belt|fan_belt|intake_manifold|exhaust_manifold|ignition_wiring/.test(key))pages.set(key,await readJson(publicRoot+a.url));
for(const id of replacedM20Parts)delete model.catalog.bindings[id];
for(const [id,name,parentId]of m20Scopes)nodes.push({id,name,parentId,kind:'system',systemIds:[],assetId:null,meshNames:[],matrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],bounds:null,internal:false,canonicalId:null,oem:null,guideIds:[],thumbnail:null});
function add(id,name,parentId,systems,draw,options={}){
 assert(!nodes.some(n=>n.id===id),'Duplicate part '+id);
 const group=new Group();group.name=id.replace(/[^a-zA-Z0-9_-]/g,'_');draw(group);assert(group.children.length,'Empty geometry '+id);
 const matrix=compactPositionedPart(group,cache),box=new Box3().setFromObject(group,true);
 const page=assemblies.get(options.page),data=pages.get(options.page);assert(page&&data,'Missing catalog assembly '+options.page);
 const matches=options.number?data.items.filter(item=>item.number===options.number):options.candidates?data.items.filter(item=>options.candidates.test(item.name)):[];
 if(options.number)assert(matches.length,'Source does not list '+options.number+' for '+id);
 const positions=matches.map(item=>({assemblyId:page.id,id:item.id,number:item.number,partId:item.partId}));
 const old=original.find(n=>n.id===id);
 const node={id,name,parentId,kind:'part',systemIds:systems.map(s=>'system:'+s),assetId,meshNames:[group.name],matrix,bounds:{min:box.min.toArray(),max:box.max.toArray()},internal:!!options.internal,
  canonicalId:options.number?matches[0].partId:null,oem:options.number??null,guideIds:old?.guideIds??[],thumbnail:null,displayDirection:options.direction??[0,.3,.3],exterior:false,paintSurface:false,
  ...(options.engine?{engine:options.engine}:{}),sourceContext:{contextId:model.catalog.context.id,assemblyId:page.id,...(positions.length===1?{positionId:positions[0].id}:{})}};
 nodes.push(node);scene.add(group);
 const source=definition.sources[options.source??'engine'];assert(source,'Missing technical source '+id);
 model.catalog.bindings[id]={nodeId:id,title:name,kind:positions.length?'component':'assembly',note:options.number?'Check source production and equipment conditions before ordering.':positions.length?'Choose the catalog size, grade and production conditions for your engine.':'Assembly reference; no ordering identity is inferred from its shape.',assemblyIds:[page.id],positions,manual:[{chapter:'BMW',page:0,pdf:0,printed:source.title,title:source.title,href:source.url,guides:[]}],guideIds:node.guideIds,visualSources:[{title:page.title,url:page.sourceUrl}]};
}
buildM20Engine(add);model.nodes=nodes;alignM20Attachments(model);
for(const node of nodes)assert(!node.parentId||nodes.some(n=>n.id===node.parentId),'Missing parent '+node.id);
bindReferenceServiceGuides(model,{...tools,series:'e30',guides:tools.e30Guides});
globalThis.FileReader=class{async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();}};
const extra=await compressGeometryGlb(Buffer.from(await new GLTFExporter().parseAsync(scene,{binary:true})),{normalBits:12});
const folder='/models/e30-lore/r'+revision+'/',files=[];let savedBytes=0;
for(const asset of model.assets){
 // Texture assets remain byte-for-byte unchanged. Geometry-only assets can share the normal encoding.
 const bytes=await fs.readFile(publicRoot+asset.url),doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
 if(doc.images?.length)continue;
 let packed=bytes;
 if(asset.id===assetId){
  const retained=new Set(nodes.filter(n=>n.assetId===assetId&&!scene.children.some(g=>n.meshNames.includes(g.name))).flatMap(n=>n.meshNames));
  packed=await repackGeometryGlb(pruneModelGlb(bytes,retained));packed=appendGeometry(packed,extra);
 }else{
  const names=new Set(nodes.filter(n=>n.assetId===asset.id).flatMap(n=>n.meshNames));
  const retained=pruneModelGlb(bytes,names),repacked=await repackGeometryGlb(retained);if(repacked.length<bytes.length)packed=repacked;
 }
 if(packed===bytes)continue;
 const hash=sha(packed),url=folder+hash+'.glb';await immutable(outputRoot+url,packed);
 assert(packed.length<8*1024*1024,'Asset exceeds budget '+asset.id);savedBytes+=asset.bytes-packed.length;
 Object.assign(asset,{url,sha256:hash,bytes:packed.length});files.push({url,sha256:hash,bytes:packed.length});
}
const asset=model.assets.find(a=>a.id===assetId),bytes=await fs.readFile(outputRoot+asset.url);
const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);const loaded=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const names=new Set();loaded.scene.traverse(o=>names.add(o.name));for(const n of nodes.filter(n=>n.assetId===assetId))assert(n.meshNames.every(name=>names.has(name)),'Missing mesh '+n.id);
for(const a of Object.values(model.catalog.assemblies))a.systemIds=[...new Set(nodes.filter(n=>n.sourceContext?.assemblyId===a.id).flatMap(n=>n.systemIds))];
model.catalog.systems={};for(const a of Object.values(model.catalog.assemblies))for(const s of a.systemIds)(model.catalog.systems[s]??=[]).push(a.id);
model.catalog.coverage={...model.catalog.coverage,renderable:nodes.filter(n=>n.assetId).length,bound:Object.keys(model.catalog.bindings).length,withCandidates:Object.values(model.catalog.bindings).filter(b=>b.positions.length).length};
model.revision=revision;model.catalog.modelRevision=revision;tools.parseReference(model);
const manifest=Buffer.from(JSON.stringify(model));assert(manifest.length<4*1024*1024,'Manifest exceeds budget');
const hash=sha(manifest),url=folder+'manifest.'+hash+'.json';await immutable(outputRoot+url,manifest);files.push({url,sha256:hash,bytes:manifest.length});
const release={...pin,revision,manifestUrl:url,sha256:hash,renderableCount:model.catalog.coverage.renderable,assetBytes:model.assets.reduce((sum,a)=>sum+a.bytes,0)};
assert(release.assetBytes<=24*1024*1024,'Reference exceeds 24 MiB delivery budget');
await fs.writeFile(outputRoot+'/review.json',JSON.stringify({release,files},null,2)+'\n');
console.log(JSON.stringify({revision,parts:release.renderableCount,newParts:scene.children.length,engineBytes:extra.length,assetBytes:release.assetBytes,savedBytes,manifestBytes:manifest.length}));

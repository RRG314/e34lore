import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {Box3,Group,Matrix4} from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {siteContent} from '../scripts/site-content.mjs';
import {visualMaterials as M,box,cylinder,ring,tube} from './geometry/525i-visual-details.mjs';
import {boltGeometry,nutGeometry,fastenerFrame} from './generations/e36-fasteners.mjs';
import {appendGeometry,compactPositionedPart} from './geometry/local-cabin-glb.mjs';
import {compressGeometryGlb} from './geometry/compress-glb.mjs';
import {immutable,localReferenceTools,nameOf,readJson,replaceJson,sha} from './geometry/local-reference-review.mjs';

globalThis.FileReader=class {async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();}};
const content=siteContent();assert(content.release,'Set E34_ASSET_PACK to the retained model pack.');
const base=[await readJson('data/digital-twin/525i-service-release.json'),...await readJson('data/digital-twin/workshop-panel-archives.json')]
 .find(pin=>pin.id==='e34-525i-sedan-automatic'&&pin.revision===1061);
assert(base,'Missing retained 525i service source revision.');
assert.equal(base.revision,1061,'Review the installed geometry before rebasing this service revision.');
const revision=1062,dir='work/525i-service-candidate',prefix=`/models/e34-lore/r${revision}/`;
const read=async(url,hash)=>{const bytes=await fs.readFile(content.publicDir+url);assert.equal(sha(bytes),hash,url);return JSON.parse(bytes);};
const model=await read(base.manifestUrl,base.sha256),root=new Group(),cache=new Map(),catalog=model.catalog;
const assetId='authored:525i-visual-detail';
const matrix=new Matrix4().fromArray(model.nodes.find(n=>n.id==='m50:oil-filter-element').matrix);
const pages=new Map();
for(const assembly of Object.values(catalog.assemblies))if(/lubrication_system_oil_filter|ignition_coil_spark_plug|microfilter|heater_radiator_air_conditioning|housing_parts_heater|electric_parts_for|air_conditioning_control/.test(assembly.key))pages.set(assembly.key,{assembly,listing:await read(assembly.url,assembly.sha256)});
const oldBindings=new Map(Object.entries(catalog.bindings));
function binding(id,name,guide,number,match,inherit){
 const previous=oldBindings.get(inherit??id);
 let assembly,position;
 for(const {assembly:a,listing}of pages.values())if(!match||a.key.includes(match)){
  const found=number?listing.items.find(item=>item.number===number):null;
  if(found){assembly=a;position=found;break;}
  if(!assembly&&match&&a.key.includes(match))assembly=a;
 }
 const positions=position?[{assemblyId:assembly.id,id:position.id,partId:position.partId,number:position.number}]:[];
 const manual=guide.jobSupport.steps.map(step=>({chapter:new URL(step.source.href,'https://e34lore.com').pathname.split('/').at(-1),page:step.source.pdf??31,title:step.source.printed,href:step.source.href,printed:step.source.printed,pdf:step.source.pdf??31,guides:[guide.slug]})).filter(link=>link.href.startsWith('/manual/'));
 catalog.bindings[id]={nodeId:id,title:name,kind:position?'component':previous?.kind??'reference',note:position?'Catalog candidate for the selected 1995 reference. Check production restrictions and the fitted assembly.':'Reference shape fitted to the existing assembly; dimensions and fastening locations are unmeasured.',assemblyIds:assembly?[assembly.id]:previous?.assemblyIds??[],positions:position?positions:previous?.positions??[],manual:[...new Map(manual.map(link=>[link.href,link])).values()],guideIds:[...new Set([...(previous?.guideIds??[]),guide.slug])]};
 return position?.number??null;
}
const tools=await localReferenceTools();
const guides=new Map(tools.e34Guides.map(guide=>[guide.slug,guide]));
const oil=guides.get('m50-engine-oil-and-filter'),plugs=guides.get('m50-spark-plug-replacement'),micro=guides.get('e34-cabin-filter-replacement'),blower=guides.get('e34-blower-motor'),resistor=guides.get('e34-blower-series-resistor'),core=guides.get('e34-heater-core');
function add(id,name,draw,{guide,number,match,parent,engine=false,inherit,behindTrim=!engine}={}){
 const prior=model.nodes.find(n=>n.id===id),group=new Group();group.name=id.replaceAll(':','_')+'_service';draw(group);
 const transform=compactPositionedPart(group,cache),bounds=new Box3().setFromObject(group,true);assert(!bounds.isEmpty(),id);root.add(group);
 const oem=binding(id,name,guide,number,match,inherit);
 const node={...(prior??{}),id,name,parentId:parent??prior?.parentId??(engine?'m50:top-end':'e34sys:hvac'),kind:'component',systemIds:prior?.systemIds??(engine?['system:engine-bay','system:m50-engine']:['system:hvac','system:interior']),assetId,meshNames:[group.name],matrix:(engine?matrix.clone():new Matrix4()).multiply(new Matrix4().fromArray(transform)).toArray(),bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},internal:false,canonicalId:oem?'bmw-'+oem:null,oem,thumbnail:null,guideIds:catalog.bindings[id].guideIds,...(behindTrim?{behindTrim:true}:{}),displayDirection:engine?[0,.3,.17]:[0,.08,.3]};
 if(prior)model.nodes[model.nodes.indexOf(prior)]=node;else model.nodes.push(node);return node;
}
const bolt=(id,name,at,axis,options,geometry={})=>add(id,name,g=>boltGeometry(fastenerFrame(g,at,axis),M,{diameter:.004,length:.018,...geometry}),options);
const oilOptions={guide:oil,engine:true,match:'lubrication_system_oil_filter'};
add('m50:oil-filter-housing','Open M50 filter housing and mounting flange',g=>{
 ring(g,.046,.041,.174,[.2,.107,-.169],M.alloy,'y',64);
 cylinder(g,.046,.010,[.2,.015,-.169],M.alloy,'y',48);
 ring(g,.047,.0405,.008,[.2,.195,-.169],M.machined,'y',64);
 box(g,[.082,.025,.052],[.20,.040,-.112],M.alloy,.006);
 for(const x of [.169,.231])ring(g,.009,.0045,.018,[x,.045,-.105],M.alloy,'z',24);
 for(let i=0;i<10;i++){const a=i*Math.PI*2/10;box(g,[.005,.125,.005],[.2+Math.cos(a)*.046,.10,-.169+Math.sin(a)*.046],M.alloy,.001);}
}, {...oilOptions,parent:'m50:lubrication',number:'11421738639'});
add('m50:oil-filter-cover','M50 central-screw filter cover',g=>{cylinder(g,.046,.012,[.2,.207,-.169],M.alloy,'y',48);ring(g,.045,.036,.004,[.2,.215,-.169],M.alloy,'y',48);ring(g,.009,.0042,.006,[.2,.218,-.169],M.machined,'y',32);},{...oilOptions,number:'11421711075',parent:'m50:lubrication'});
add('m50:oil-filter-cover-seal','Filter-cover O-ring · 91×4 mm catalog size',g=>ring(g,.0455,.0415,.004,[.2,.199,-.169],M.rubber,'y',64),{...oilOptions,number:'11421741000',parent:'m50:lubrication'});
bolt('m50:oil-filter-bolt','M8 central filter-cover screw · 13 mm hex', [.2,.224,-.169],'y',{...oilOptions,number:'11427839820',parent:'m50:lubrication'},{diameter:.008,length:.205,af:.013});
add('m50:oil-filter-bolt-seal','Central-screw sealing O-ring',g=>ring(g,.00375,.00225,.0015,[.2,.215,-.169],M.rubber,'y',32),{...oilOptions,number:'11421711076',parent:'m50:lubrication'});
add('m50:oil-drain-seal','M12 oil-drain sealing washer · A12×17',g=>ring(g,.0085,.006,.0015,[.230,-.196,-.112],M.machined,'y',32),{...oilOptions,match:'oil_pan_oil_level_indicator',number:'07119963151',parent:'m50:lubrication'});
for(const [i,x]of [.205,-.205].entries()){
 add('m50:coil-cover-nut-'+(i+1),'Engine-cover M6 nut · '+(i+1),g=>nutGeometry(fastenerFrame(g,[x,.432,0],'y'),M,{diameter:.006,af:.010}),{guide:plugs,engine:true,match:'ignition_coil_spark_plug'});
 add('m50:coil-cover-cap-'+(i+1),'Engine-cover nut cap · '+(i+1),g=>box(g,[.027,.003,.024],[x,.440,0],M.plastic,.001),{guide:plugs,engine:true,match:'ignition_coil_spark_plug'});
}
for(let i=1;i<=6;i++){
 const x=.2275-(i-1)*.091;
 for(const [side,z]of [['a',-.040],['b',.040]])add(`m50:coil-nut-${i}-${side}`,`Coil ${i} retaining nut · ${side}`,g=>nutGeometry(fastenerFrame(g,[x,.376,z],'y'),M,{diameter:.006,af:.010}),{guide:plugs,engine:true,match:'ignition_coil_spark_plug'});
 add('m50:coil-connector-'+i,'Coil '+i+' locking connector',g=>{box(g,[.029,.018,.023],[x,.376,-.057],M.plastic,.003);tube(g,[[x-.013,.381,-.064],[x-.013,.393,-.064],[x+.013,.393,-.064],[x+.013,.381,-.064]],.001,M.steel,12);},{guide:plugs,engine:true,match:'ignition_coil_spark_plug'});
 if(i===3||i===6)add('m50:coil-ground-'+i,'Coil '+i+' ground strap',g=>{ring(g,.006,.0032,.001,[x,.380,-.040],M.steel,'y',24);tube(g,[[x,.380,-.045],[x-.02,.37,-.065],[x-.03,.36,-.08]],.0015,M.steel,12);},{guide:plugs,engine:true,match:'ignition_coil_spark_plug'});
}
const hc={guide:core,match:'heater_radiator_air_conditioning'};
for(let i=1;i<=3;i++){
 const z=-.150+(i-1)*.12,y=.566+(i-1)*.032;
 add('e34hvac:heater-pipe-'+i,'Heater-core water pipe '+i,g=>{tube(g,[[.574,y,z],[.64,y,z],[.71,.655,z],[.79,.675,z]],.008,M.alloy,28);ring(g,.012,.008,.008,[.58,y,z],M.alloy,'x',32);},{...hc,parent:'e34sys:hvac-heater-box'});
 add('e34hvac:heater-pipe-seal-'+i,'Heater-pipe O-ring '+i+' · match fitted diameter',g=>ring(g,.010,.007,.003,[.577,y,z],M.rubber,'x',32),{...hc,parent:'e34sys:hvac-heater-box'});
}
for(const [i,z]of [-.15,.09].entries())bolt('e34hvac:heater-pipe-screw-'+(i+1),'Heater-pipe flange screw '+(i+1),[.59,.641,z],'x',hc);
for(const [side,z]of [['left',-.202],['right',.202]]){
 add('e34hvac:core-sensor-plug-'+side,side+' heater temperature-sensor connector',g=>{box(g,[.018,.014,.021],[.59,.64,z],M.plastic,.002);tube(g,[[.59,.64,z],[.62,.66,z]],.0018,M.dark,12);},hc);
}
const cowl=model.nodes.find(n=>n.id==='e34hvac:cowl-screw-5'),insert=model.nodes.find(n=>n.id==='e34hvac:cowl-insert-5');
for(const [template,id]of [[cowl,'e34hvac:cowl-screw-6'],[insert,'e34hvac:cowl-insert-6']]){
 const node=structuredClone(template);node.id=id;node.name=template.name.replace('5','6');node.matrix[13]=.85;model.nodes.push(node);binding(id,node.name,blower,null,null,template.id);node.guideIds=[blower.slug];
}
add('e34hvac:bulkhead-harness-cover','Cowl harness protective cover',g=>{box(g,[.023,.037,.455],[.853,.853,0],M.plastic,.005);for(const z of [-.17,.17])box(g,[.006,.010,.018],[.838,.85,z],M.plastic,.002);},{guide:blower});
add('e34hvac:blower-cover-strap','Blower-housing cover retaining strap',g=>tube(g,[[.67,.81,-.008],[.68,.88,-.008],[.82,.88,-.008],[.83,.81,-.008]],.002,M.steel,24),{guide:blower});
add('e34hvac:blower-connector','Blower motor electrical connector',g=>{box(g,[.020,.015,.015],[.765,.82,-.035],M.plastic,.002);tube(g,[[.765,.82,-.035],[.80,.825,-.04]],.002,M.rubber,12);},{guide:blower});
add('e34hvac:resistor-connector','IHKR III resistor connector',g=>box(g,[.027,.018,.016],[.512,.57,-.257],M.plastic,.003),{guide:resistor,inherit:'e34hvac:blower-resistor'});
for(const [side,z]of [['left',-.15],['right',.15]])bolt('e34hvac:side-panel-screw-'+side,side+' console carpet-panel screw',[.42,.52,z],'z',{guide:micro});
for(const [i,x]of [.54,.63].entries())bolt('e34hvac:duct-screw-'+(i+1),'Passenger ventilation duct screw '+(i+1),[x,.50,.20],'z',{guide:micro});
add('e34hvac:glovebox-upper-panel','Trim panel above the glovebox',g=>box(g,[.178,.006,.435],[.583,.759,.403],M.plastic,.002),{guide:micro,parent:'e34sys:dashboard'});
bolt('e34hvac:filter-cover-fastener','Microfilter-cover fastening',[.657,.61,.23],'z',{guide:micro,inherit:'e34hvac:filter-cover'});
for(const [side,z]of [['left',.205],['right',.60]]){
 add('e34hvac:glovebox-pivot-'+side,side+' glovebox pivot clamp',g=>{ring(g,.009,.0055,.014,[.65,.616,z],M.steel,'z',32);box(g,[.020,.006,.022],[.65,.61,z],M.steel,.001);},{guide:micro,parent:'e34sys:dashboard'});
 add('e34hvac:glovebox-strap-'+side,side+' glovebox support strap',g=>box(g,[.007,.100,.012],[.515,.705,z],M.dark,.002),{guide:micro,parent:'e34trim:glove-box-door'});
 add('e34hvac:glovebox-strap-clip-'+side,side+' glovebox support-strap retaining clip',g=>{ring(g,.005,.0025,.0012,[.515,.752,z],M.steel,'z',24);box(g,[.008,.003,.004],[.515,.75,z],M.steel,.0005);},{guide:micro,parent:'e34sys:dashboard'});
}
for(const job of [oil,plugs,micro,blower,resistor,core]){
 const procedure=tools.assemblyProcedures[job.slug];
 for(const id of tools.assemblyGeometryParts(procedure)){
  const node=model.nodes.find(node=>node.id===id);assert(node?.assetId,'Missing service geometry '+id);
  node.guideIds=[...new Set([...node.guideIds,job.slug])];
  if(!catalog.bindings[id])binding(id,node.name,job,null,null);
  else catalog.bindings[id].guideIds=[...new Set([...catalog.bindings[id].guideIds,job.slug])];
 }
 catalog.guides[job.slug]={title:job.title,kind:job.kind,status:job.reviewStatus,sourceChecked:job.sourceChecked};
}
const extra=await compressGeometryGlb(Buffer.from(await new GLTFExporter().parseAsync(root,{binary:true})));
const oldAsset=model.assets.find(asset=>asset.id===assetId),oldBytes=await fs.readFile(content.publicDir+oldAsset.url);assert.equal(sha(oldBytes),oldAsset.sha256);
const data=appendGeometry(oldBytes,extra),hash=sha(data);
Object.assign(oldAsset,{url:prefix+hash+'.glb',bytes:data.length,sha256:hash});
model.revision=revision;catalog.modelRevision=revision;catalog.coverage.renderable=model.nodes.filter(n=>n.assetId).length;catalog.coverage.bound=Object.values(catalog.bindings).filter(b=>b.assemblyIds.length).length;catalog.coverage.withCandidates=Object.values(catalog.bindings).filter(b=>b.positions.length).length;
let parsed;try{parsed=tools.parseReference(model);}catch(error){console.error(error.message);process.exit(1);}
const available=tools.availableAssemblyServices(parsed);for(const guide of [oil,plugs,micro,blower,resistor,core])assert(available.some(job=>job.guide===guide.slug),'Unavailable job '+guide.slug);
const manifest=Buffer.from(JSON.stringify(model)),manifestHash=sha(manifest),release={...base,revision,sha256:manifestHash,manifestUrl:prefix+'manifest.'+manifestHash+'.json',assetBytes:model.assets.reduce((n,a)=>n+a.bytes,0),renderableCount:catalog.coverage.renderable};
const files=[{file:hash+'.glb',url:prefix+hash+'.glb',sha256:hash,data},{file:nameOf(release.manifestUrl),url:release.manifestUrl,sha256:manifestHash,data:manifest}];
for(const file of files)await immutable(dir+'/'+file.file,file.data);
await fs.mkdir('work/e34-engine-hvac',{recursive:true});
try{await fs.copyFile(dir+'/fit-review.json','work/e34-engine-hvac/previous-fit-review.json',fs.constants.COPYFILE_EXCL);}catch(error){if(error.code!=='EEXIST'&&error.code!=='ENOENT')throw error;}
await replaceJson(dir+'/fit-review.json',{release,files:files.map(file=>({file:file.file,url:file.url,sha256:file.sha256}))});
console.log(`E34 r${revision}: ${Math.round(extra.length/1024)} KiB added geometry, ${available.length} guided procedures. Release pin unchanged.`);

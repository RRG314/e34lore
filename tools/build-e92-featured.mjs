import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {compactPart,centerPart} from './geometry/local-cabin-glb.mjs';
import {compressGeometryGlb} from './geometry/compress-glb.mjs';
import {M,engineFrame} from './geometry/e92-build-common.mjs';
import {authoredHeroDetails} from './geometry/authored-hero-details.mjs';
import {heroBayDetails} from './geometry/hero-bay-details.mjs';
import {e92BodySource,e92SourceExterior} from './geometry/e92-source-body.mjs';
import {e92Engine} from './geometry/e92-n54-engine.mjs';
import {e92Turbo,e92Drivetrain} from './geometry/e92-turbo-drivetrain.mjs';
import {e92Chassis,e92Wheels} from './geometry/e92-chassis.mjs';
import {e92Systems} from './geometry/e92-systems.mjs';
import {e92Interior} from './geometry/e92-interior.mjs';

const output=path.resolve(process.argv[2]??'public/models/e92-lore/r1');
const sourceRecord=JSON.parse(await fs.readFile('data/digital-twin/e92-eddie-sources.json','utf8'));
const sourceBody=await e92BodySource(sourceRecord);
const details=await authoredHeroDetails('e92',M,{'n54-engine':engineFrame});
const sources=new Set(sourceRecord.sources.map(source=>source.id));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const nodes=[],ids=new Set(),cache=new Map(),roots=new Map();
const identity=new T.Matrix4().toArray();
globalThis.FileReader=class {async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();}};
function assembly(id,name,parent='vehicle',systems=[],description){
 assert(!ids.has(id),'Duplicate identity '+id);ids.add(id);
 nodes.push({id,name,parentId:parent,kind:id.startsWith('system:')?'system':'assembly',systemIds:systems,assetId:null,meshNames:[],matrix:identity,bounds:null,internal:false,canonicalId:null,oem:null,guideIds:[],thumbnail:null,...(description?{description}:{})});return id;
}
function add(id,name,draw,options={}){
 assert(!ids.has(id),'Duplicate component '+id);ids.add(id);
 const group=new T.Group();group.name=id.replace(/[^a-zA-Z0-9_-]/g,'_');if(!details.draw(id,group))draw(group);if(options.mount==='engine-bay')group.position.y=-.08;if(options.mount==='bay-structure')group.position.y=-.11;if(options.mount==='front-cooling')group.position.y=-.17;group.updateMatrixWorld(true);assert(group.children.length,'Empty '+id);
 compactPart(group);const matrix=centerPart(group,cache),bounds=new T.Box3().setFromObject(group,true);
 const systems=options.systems??[],exterior=options.exterior??false;
 const chunk=options.sourceGeometry?'source-body':exterior?'body':id.startsWith('n54:')?'engine':id.startsWith('doc:')||id.startsWith('precision:')?'conversion':systems.includes('system:interior')||systems.includes('system:hvac')?'cabin':'chassis';
 let paint=false;group.traverse(o=>{if(o.isMesh&&o.material===M.paint)paint=true;});
 const basis=options.behindTrim&&options.basis==='photo-matched'?'illustrative':options.basis??'illustrative';
 const evidence={basis,sourceIds:options.sources??['bmw-e92-dimensions']};for(const source of evidence.sourceIds)assert(sources.has(source),'Unknown source '+source);
 const node={id,name,parentId:options.parent??'vehicle',kind:'component',systemIds:systems,assetId:chunk==='source-body'?'body:e92-mikepan':'authored:e92-'+chunk,meshNames:[group.name],matrix,bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},internal:options.internal??false,canonicalId:null,oem:null,guideIds:[],thumbnail:null,exterior,paintSurface:paint,displayDirection:options.shift??[0,.5,0],evidence};
 for(const key of ['behindTrim','cabinVisible','cabinGlazing','description'])if(options[key])node[key]=options[key];nodes.push(node);
 if(!roots.has(chunk))roots.set(chunk,new T.Group());roots.get(chunk).add(group);return id;
}
assembly('vehicle','Custom BMW E92 335i',null,[],'Reconstruction of the shop’s documented single-turbo customer build. Model year and concealed build specifications are unconfirmed.');
for(const [id,name,description]of [
 ['body','Body, opening panels and carbon trim','M Sport bumpers, splitter, CSL-style trunk and frameless coupe doors.'],
 ['glazing','Glass and seals','Frameless opening door glass, windscreen and heated rear window.'],
 ['structure','Body structure','Floor, tunnel, bulkheads, rails and suspension mounting structure.'],
 ['engine','N54 engine','Six-cylinder direct-injection engine with double VANOS. Factory-reference internals; customer modifications are unknown.'],
 ['turbo','DOC Race single-turbo conversion','Precision 6466 family, top-mount divided manifold, two external wastegates and charge-air plumbing.'],
 ['clutch','XClutch twin-disc clutch','Twin friction discs, intermediate plate, flywheel, pressure assembly and release mechanism.'],
 ['transmission','Manual transmission','Representative N54 six-speed manual layout. Actual gearbox model and ratios are unknown.'],
 ['driveline','Propshaft and final drive','Flexible coupling, centre bearing, differential and half shafts.'],
 ['suspension','Suspension','Double-pivot strut front axle and five-link independent rear axle.'],
 ['front-suspension','Front axle','Struts, springs, tension struts, wishbones and wheel carriers.'],
 ['rear-suspension','Rear axle','Five links, separate springs and dampers, carrier and wheel bearings.'],
 ['steering','Steering','Rack, tie rods, column, joints and steering wheel.'],
 ['wheels','Wheels and tires','Photo-matched polished mesh design. Brand and fitment dimensions remain unknown.'],
 ['brakes','Brakes and parking brake','Representative factory-size ventilated discs, floating calipers and rear drum-in-hat parking brakes.'],
 ['cooling','Cooling and charge-air systems','Electric coolant pump, radiator, fan, condenser, intercooler and hoses.'],
 ['lubrication','Lubrication','Sump, oil pump, filter housing, auxiliary cooler and turbo oil lines.'],
 ['fuel','Fuel and direct injection','Saddle tank, delivery module, high-pressure pump, rail and six piezo injectors.'],
 ['exhaust','Single-turbo exhaust','Downpipe, underfloor pipe, rear silencers and photographed quad outlets.'],
 ['interior','Red leather interior','Seats, door cards, dashboard, controls, belts, carpet and roof trim.'],
 ['hvac','Heating and ventilation','Case halves, heater core, evaporator, blower, ducts and outlets.'],
 ['electrical','Electrical and harnesses','Trunk battery, jump terminal, distribution, engine loom and representative body branches.'],
 ['luggage','Trunk and luggage trim','Trunk floor, side trim, latch and battery compartment.'],
])assembly('system:'+id,name,'vehicle',[],description);
const api={add,assembly,sidePoint:sourceBody.sidePoint,topPoint:sourceBody.topPoint,hoodHeight:sourceBody.hoodHeight};
const panels=e92SourceExterior(api,sourceBody);e92Engine(api);e92Turbo(api);e92Drivetrain(api);e92Chassis(api);e92Wheels(api);e92Systems(api);e92Interior({...api,panels});details.register(api);heroBayDetails(api,'e92',M);
for(const node of nodes){assert(node.parentId===null||ids.has(node.parentId),'Missing parent '+node.id);for(const system of node.systemIds)assert(ids.has(system),'Missing system '+system);}
details.assertUsed();
assert(nodes.length<=1500,'Component budget exceeded');
const openingPanels=[
 {id:panels.hood,label:'Hood',pivot:[.74,.905,0],axis:[0,0,1],angle:69,slide:[0,0,0],camera:{position:[2.65,2.13,2.13],target:[1.18,.70,0]}},
 {id:panels.left,label:'Left door',pivot:[.745,.60,-.81],axis:[0,1,0],angle:-66,slide:[0,0,0],camera:{position:[-.3,1.4,-3.5],target:[-.20,.78,-.30]}},
 {id:panels.right,label:'Right door',pivot:[.745,.60,.81],axis:[0,1,0],angle:66,slide:[0,0,0],camera:{position:[-.3,1.4,3.5],target:[-.20,.78,.30]}},
 {id:'e92:dashboard:glovebox',label:'Glove box',pivot:[.535,.588,.39],axis:[0,0,1],angle:68,slide:[0,0,0],camera:{position:[-.18,1.02,.39],target:[.50,.66,.40]}},
 {id:'e92:sunroof',label:'Sunroof',pivot:[-.21,1.35,0],axis:[0,0,1],angle:0,slide:[-.47,-.04,0]},
 {id:'e92:roof:sunshade',label:'Sunshade',pivot:[-.21,1.32,0],axis:[0,0,1],angle:0,slide:[-.47,-.025,0],follows:'e92:sunroof'},
 {id:panels.trunk,label:'Trunk',pivot:[-1.77,.95,0],axis:[0,0,1],angle:-66,slide:[0,0,0],camera:{position:[-3.3,1.8,1.8],target:[-1.65,.65,0]}},
];
await fs.mkdir(output,{recursive:true});const assets=[],files=[];let triangles=0,vertices=0,draws=0;const materialNames=new Set();
for(const [key,root]of roots){
 root.traverse(o=>{if(!o.isMesh)return;triangles+=o.geometry.index.count/3;vertices+=o.geometry.attributes.position.count;draws++;materialNames.add(o.material.name);});
 const bytes=await compressGeometryGlb(Buffer.from(await new GLTFExporter().parseAsync(root,{binary:true,onlyVisible:false})),{normalBits:12}),digest=sha(bytes),file=digest+'.glb';assert(bytes.length<=8*1024*1024,'Chunk exceeds delivery limit');await fs.writeFile(path.join(output,file),bytes);files.push(file);assets.push({id:key==='source-body'?'body:e92-mikepan':'authored:e92-'+key,url:'/models/e92-lore/r1/'+file,bytes:bytes.length,sha256:digest});
}
const credits=[{author:'Mike Pan (mikepan / mpan3)',url:'https://blendswap.com/blend/2832',license:'CC BY-SA 3.0; adaptation CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/'},{author:'E34 Lore',url:'https://github.com/RRG314/e34lore',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/'},{author:'MAGENTA Ltd. — Helvetiker / MgOpen',url:'https://github.com/mrdoob/three.js/tree/dev/examples/fonts',license:'MgOpen font license',licenseUrl:'https://github.com/mrdoob/three.js/blob/dev/examples/fonts/LICENSE'}];
const limits='Custom-build reference. Exterior and installed shapes are reconstructed from photographs; selected factory dimensions are identified separately. Undocumented engine internals, gearbox details, wheel fitment and concealed aftermarket revisions remain representative. No OEM fitment, repair procedure or business endorsement is implied.';
const manifest={schemaVersion:2,units:'m',id:'e92-eddie-335i',revision:1,reference:'Custom BMW E92 335i',mechanicalExplosion:true,explosionLayout:'components',studioLighting:true,
 cabin:{driver:{position:[-.22,1.11,-.40],target:[.49,.85,-.30]},rear:{position:[-.88,1.05,0],target:[.48,.81,0]},movement:{min:[-1.04,.39,-.64],max:[.61,1.27,.64]}},openingPanels,
 steering:{maxAngle:28,groups:[...[-1,1].map(s=>({ids:['e92:wheel:front-'+(s<0?'left':'right'),'e92:brake:front-'+(s<0?'left':'right'),'e92:front-'+(s<0?'left':'right')+':knuckle'],pivot:[1.38,.323,s*.75],axis:[0,1,0],ratio:1})),{ids:['e92:steering-wheel'],pivot:[.245,.835,-.35],axis:[-.887,.462,0],ratio:16}]},assets,nodes,credit:credits[0],credits,sources:sourceRecord.sources,limits};
const encoded=Buffer.from(JSON.stringify(manifest)),digest=sha(encoded),file='manifest.'+digest+'.json';await fs.writeFile(path.join(output,file),encoded);files.push(file);
const release={id:manifest.id,revision:1,manifestUrl:'/models/e92-lore/r1/'+file,sha256:digest,renderableCount:nodes.filter(n=>n.assetId).length,assetBytes:assets.reduce((sum,a)=>sum+a.bytes,0),label:'Custom E92 335i',model:'335i',body:'Coupe',engine:'N54 · DOC Race / Precision 6466',transmission:'Manual · exact gearbox unconfirmed'};
await fs.writeFile('data/digital-twin/e92-eddie-reference.json',JSON.stringify(release,null,2)+'\n');
const world=new T.Box3();for(const n of nodes.filter(n=>n.assetId))world.union(new T.Box3(new T.Vector3(...n.bounds.min),new T.Vector3(...n.bounds.max)).applyMatrix4(new T.Matrix4().fromArray(n.matrix)));
const coverage={id:manifest.id,release,editableSources:['tools/build-e92-featured.mjs','tools/digital-twin/hero_castings.py','tools/digital-twin/hero_coachwork.py','tools/digital-twin/hero_interiors.py','tools/geometry/hero-bay-details.mjs','data/digital-twin/source-geometry/hero-details/e92-details.glb','data/digital-twin/source-geometry/hero-details/e92-details.json','tools/extract-e92-body.py','data/digital-twin/source-geometry/e92-coupe/exterior.glb',...['common','n54-engine','turbo-drivetrain','chassis','systems','interior','source-body','modified-trim'].map(s=>'tools/geometry/e92-'+(s==='common'?'build-common':s)+'.mjs')],triangles,vertices,assembledMeshCount:draws,materialCount:materialNames.size,materials:[...materialNames],runtimeSurfaceTextures:{patterns:['carbon-twill','heat-blanket'],source:'Original procedural patterns; no customer photographs are textures.'},bounds:{min:world.min.toArray(),max:world.max.toArray()},assemblies:nodes.filter(n=>n.kind==='assembly').map(n=>({id:n.id,name:n.name,parent:n.parentId})),systems:nodes.filter(n=>n.kind==='system').map(n=>({id:n.id,name:n.name,components:nodes.filter(p=>p.assetId&&p.systemIds.includes(n.id)).length})),components:nodes.filter(n=>n.assetId).map(({id,name,parentId,evidence})=>({id,name,parentId,...evidence})),limitations:sourceRecord.uncertainties};
await fs.writeFile('data/digital-twin/e92-eddie-coverage.json',JSON.stringify(coverage,null,2)+'\n');
await fs.writeFile(path.join(output,'NOTICE.txt'),'BMW 3 Series Coupe by Mike Pan (mikepan / mpan3). Original: CC BY-SA 3.0; current listing: https://blendswap.com/blend/2832 . Source archive: https://gpu-heatmap.multimodal-interaction.org/AttentionVisualizer/bmw.zip .\nAdapted by E34 Lore: fitted body, separated panels, materials, customer-specific trim, original interior and mechanical reconstruction. E92 geometry adaptation: CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/ .\nSource tire texture from cgcars.com is excluded. No customer photograph is incorporated. Manufacturer and business names identify references and do not imply approval or endorsement.\n\nGeometric lettering uses the MgOpen font license:\n'+await fs.readFile('data/digital-twin/standards/helvetiker/LICENSE.txt','utf8'));
for(const file of await fs.readdir(output))if(/^(?:manifest\.)?[a-f0-9]{64}\.(?:glb|json)$/.test(file)&&!files.includes(file))await fs.unlink(path.join(output,file));
console.log(JSON.stringify({release,triangles,vertices,draws,materials:materialNames.size,bounds:coverage.bounds},null,2));

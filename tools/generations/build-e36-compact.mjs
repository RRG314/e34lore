import fs from 'node:fs/promises';
import notices from '../../data/model-notices.json' with {type:'json'};
import {createHash} from 'node:crypto';
import {Group,Box3,Vector3,Matrix4,MeshStandardMaterial} from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {compactPositionedPart} from '../geometry/local-cabin-glb.mjs';
import {compressGeometryGlb} from '../geometry/compress-glb.mjs';
import {pruneModelGlb} from '../geometry/prune-model-glb.mjs';
import {localReferenceTools} from '../geometry/local-reference-review.mjs';
import {buildM42Engine} from './e36-m42-engine.mjs';
import {buildCompactChassis} from './e36-compact-chassis.mjs';
import {buildCompactFittings} from './e36-compact-fittings.mjs';
import {buildCompactClimate} from './e36-compact-climate.mjs';
import {buildCompactRoof} from './e36-compact-roof.mjs';
import {buildCompactCooling} from './e36-compact-cooling.mjs';
import {buildCompactEngineBay} from './e36-compact-engine-bay.mjs';
import {m42InstalledPoint} from './e36-m42-engine.mjs';
import {buildE36ManualGearbox} from './e36-manual-gearbox.mjs';
import {staticPartSurface} from '../geometry/static-part-surface.mjs';
import {loft} from '../geometry/525i-fabrication.mjs';
import {bindReferenceServiceGuides} from './service-guide-bindings.mjs';
import {box,ring,cylinder,tube,lathe,visualMaterials as M} from '../geometry/525i-visual-details.mjs';
import {patch} from '../geometry/vehicle-surfaces.mjs';
import {boltGeometry,fastenerFrame} from './e36-fasteners.mjs';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex'),stable=(p,v)=>p+'-'+sha(v).slice(0,24),I=new Matrix4().toArray();
const root='work/e36-compact/preview',revision=Number(process.argv[2]||1),id='e36-318ti-compact-manual',folder='/models/e36-lore/r'+revision+'/';
const previousReview=await read(root+'/review.json').catch(error=>{if(error.code==='ENOENT')return null;throw error;});
if(!Number.isSafeInteger(revision)||revision<1)throw Error('Invalid Compact revision');
const sourceCredit=await read('private/model-sources/e36-compact/source.json');
if(sourceCredit.license!=='CC BY-NC 4.0'||sourceCredit.sha256!=='06319f95900d30ee2241b11218a9ff9b0edeed869d07412cd7e5aa85d5afcf5f')throw Error('Unreviewed Compact source');
const {parseReference,canonicalParts,catalogPartIdentity,assemblyProcedures,assemblyCatalogParts,assemblyGeometryParts,e36CompactGuides,availableAssemblyServices,specsForNode}=await localReferenceTools();
const partIdentity=catalogPartIdentity(canonicalParts);
const nodes=[],byId=new Map(),scopes=new Map(),bindings={},scenes={engine:new Group(),details:new Group()};
const sourceRoot='private/site-content/public',coupePin=await read('data/digital-twin/e36-reference.json'),coupe=await read(sourceRoot+coupePin.manifestUrl);
const sourceNodes=new Map(coupe.nodes.map(n=>[n.id,n]));
const facts=(await fs.readFile('work/e36-compact/catalog/facts/assemblies.jsonl','utf8')).trim().split('\n').map(JSON.parse),pages=new Map(facts.map(p=>[p.source_url.split('/').at(-1).replace('.html',''),p]));
if(facts.length!==420)throw Error('The Compact catalog is incomplete');
const catalogFacts=await read('work/e36-compact/catalog/facts/manifest.json'),catalogPlan=await read('work/e36-compact/catalog/sql/load-plan.json');
if(catalogPlan.facts_sha256!==catalogFacts.facts_sha256||catalogPlan.context.model_id!=='e36-318ti'||JSON.stringify(catalogPlan.context.selection)!==JSON.stringify(catalogFacts.context))throw Error('The Compact catalog import plan does not match its source facts');
const context={...catalogPlan.context,scope:'Ordering positions retain their production-date, transmission and equipment restrictions.'};
const directory=(await read('work/e36-compact/manual-directory.json')).links;
const manualRoot='https://charm.li/BMW/1995/318ti%20%28E36%2F5%29%20L4-1796cc%201.8L%20DOHC%20%28M42%29/Repair%20and%20Diagnosis/';
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const sourceAliases={clutch:'gearshift_clutch',flywheel:'flywheel_twin_mass_flywheel',oil_pan_oil_level_indicator:'oil_pan_oil_level_indicator',engine_suspension:'engine_suspension',spare_wheel_mounting:'spare_wheel_mounting',front_grille:'front_body_parts',rear_lights:'rear_light',rear_window_wiper:'single_components_for_rear_window_wiper',fuel_supply:'fuel_supply',m_rocker_panel_wheel_arch_trim:'trim_panel',roof_panel:'single_components_for_body_side_frame'};
Object.assign(sourceAliases,{
 wheelhouse_front:'front_body_parts',sound_insulating_front:'sound_insulating',hood:'hood_parts',hydro_unit_abs_control_unit_support:'abs_hydro_unit_control_unit_support',
 engine_mood_mounting_parts:'hood_parts',engine_suspension:'engine_suspension_damper',timing_gear_timing_chain_top:'timing_and_valve_train_timing_chain',
 ignition_coil_spark_plug:'ignition_wiring_spark_plug',injection_tube:'fuel_injection_system_injection_valve',throttle_housing_assy:'throttle_housing_assy_heating_element',
 power_steering_pump:'hydro_steering_vane_pump',air_conditioning_compressor:'rp_air_conditioning_compressor',
 front_turn_indicator:'turn_indicator',additional_turn_indicator_lamp:'turn_indicator',fog_light:'single_parts_fog_lights',bumper_trim_panel_front:'trim_panel_front',
 instruments:'instrument_cluster',license_plate_base:'number_plate_frame',rear_window_wiper:'single_parts_for_rear_window_wiper',
 trim_panel_luggage_compartment:'trunk_trim_panel',roller_sun_blind_storage_shelf:'rear_window_shelf',
 fuel_supply:'fuel_pump_and_fuel_level_sensor',fuel_tank_filler_pipe:'plastic_fuel_tank',tool_kit_lifting_jack:'tool_kit_tool_box',
 catalytic_converter_front_silencer:'catalyst_lambda_probe',control_unit_box:'cable_covering_control_unit_support',brake_pipe_rear:'brake_pipe_rear_disk_brake',sliding_roof_mechanism:'sliding_lifting_roof_frame',
 rear_brake_brake_disc:'rear_wheel_brake_brake_pad_sensor',
});
function pageFor(key){return pages.get(key)||pages.get(sourceAliases[key]);}
function manualFor(page){
 if(page.source_url.includes('water_pump_thermostat'))return ['e36-compact-water-pump','e36-compact-thermostat'].map(id=>assemblyProcedures[id].manuals[0]).map(link=>({chapter:'BMW',page:1,pdf:1,printed:'1995 318ti · M42',title:link.title,href:link.href,guides:[]}));
 const key=page.source_url.split('/').at(-1),patterns=
 /ignition_coil/.test(key)?['Powertrain Management/Ignition System/Ignition Coil/']:
 /hydro_steering_oil_pipes/.test(key)?['Steering and Suspension/Steering/Power Steering/Power Steering Line/Hose/']:
 /coolant_lines/.test(key)?['Heating and Air Conditioning/Hose/Line HVAC/']:
 /drying_container/.test(key)?['Heating and Air Conditioning/Receiver Dryer/']:
 /air_conditioning_condenser/.test(key)?['Heating and Air Conditioning/Condenser HVAC/']:
 /manual_gearbox|gearbox_parts|gearbox_mount|gearbox_suspension/.test(key)?['Transmission and Drivetrain/Manual Transmission/Transaxle/Service and Repair/']:
 /gearshift_clutch/.test(key)?['Transmission and Drivetrain/Clutch/Service and Repair/']:
 /rear_axle_support/.test(key)?['Steering and Suspension/Suspension/Trailing Arm/Service and Repair/']:
 /rear_axle_drive|final_drive/.test(key)?['Transmission and Drivetrain/Differential Assembly/Service and Repair/']:
 /drive_shaft/.test(key)?['Transmission and Drivetrain/Drive/Propeller Shaft/Service and Repair/']:
 /output_shaft/.test(key)?['Transmission and Drivetrain/Axle Shaft Assembly/Service and Repair/']:
 /brake_master/.test(key)?['Brakes and Traction Control/Hydraulic System/Brake Master Cylinder/']:
 /power_brake/.test(key)?['Brakes and Traction Control/Power Brake Assist/Vacuum Brake Booster/']:
 /abs_hydro|hydro_unit_abs/.test(key)?['Brakes and Traction Control/Hydraulic System/Hydraulic Control Assembly - Antilock Brakes/']:
 /brake_pipe/.test(key)?['Brakes and Traction Control/Hydraulic System/Brake Hose/Line/']:
 /brake/.test(key)?['Brakes and Traction Control/Disc Brake System/Service and Repair/']:
 /battery/.test(key)?['Starting and Charging/Battery/Service and Repair/']:
 /water_pump_thermostat/.test(key)?['Engine, Cooling and Exhaust/Cooling System/Water Pump/','Engine, Cooling and Exhaust/Cooling System/Thermostat/']:
 /headlin|sun_visors|slide_lifting/.test(key)?['Body and Frame/Roof and Associated Components/Sunroof / Moonroof/Service and Repair/']:
 /glove_box/.test(key)?['Body and Frame/Interior Moulding / Trim/Glove Compartment/Service and Repair/']:
 /dashboard|centre_console/.test(key)?['Body and Frame/Interior Moulding / Trim/Dashboard / Instrument Panel/Service and Repair/']:
 /door_trim/.test(key)?['Body and Frame/Doors, Hood and Trunk/Doors/Front Door/Front Door Panel/Service and Repair/']:
 /microfilter/.test(key)?['Heating and Air Conditioning/Blower Motor/']:
 /heater_radiator/.test(key)?['Heating and Air Conditioning/Heater Core/']:
 /electric_parts_for_ac|blower/.test(key)?['Heating and Air Conditioning/Blower Motor/']:
 /heater|conditioning|air_channel|outflow|duct/.test(key)?['Heating and Air Conditioning/Heater Core Case/']:
 /engine|piston|crankshaft|cylinder|timing|valve|oil_pump|oil_pan/.test(key)?['Engine, Cooling and Exhaust/Engine/Service and Repair/']:
 /steer/.test(key)?['Steering and Suspension/Steering/Service and Repair/']:
 /spring|strut|wishbone/.test(key)?['Steering and Suspension/Suspension/Service and Repair/']:[];
 const found=patterns.map(path=>directory.find(r=>!r.url.includes('#')&&norm(r.path)===norm(path))||directory.find(r=>!r.url.includes('#')&&norm(r.path).startsWith(norm(path)))).filter(Boolean).slice(0,2).map(r=>({chapter:'BMW',page:1,pdf:1,printed:'1995 318ti · M42',title:r.path.split('/').filter(Boolean).slice(-2).join(' · '),href:r.url,guides:[]}));
 return found.length?found:[{chapter:'BMW',page:0,pdf:0,printed:'1995 318ti · M42',title:'BMW 318ti component-location reference',href:manualRoot+'Diagrams/Components/Quick%20Reference%20Guide/',guides:[]}];
}
function bind(node,key,number){
 const page=pageFor(key);if(!page)return;
 const assemblyId=stable('catalog-assembly',page.source_url),matches=number?page.parts.filter(p=>p.number===number):[];
 const positions=matches.map(p=>({assemblyId,id:assemblyId+'-'+p.record_hash.slice(0,24),number:p.number,partId:partIdentity(p.number)}));
 bindings[node.id]={nodeId:node.id,title:node.name,kind:positions.length===1?'component':'reference',note:'Check the production date and equipment before ordering.',assemblyIds:[assemblyId],positions,manual:manualFor(page),guideIds:[]};
 node.sourceContext={contextId:context.id,assemblyId,...(positions.length===1?{positionId:positions[0].id}:{})};
 node.oem=positions.length===1?positions[0].number:null;node.canonicalId=node.oem?partIdentity(node.oem):null;
}
function record(n){if(byId.has(n.id))throw Error('Duplicate Compact component: '+n.id);nodes.push(n);byId.set(n.id,n);return n;}
const base=(key,name,parent,systems,extra={})=>({id:key,name,parentId:parent,kind:'part',systemIds:systems.map(s=>s.startsWith('system:')?s:'system:'+s),assetId:null,meshNames:[],matrix:[...I],bounds:null,internal:false,canonicalId:null,oem:null,guideIds:[],thumbnail:null,...extra});
record(base('vehicle','1995 BMW 318ti Compact',null,[],{kind:'vehicle'}));
const names={engine:'Engine','engine-bay':'Engine bay',interior:'Interior',body:'Body',exterior:'Exterior',suspension:'Suspension','front-suspension':'Front suspension','rear-suspension':'Rear suspension',steering:'Steering',braking:'Brakes',underbody:'Underbody',fuel:'Fuel system',exhaust:'Exhaust',cooling:'Cooling',electrical:'Electrical',transmission:'Transmission and clutch','manual-gearbox':'Getrag S5D 250G',differential:'Differential',driveshaft:'Driveshaft',hvac:'Heating and ventilation','hvac-box':'Heater box','hvac-blower':'Blower motor','hvac-vents':'Ducts and outlets','body-trim':'Body and trim','sunroof-trim':'Sliding roof','headliner-trim':'Headliner','pillar-trim':'Pillar trim','dashboard-trim':'Dashboard','center-console':'Centre console','carpet-trim':'Carpet','luggage-trim':'Luggage trim','rear-seat-trim':'Rear seat','front-seat-left':'Driver seat','front-seat-right':'Passenger seat','door-trim-front-left':'Left door trim','door-trim-front-right':'Right door trim','front-seat-belts':'Front seat belts','rear-seat-belts':'Rear seat belts','m42-engine':'M42B18 engine','m42-short-block':'M42 short block','m42-head':'M42 cylinder head','m42-timing':'M42 timing drive','m42-oil':'M42 lubrication'};
for(const[key,name]of Object.entries(names))record(base('system:'+key,name,'vehicle',[],{kind:'system'}));
function scope(key,name,systems){const ident='e36assembly:'+key;if(!byId.has(ident))record(base(ident,name,'vehicle',systems,{kind:'assembly'}));return ident;}
scope('body','Compact body shell',['body','exterior']);scope('cabin','Compact interior',['interior']);
const cache=new Map();
function add(key,name,parent,systems,draw,options={}){
 const group=new Group();group.name=key.replace(/[^a-zA-Z0-9_-]/g,'_');draw(group);if(!group.children.length)throw Error('Empty component '+key);
 const matrix=compactPositionedPart(group,cache),bb=new Box3().setFromObject(group,true),asset=key.startsWith('m42:')?'engine':'details';scenes[asset].add(group);
 const n=record(base(key,name,parent,systems,{assetId:'compact:'+asset,meshNames:[group.name],matrix,bounds:{min:bb.min.toArray(),max:bb.max.toArray()},internal:!!options.internal,exterior:!!options.exterior,paintSurface:!!options.paint,displayDirection:options.direction||[0,.4,.3],...(options.cabin?{cabinVisible:true}:{}),...(options.behindTrim?{behindTrim:true}:{}),...(options.trimCover?{trimCover:true}:{}),...(options.engine?{engine:options.engine}:{}),...(options.gearbox?{gearbox:options.gearbox}:{}),...(options.linkage?{linkage:options.linkage}:{})}));
 bind(n,options.page,options.number);return n;
}
const artist=(await read('work/e36-compact/body/parts.json')).parts;
function bodyDisplayDirection(part){
 const shared=sourceNodes.get(part.id)?.displayDirection;if(shared)return [...shared];
 if(part.id.startsWith('e36body:trunk'))return [-.5,1.2,0];
 const side=(part.bounds.min[2]+part.bounds.max[2])/2;
 return part.exterior===false?[0,.65,Math.sign(side)*.3]:[0,.5,Math.sign(side)*.8];
}
for(const p of artist){const n=record(base(p.id,p.name,p.parentId,p.systemIds,{...p,kind:'part',systemIds:p.systemIds.map(s=>'system:'+s),assetId:p.exterior===false?'compact:cabin':'compact:exterior',matrix:[...I],internal:false,canonicalId:null,oem:null,guideIds:[],thumbnail:null,exterior:p.exterior??true,paintSurface:!!p.paintSurface,displayDirection:bodyDisplayDirection(p)}));delete n.page;bind(n,p.page);}
const rearBrake=/^e36axle:rear-(left|right):(?:hub(?::|-|$)|backplate|disc(?::|-|$)|carrier(?::|-|$)|caliper(?::|-|$)|pad-|guide-|retaining-|bleeder|hose$|abs-|bearing(?:-circlip)?$|parking-)/;
const bayAllowed=new Set(['e36bay:radiator','e36bay:fan-shroud','e36bay:cooling-fan','e36bay:fan-clutch','e36bay:washer-tank','e36bay:fuse-box','e36bay:strut-tower-left','e36bay:strut-tower-right','e36bay:airbox','e36bay:airbox-lid','e36bay:air-filter','e36bay:expansion-tank']);
const selected=coupe.nodes.filter(n=>n.assetId&&(n.id.startsWith('wheel:')||n.id.startsWith('e36gearbox:')||n.id.startsWith('e36axle:front')||n.id.startsWith('e36axle:steering')||rearBrake.test(n.id)||bayAllowed.has(n.id)||/^e36bay:(?:fan-|airbox-clip)/.test(n.id)||n.id.startsWith('e36driveshaft:')));
for(const original of selected){
 if(byId.has(original.id)||/^e36axle:front-(left|right):disc$/.test(original.id))continue;
 if(/^e36axle:rear-(?:left|right):(?:hub|hub-nut|bearing|bearing-circlip)$/.test(original.id))continue;
 if(/^e36axle:(?:front|rear)-(?:left|right):hose$/.test(original.id)||/^e36axle:rear-(?:left|right):(?:disc|carrier)$/.test(original.id))continue;
 if(/^e36bay:(?:fan-|cooling-fan)/.test(original.id))continue;
 if(/^e36gearbox:(?:flywheel|clutch-|pressure-plate|input-(?:guide|seal)|guide-bolt-|release-|fork-|slave-)/.test(original.id)||original.id==='e36driveshaft:rear-shaft')continue;
 const n=structuredClone(original);n.guideIds=[];n.canonicalId=null;n.oem=null;delete n.sourceContext;delete n.previousIds;n.thumbnail=null;
 if(/^e36axle:front-(?:left|right):wheel-housing$/.test(n.id)){
  const fit=new Matrix4().makeTranslation(1.35,.3135,0).multiply(new Matrix4().makeScale(.335/.385,.335/.385,1)).multiply(new Matrix4().makeTranslation(-1.35,-.3135,0));
  n.matrix=fit.multiply(new Matrix4().fromArray(n.matrix)).toArray();
 }
 if(n.id==='e36bay:radiator')n.matrix=new Matrix4().makeTranslation(0,-.035,0).multiply(new Matrix4().fromArray(n.matrix)).toArray();
 if(/^e36bay:air(?:box|box-lid|box-clip-|filter)/.test(n.id))n.matrix=new Matrix4().makeTranslation(0,-.018,0).multiply(new Matrix4().fromArray(n.matrix)).toArray();
 if(!byId.has(n.parentId)&&sourceNodes.has(n.parentId)&&!sourceNodes.get(n.parentId).assetId){const p=sourceNodes.get(n.parentId);scope(n.parentId.replace('e36assembly:',''),p.name,p.systemIds);}
 if(/e36bay:(?:fan-|cooling-fan)/.test(n.id))n.matrix=new Matrix4().makeTranslation(-.12,0,0).multiply(new Matrix4().fromArray(n.matrix)).toArray();
 if(/^e36driveshaft:rear-(?:bolt|nut)-/.test(n.id))n.matrix=new Matrix4().makeTranslation(.10475,.0275,0).multiply(new Matrix4().fromArray(n.matrix)).toArray();
 const frontBrake=/^e36axle:front-(left|right):(pad-inner|pad-outer|caliper|carrier|retaining-spring|bleeder|guide-bolt-[12]|guide-boot-[12])$/.exec(n.id);
 if(frontBrake){
  const s=frontBrake[1]==='left'?-1:1,key=frontBrake[2];let fit;
  if(key==='pad-inner'||key==='pad-outer')fit=new Matrix4().makeTranslation(0,0,-s*(key==='pad-inner'?.021:.027));
  else {const anchor=s*(key==='carrier'?.659:.729),scale=key==='carrier'?.657142857:.935483871,shift=key==='carrier'?0:-s*.024;
   fit=new Matrix4().makeTranslation(0,0,anchor+shift).multiply(new Matrix4().makeScale(1,1,scale)).multiply(new Matrix4().makeTranslation(0,0,-anchor));}
  n.matrix=fit.multiply(new Matrix4().fromArray(n.matrix)).toArray();
 }
 const rearCaliper=/^e36axle:rear-(left|right):(pad-inner|pad-outer|caliper|retaining-spring|bleeder|guide-bolt-[12]|guide-boot-[12])$/.exec(n.id);
 if(rearCaliper){
  const s=rearCaliper[1]==='left'?-1:1,key=rearCaliper[2];let fit;
  if(key==='pad-inner'||key==='pad-outer')fit=new Matrix4().makeTranslation(0,0,-s*(key==='pad-inner'?.047:.055));
  else fit=new Matrix4().makeTranslation(0,0,s*(.7355-.051)).multiply(new Matrix4().makeScale(1,1,.913978495)).multiply(new Matrix4().makeTranslation(0,0,-s*.7355));
  n.matrix=fit.multiply(new Matrix4().fromArray(n.matrix)).toArray();
 }
 if(n.id.includes('bearing-circlip')&&!selected.some(p=>p.id===n.parentId))n.parentId='e36axle:rear-'+(n.id.includes('left')?'left':'right')+':central-arm';
 record(n);
 const old=coupe.catalog.bindings[n.id],page=old?.assemblyIds.map(a=>coupe.catalog.assemblies[a]?.key).map(pageFor).find(Boolean);
 if(page)bind(n,page.source_url.split('/').at(-1).replace('.html',''),original.oem);
 if(/^e36bay:(?:radiator|fan-shroud(?::|$)|expansion-tank)/.test(n.id))bind(n,'radiator',n.id==='e36bay:radiator'?'17111728907':undefined);
 if(n.id==='e36driveshaft:heat-shield')bind(n,'heat_insulation');
}
const gearboxMaterials={...M,iron:new MeshStandardMaterial({name:'Compact transmission cast iron',color:0x464b4d,metalness:.56,roughness:.58})};
buildE36ManualGearbox((...args)=>byId.has(args[0])?byId.get(args[0]):add(...args),scope('manual-gearbox','Getrag S5D 250G',['transmission','manual-gearbox']),gearboxMaterials,{clutchDiameter:215});
buildM42Engine(add,scope);buildCompactChassis(add,scope);buildCompactFittings(add);buildCompactClimate(add,scope);buildCompactCooling(add);buildCompactEngineBay(add,scope);
scope('fuel-pocket','Fuel filler recess',['body','fuel']);
bind(byId.get('e36luggage:spare-wheel'),'steel_rim','36111095069');
bindings['e36luggage:spare-carrier']={nodeId:'e36luggage:spare-carrier',title:'Compact underfloor spare-wheel carrier',kind:'reference',note:'Use the fitted carrier and lifting mechanism to identify replacement hardware.',assemblyIds:[],positions:[],guideIds:[],manual:[{chapter:'BMW',page:0,pdf:0,printed:'BMW 318ti · underfloor space-saver',title:'BMW 318ti spare-wheel arrangement and lifting tool',href:'https://lemon-manuals.org.ua/BMW/1996/318ti%20%28E36%2F5%29%20L4-1895cc%201.9L%20DOHC%20%28M44%29/Repair%20and%20Diagnosis/Technical%20Service%20Bulletins/All%20Technical%20Service%20Bulletins/General%20Information/Suspension/',guides:[]}]};
for(const [side,s]of [['left',-1],['right',1]]){
 const parent='e36assembly:front-axle',z=s*.704;
 add('e36axle:front-'+side+':disc',side+' 318ti front solid brake disc · 286×12 mm',parent,['braking','front-suspension'],g=>{
  const profile=[[.0395,.047],[.071,.047],[.080,.035],[.092,.007],[.143,.007],[.143,-.005],[.092,-.005],[.076,.027],[.068,.041],[.0395,.041],[.0395,.047]];
  const f=lathe(g,profile,M.machined,'z',112);f.position.set(1.35,.3135,z);if(s<0)f.rotation.y=Math.PI;
 },{page:'front_brake_brake_disc',number:'34116757751',direction:[.1,0,s*.85]});
 bindings['e36axle:front-'+side+':disc'].visualSources=[{title:'Brembo 08.5359 · 286×12 mm, 52 mm height, 79 mm centring',url:'https://www.bremboparts.com/europe/en/catalogue/bmw-3-compact-e36-318-ti/000003825-1'}];
 add('e36axle:rear-'+side+':disc',side+' Compact rear solid disc · 272×10 mm','e36assembly:rear-axle',['braking','rear-suspension'],g=>{
  const profile=[[.0375,.7575],[.081,.7575],[.084,.746],[.084,.6895],[.136,.6895],[.136,.6795],[.080,.6795],[.080,.7515],[.0375,.7515],[.0375,.7575]];
  const disc=lathe(g,profile,M.machined,'z',112);disc.position.set(-1.35,.3135,0);if(s<0)disc.rotation.y=Math.PI;
 },{page:'rear_brake_brake_disc',number:'34216758553',direction:[0,0,s*.9]});
 add('e36axle:rear-'+side+':carrier',side+' Compact rear caliper carrier','e36assembly:rear-axle',['braking','rear-suspension'],g=>{
  for(const y of [.3035,.4135]){box(g,[.082,.022,.060],[-1.440,y,s*.683],M.dark,.007);ring(g,.014,.0065,.025,[-1.481,y,s*.6655],M.dark,'z',32);}
  tube(g,[[-1.408,.3035,s*.664],[-1.408,.4135,s*.664]],.011,M.dark);
 },{page:'rear_wheel_brake_brake_pad_sensor',direction:[-.2,0,s*.55]});
 for(const [axle,x,connectorZ]of [['front',1.35,.6769355],['rear',-1.35,.6570806]])add('e36axle:'+axle+'-'+side+':hose',side+' '+axle+' brake hose and body retainer','e36assembly:'+axle+'-axle',['braking',axle+'-suspension'],g=>{
  tube(g,[[x-.148,.3785,s*connectorZ],[x-.17,.4835,s*.60],[x-.10,.54,s*.57]],.004,M.rubber);ring(g,.011,.004,.004,[x-.10,.54,s*.57],M.machined,'y',32);
 },{page:axle==='front'?'brake_pipe_front_abs':'brake_pipe_rear_disk_brake',direction:[-.25,.16,s*.3]});
 for(const [axle,x]of [['front',1.35],['rear',-1.35]])for(let i=0;i<3;i++)add('e36compact:brake-line-clip-'+axle+'-'+side+'-'+i,axle+' '+side+' brake-pipe clip '+(i+1),'e36assembly:'+axle+'-axle',['braking','underbody'],g=>ring(g,.006,.003,.008,[x+(i-1)*.09,.34,s*.53],M.plastic,'x',20),{page:'brake_pipe_rear'});
 const root='e36body:door-'+side;
 add(root+':inner-shell',side+' inner door reinforcement and vapour barrier',root,['body','interior'],g=>{
  patch(g,M.plastic,(u,v)=>[-.48+u*1.25,.35+v*.35,s*(.778-.014*Math.sin(u*Math.PI))],40,20);
  tube(g,[[-.47,.50,s*.784],[.30,.52,s*.792],[.77,.55,s*.765]],.012,M.steel);
 },{page:'front_door_hinge_door_brake',behindTrim:true,direction:[0,.05,s*.75]});
 add(root+':regulator',side+' window regulator and motor',root,['body','interior'],g=>{
  for(const x of [-.25,.52])tube(g,[[x,.39,s*.783],[x,.73,s*.771]],.006,M.steel);
  tube(g,[[-.25,.40,s*.779],[.52,.70,s*.775]],.007,M.steel);cylinder(g,.032,.028,[.35,.44,s*.77],M.steel,'z',40);
 },{page:'door_window_lifting_mechanism',behindTrim:true,direction:[0,.1,s]});
}
add('e36bay:intake-bellows','M42 airflow-meter connection and intake bellows','e36assembly:cooling',['engine-bay','engine'],g=>tube(g,[[1.21,.744,-.24],[1.20,.77,-.15],[1.27,.774,-.08],m42InstalledPoint([.2525,.370,-.215])],.030,M.rubber),{page:'intake_silencer_filter_cartridge',direction:[.2,.4,-.6]});
const headlinerSurface=staticPartSurface('work/e36-compact/body/cabin.glb','e36cabin_headliner');
for(const [i,x]of[-.10,-.83].entries())for(const [side,s]of [['left',-1],['right',1]]){
 const key='e36compact:grab-'+i+'-'+side;
 const anchors=[-.09,.09].map(dx=>{const p=headlinerSurface([x+dx,0,s*.52],[0,1,0]);if(!p)throw Error('Grab handle has no headliner mounting surface');return p;});
 add(key,side+' '+(i?'rear':'front')+' roof grab handle','e36assembly:cabin',['interior','headliner-trim'],g=>tube(g,[anchors[0],[x-.09,anchors[0][1]-.034,s*.497],[x+.09,anchors[1][1]-.034,s*.497],anchors[1]],.007,M.plastic),{page:'headlining_handle',cabin:true,direction:[0,.6,s*.4]});
 for(const [j,p]of anchors.entries())add(key+':screw-'+j,'Grab-handle mounting screw',key,['interior','headliner-trim'],g=>boltGeometry(fastenerFrame(g,[p[0],p[1]-.002,p[2]],[0,1,0]),M,{diameter:.004,length:.018,af:.007}),{page:'headlining_handle',behindTrim:true,cabin:true});
}
const roofSurface=staticPartSurface('work/e36-compact/body/exterior.glb','e36body_roof');
const railY=x=>{const hit=roofSurface([x,2,.445],[0,-1,0]);if(!hit)throw Error('Cassette has no roof mounting surface');return hit[1]-.023;};
add('e36roof:storage-pan','Compact sliding-roof cassette','e36assembly:body',['interior','sunroof-trim'],g=>{
 for(const s of [-1,1])loft(g,Array.from({length:21},(_,i)=>{const x=-.99+i*.0495;return[[x,railY(x),s*.445],.015,.011];}),M.steel,{sides:4,up:[0,1,0],roundness:.1});
 for(const x of [-.99,0])box(g,[.03,.015,.90],[x,railY(x),0],M.steel,.005);
},{page:'sliding_roof_mechanism',behindTrim:true,cabin:true,direction:[0,.8,0]});
for(const [side,s]of [['left',-1],['right',1]]){
 add('e36roof:guide-'+side,side+' sunroof guide rail','e36roof:storage-pan',['sunroof-trim','interior'],g=>loft(g,Array.from({length:21},(_,i)=>{const x=-.98+i*.0485;return[[x,railY(x)+.004,s*.422],.009,.007];}),M.machined,{sides:4,up:[0,1,0],roundness:.1}),{page:'sliding_roof_mechanism',behindTrim:true,direction:[0,.9,s*.5]});
 add('e36roof:cable-'+side,side+' sunroof drive cable','e36roof:storage-pan',['sunroof-trim','interior'],g=>tube(g,[[-.96,railY(-.96),s*.43],[-.40,railY(-.40),s*.43],[.0,railY(0),s*.37],[.11,1.30,0]],.0025,M.steel),{page:'sliding_roof_mechanism',behindTrim:true});
 for(const [i,x]of[-.96,.0].entries())add('e36roof:drain-'+side+'-'+i,side+' '+(i?'front':'rear')+' sunroof drain hose','e36roof:storage-pan',['sunroof-trim','body'],g=>tube(g,[[x,1.332,s*.44],[x+(i?.2:-.15),1.24,s*.56],[x+(i?.55:-.3),.80,s*.70],[x+(i?.5:-.25),.32,s*.70]],.0055,M.rubber),{page:'sliding_roof_mechanism',behindTrim:true,direction:[0,.3,s*.8]});
 for(let i=0;i<5;i++)add('e36roof:mount-'+side+'-'+i,side+' roof-cassette screw '+(i+1),'e36roof:storage-pan',['sunroof-trim','body'],g=>boltGeometry(fastenerFrame(g,[-.92+i*.22,railY(-.92+i*.22)-.006,s*.446],[0,-1,0]),M,{diameter:.005,length:.016,af:.008}),{page:'sliding_roof_mechanism',behindTrim:true});
}
buildCompactRoof(add);
// Complete hierarchy and scoped inspection groups before the parser checks it.
for(const n of [...nodes]){
 if(n.parentId&&!byId.has(n.parentId))scope(n.parentId.replace('e36assembly:',''),n.parentId.includes('gearbox')?'Manual transmission':n.parentId.includes('cooling')?'Cooling services':'Vehicle assembly',[]);
 for(const system of n.systemIds)if(!byId.has(system))record(base(system,system.replace('system:','').replaceAll('-',' '),'vehicle',[],{kind:'system'}));
 if(n.assetId&&n.systemIds.includes('system:interior')){
  const groups=[[/seat-left/,'front-seat-left'],[/seat-right/,'front-seat-right'],[/rear-(?:backrest|cushion)/,'rear-seat-trim'],[/dashboard|column|steering-wheel|center-stack|instrument/,'dashboard-trim'],[/console|shifter|handbrake|armrest|cupholder/,'center-console'],[/carpet|floor-mat/,'carpet-trim'],[/seat-belts/,'front-seat-belts'],[/headliner|grab-|sun-visors/,'headliner-trim'],[/door-left/,'door-trim-front-left'],[/door-right/,'door-trim-front-right'],[/luggage|parcel-shelf/,'luggage-trim']];
  n.systemIds.push(...groups.filter(([rx])=>rx.test(n.id)).map(([,key])=>'system:'+key));
  n.systemIds=[...new Set(n.systemIds)];
 }
 if(/^e36cabin:(?:carpet|dashboard|console|headliner|rear-side-trim)/.test(n.id)||n.id.endsWith(':door-card'))n.trimCover=true;
}
const hoodSurface=staticPartSurface('work/e36-compact/body/exterior.glb','e36body_hood');
const generatedGroups=new Map(Object.values(scenes).flatMap(scene=>scene.children.map(group=>[group.name,group])));
const hoodInterference=[];
for(const n of nodes.filter(n=>n.assetId&&!n.exterior&&!n.internal&&n.systemIds.some(s=>['system:engine-bay','system:engine','system:cooling'].includes(s)))){
 const generated=generatedGroups.get(n.meshNames[0]);
 if(generated){
  const transform=new Matrix4().fromArray(n.matrix),samples=new Map();
  generated.traverse(mesh=>{if(!mesh.isMesh)return;const positions=mesh.geometry.getAttribute('position');for(let i=0;i<positions.count;i++){
   const point=new Vector3().fromBufferAttribute(positions,i).applyMatrix4(transform);if(point.y<.65)continue;
   const key=Math.round(point.x/.035)+':'+Math.round(point.z/.035),old=samples.get(key);if(!old||old.y<point.y)samples.set(key,point);
  }});
  for(const point of samples.values()){const ceiling=hoodSurface([point.x,2,point.z],[0,-1,0]);if(ceiling&&point.y>ceiling[1]-.003){hoodInterference.push({id:n.id,point:point.toArray(),ceiling:ceiling[1]});break;}}
  continue;
 }
 const bounds=new Box3(new Vector3(...n.bounds.min),new Vector3(...n.bounds.max)).applyMatrix4(new Matrix4().fromArray(n.matrix)),centre=bounds.getCenter(new Vector3()),ceiling=hoodSurface([centre.x,2,centre.z],[0,-1,0]);
 if(ceiling&&bounds.max.y>ceiling[1]-.005)hoodInterference.push({id:n.id,point:[centre.x,bounds.max.y,centre.z],ceiling:ceiling[1]});
}
if(hoodInterference.length)throw Error('Closed-hood interference: '+JSON.stringify(hoodInterference));
const incomplete=Object.values(assemblyProcedures).filter(job=>job.modelId===id).flatMap(job=>{const missing=[...assemblyGeometryParts(job)].filter(id=>!byId.get(id)?.assetId);return missing.length?[{job:job.id,missing}]:[];});
if(incomplete.length)throw Error('Missing Compact service geometry: '+JSON.stringify(incomplete));
globalThis.FileReader=class{async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();}async readAsDataURL(blob){this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onloadend?.();}};
await fs.mkdir(root+folder,{recursive:true});const assets=[],files=[];
async function asset(key,bytes){if(bytes.length>8*1024*1024)throw Error(key+' exceeds per-asset viewer budget: '+bytes.length);const hash=sha(bytes),url=folder+hash+'.glb';await fs.writeFile(root+url,bytes);const a={id:key,url,sha256:hash,bytes:bytes.length};assets.push(a);files.push(a);}
for(const key of ['exterior','cabin'])await asset('compact:'+key,await fs.readFile('work/e36-compact/body/'+key+'.meshopt.glb'));
for(const a of coupe.assets){
 const kept=nodes.filter(n=>n.assetId===a.id);if(!kept.length)continue;
 const bytes=await fs.readFile(sourceRoot+a.url);if(sha(bytes)!==a.sha256)throw Error('E36 shared source changed');
 const nextId='compact:shared-'+a.id.split(':').at(-1);await asset(nextId,pruneModelGlb(bytes,new Set(kept.flatMap(n=>n.meshNames))));for(const n of kept)n.assetId=nextId;
}
for(const [key,scene]of Object.entries(scenes))await asset('compact:'+key,await compressGeometryGlb(Buffer.from(await new GLTFExporter().parseAsync(scene,{binary:true})),{normalBits:12}));
const total=assets.reduce((n,a)=>n+a.bytes,0);if(total>24*1024*1024)throw Error('Compact exceeds total viewer budget: '+total);if(assets.length>10)throw Error('Too many Compact geometry assets');
const catalogFolder='/catalog/workshop/e36-318ti-compact-1995/r'+revision+'/';await fs.mkdir(root+catalogFolder,{recursive:true});
async function catalogAsset(data){const bytes=Buffer.from(JSON.stringify(data)),hash=sha(bytes),url=catalogFolder+hash+'.json';await fs.writeFile(root+url,bytes);const asset={url,sha256:hash,bytes:bytes.length};files.push(asset);return asset;}
const assemblies={},systems={},searchItems=[];
for(const p of facts){
 const assemblyId=stable('catalog-assembly',p.source_url),items=p.parts.map(row=>({id:assemblyId+'-'+row.record_hash.slice(0,24),partId:partIdentity(row.number),number:row.number,name:row.name,reference:row.reference,quantity:row.quantity,packageQuantity:row.package_quantity,conditions:row.conditions,replacedBy:row.replaced_by,recordHash:row.record_hash}));
 const drawings=p.drawings.map(d=>({id:stable('catalog-drawing',assemblyId+':'+d.source_id),assembly_id:assemblyId,source_id:stable('catalog-source',p.source_url),remote_url:d.image_url,image_path:null,credit:'BMW catalog illustration · source: BMWPartsDeal',source_label:d.name,rights_status:d.rights_status,coordinate_space:'percent',hotspots:d.hotspots,applicability:d.scope||p.source_vehicle_label,assemblies:{catalog_context_id:context.id}}));
 const a=await catalogAsset({schemaVersion:1,contextId:context.id,assemblyId,title:p.title,sourceUrl:p.source_url,sourceSha256:p.source_sha256,sourceSelection:p.source_vehicle_label,sourceConditions:p.source_conditions,unselectedOptions:p.unselected_options,items,drawings});
 const keys=[...new Set(nodes.filter(n=>n.sourceContext?.assemblyId===assemblyId).flatMap(n=>n.systemIds))];
 assemblies[assemblyId]={id:assemblyId,title:p.title,category:p.category,key:p.source_url.split('/').at(-1).replace('.html',''),contextId:context.id,sourceUrl:p.source_url,sourceSha256:p.source_sha256,itemCount:items.length,systemIds:keys,manual:manualFor(p),drawingPreviews:drawings.slice(0,1).map(({id,assembly_id,remote_url,image_path,assemblies})=>({id,assembly_id,remote_url,image_path,assemblies})),...a};
 for(const system of keys)(systems[system]??=[]).push(assemblyId);
 for(const item of items)searchItems.push({number:item.number,name:item.name,partId:item.partId,assemblyId,positionId:item.id});
}
const guides={};
const catalog={schemaVersion:1,modelId:id,modelRevision:revision,context,bindings,assemblies,systems,guides,search:await catalogAsset({schemaVersion:1,contextId:context.id,items:searchItems}),coverage:{renderable:nodes.filter(n=>n.assetId).length,bound:Object.keys(bindings).length,withCandidates:Object.values(bindings).filter(b=>b.positions.length).length,sourcePages:facts.length,expectedPages:420,sourcePositions:searchItems.length,distinctNumbers:new Set(searchItems.map(p=>p.number)).size}};
const openingPanels=[
 {id:'e36body:hood',label:'Hood',pivot:[.78,.978,0],axis:[0,0,1],angle:67,slide:[0,0,0]},
 ...[['left',-1],['right',1]].map(([side,s])=>({id:'e36body:door-'+side,label:side==='left'?'Left door':'Right door',pivot:[.805,.6,s*.765],axis:[0,1,0],angle:s*65,slide:[0,0,0]})),
 {id:'e36body:trunk',label:'Hatch',pivot:[-1.25,1.33,0],axis:[0,0,1],angle:-75,slide:[0,0,0]},
 {id:'e36body:fuel-flap',label:'Fuel filler flap',pivot:[-.767,.60,.813],axis:[0,1,0],angle:85,slide:[0,0,0]},
 {id:'e36assembly:fuel-pocket',label:'Fuel filler recess',follows:'e36body:fuel-flap',pivot:[0,0,0],axis:[0,1,0],angle:0,slide:[0,0,0]},
 {id:'e36body:sunroof',label:'Sunroof',pivot:[-.28,1.37,0],axis:[0,0,1],angle:0,slide:[-.49,-.025,0],dropBeforeSlide:true},
 {id:'e36luggage:floor-cover',label:'Luggage floor cover',requires:'e36body:trunk',pivot:[-1.27,.474,0],axis:[0,0,1],angle:-65,slide:[0,.015,0]},
 {id:'e36luggage:spare-carrier',label:'Spare-wheel carrier',requires:'e36body:trunk',pivot:[-1.41,.20,0],axis:[0,0,1],angle:10,slide:[0,-.04,0]},
];
if(byId.has('e36cabin:glovebox'))openingPanels.push({id:'e36cabin:glovebox',label:'Glove box',pivot:[.43,.55,.35],axis:[0,0,1],angle:65,slide:[0,0,0]});
for(const [side,s]of [['left',-1],['right',1]])if(byId.has('e36cabin:seat-'+side+':backrest'))openingPanels.push({id:'e36cabin:seat-'+side+':backrest',label:side==='left'?'Driver seat back':'Passenger seat back',pivot:[-.38,.45,s*.40],axis:[0,0,1],angle:-55,slide:[0,0,0]});
for(const [side,s]of [['left',-1],['right',1]])if(byId.has('e36cabin:rear-backrest-'+side))openingPanels.push({id:'e36cabin:rear-backrest-'+side,label:side==='left'?'Left rear seat back':'Right rear seat back',pivot:[-1.08,.49,s*.30],axis:[0,0,1],angle:-75,slide:[0,0,0]});
const vehicleReference={id,model:'318ti',year:1995,body:'Compact',engine:'M42B18',transmission:'Manual'};
const manifest={schemaVersion:2,units:'m',id,revision,reference:'1995 BMW 318ti Compact · M42B18 · Getrag S5D 250G',vehicleReference,mechanicalExplosion:true,explosionLayout:'components',studioLighting:true,assets,nodes,catalog,openingPanels,cabin:{driver:{position:[-.43,1.09,-.35],target:[.43,.84,-.25]},rear:{position:[-1.04,1.10,0],target:[.40,.80,0]},movement:{min:[-1.31,.49,-.58],max:[.24,1.24,.58]}},credit:{author:'E34 Lore contributors / Nothing Software',url:sourceCredit.url,license:'CC BY-NC 4.0',licenseUrl:sourceCredit.licenseUrl},credits:[{author:sourceCredit.author,url:sourceCredit.url,license:sourceCredit.license,licenseUrl:sourceCredit.licenseUrl},...(coupe.credits??[])],limits:notices[id].description+' '+notices[id].changes};
for(const node of nodes)for(const flag of ['cabinVisible','cabinGlazing','trimCover','behindTrim'])if(node[flag]===false)delete node[flag];
bindReferenceServiceGuides(manifest,{series:'e36',guides:e36CompactGuides,assemblyProcedures,assemblyCatalogParts,specsForNode:(series,node)=>specsForNode(series,node,id)});
for(const [node,guide]of [['m42:water-pump','e36-compact-water-pump'],['m42:thermostat','e36-compact-thermostat']]){
 if(!bindings[node]?.positions.length||!bindings[node].guideIds.includes(guide))throw Error('Missing Compact catalog-to-repair binding: '+node);
}
try{parseReference(manifest);}catch(error){console.error(JSON.stringify(error.issues??error.message));process.exit(1);}
const services=availableAssemblyServices(manifest);if(services.length!==38)throw Error('Compact guided repair geometry is incomplete: '+services.length+'/38');
const bytes=Buffer.from(JSON.stringify(manifest)),hash=sha(bytes),manifestUrl=folder+'manifest.'+hash+'.json';if(bytes.length>4*1024*1024)throw Error('Compact manifest exceeds reader budget');await fs.writeFile(root+manifestUrl,bytes);files.unshift({url:manifestUrl,sha256:hash,bytes:bytes.length});
const release={...vehicleReference,revision,label:'318ti Compact · Manual',manifestUrl,sha256:hash,contextId:context.id,guidedRepairs:true,renderableCount:nodes.filter(n=>n.assetId).length,assetBytes:total};
if(previousReview?.release.revision===revision&&previousReview.release.sha256!==hash)throw Error('The existing Compact revision is immutable; choose a new revision.');
const archives=previousReview&&previousReview.release.revision!==revision?[previousReview.release,...(previousReview.archives||[])]:previousReview?.archives||[];
const retainedFiles=new Map([...(previousReview?.files||[]),...files].map(file=>[file.url,file]));
await fs.writeFile(root+'/review.json',JSON.stringify({release,archives,files:[...retainedFiles.values()],license:sourceCredit.license,publication:'local-only'},null,2)+'\n');
console.log(JSON.stringify({release,assets:assets.map(a=>[a.id,a.bytes]),catalogPages:facts.length,parts:searchItems.length,panels:openingPanels.length,services:services.length}));

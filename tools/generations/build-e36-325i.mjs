import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {Group,Matrix4,Box3,Vector3,Mesh,Float32BufferAttribute} from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {bodyMaterials,hoodPoint,trunkPoint} from './e36-325i-body.mjs';
import {buildE36Cabin} from './e36-325i-cabin.mjs';
import {fit as cabinFit} from './e36-cabin-surfaces.mjs';
import {buildE36Mechanical} from './e36-325i-mechanical.mjs';
import {buildE36ServiceParts,replacedE36ServiceParts} from './e36-service-parts.mjs';
import {configureE36ClimateRoof,removedE36ClimateParts} from './e36-climate-roof-bindings.mjs';
import {bindE36ServiceGuides,bindE36M50TUPlugs} from './e36-service-bindings.mjs';
import {compactPart,compactPositionedPart} from '../geometry/local-cabin-glb.mjs';
import {compressGeometryGlb} from '../geometry/compress-glb.mjs';
import {box,tube,cylinder} from '../geometry/525i-visual-details.mjs';
import {patch} from '../geometry/vehicle-surfaces.mjs';
import {localReferenceTools} from '../geometry/local-reference-review.mjs';

const revision=Number(process.argv[2]||1);
if(!Number.isSafeInteger(revision)||revision<1||revision>999)throw Error('Expected an E36 reference revision from 1 to 999');
const root='work/e36/model',id='e36-325i-coupe-manual',folder='/models/e36-lore/r'+revision+'/';
const hash=data=>createHash('sha256').update(data).digest('hex');
const stable=(prefix,value)=>prefix+'-'+hash(value).slice(0,24);
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
const {parseReference,canonicalParts,catalogPartIdentity,assemblyProcedures,assemblyCatalogParts,e36Guides,specsForNode}=await localReferenceTools();
const partIdentity=catalogPartIdentity(canonicalParts);
const identity=new Matrix4().toArray();
const facts=(await fs.readFile('work/e36/catalog/facts/assemblies.jsonl','utf8')).trim().split('\n').map(row=>JSON.parse(row));
const context=(await read('work/e36/catalog/sql/load-plan.json')).context;
const pages=new Map(facts.map(page=>[new URL(page.source_url).pathname.split('/').at(-1).replace(/\.html$/,''),page]));
const sourceKeys={
  hood:['engine_mood_mounting_parts'],front_panel:['front_body_parts'],trunk_lid:['trunk_lid_closing_system'],glazing:['glazing'],
  floor_panel:['floor_panel_trunk_wheel_housing_rear'],floor_trim:['trim_panel_leg_room'],instrument_panel:['trim_panel_dashboard'],
  center_console:['centre_console'],glove_box:['glove_box'],
  front_seat_rail:['front_seat_rail'],front_seat_seat_cushion:['seat_front_cushion_cover'],
  front_seat_backrest:['front_seat_backrest_frame'],front_seat_headrest:['seat_front_head_restraint'],
  rear_seat:['seat_rear_cushion_cover'],hydro_steering_box:['power_steering'],wheelhouse_front:['wheel_arch_front'],
  front_spring_strut_wheel_carrier:['front_spring_strut_shock_absorber'],
  rear_spring_strut_mounting_parts:['single_components_for_rear_spring_strut'],
  drive_shaft:['drive_shaft_swivel_joint'],output_shaft:['side_shaft_wheel_bearings'],
  drive_shaft_cen_bearing_const_vel_joint:['drive_shaft_center_bearing_universal_joint'],
  door_trim_panels_lateral_trim_panels:['door_trim_panel'],covering_rear:['roller_sun_blind_storage_shelf'],
  light_alloy_rim_cross_spoke:['bmw_light_alloy_wheel_cross_spoke'],wiper_linkage:['single_components_for_wiper_arm'],
  sliding_roof_mechanism:['slide_lifting_roof_cover_ceiling_frame'],roof_trim_panel:['headlining_handle'],
  covering_roof:['headlining_handle'],grab_handle:['headlining_handle'],safety_belt_front:['safety_belt_front'],
  steering_column:['fixed_steering_column_tube'],radio:['single_components_stereo_system'],
  bumper_rear:['trim_panel_rear'],emblems_letters:['emblems_letterings'],clutch:['gearshift_clutch'],flywheel:['flywheel_twin_mass_flywheel'],fuel_tank:['plastic_fuel_tank'],
  fuel_tank_filler_pipe:['side_panel_tail_trim'],heat_insulation:['sound_insulating'],radiator:['radiator_expansion_tank_frame'],
  power_steering_pump:['hydro_steering_vane_pump'],air_conditioning_compressor:['rp_air_conditioning_compressor'],starter_individual_parts:['starter_parts'],
  exhaust_system_rear:['rear_silencer'],air_duct:['air_ducts'],spare_wheel:['tool_kit_lifting_jack'],
  protective_mouldings:['trim_panel'],covering_column_center:['lateral_trim_panel'],
};
const repairSources=await read('src/series/e36-repair-sources.json');
const manualRoot='https://charm.li/BMW/1995/325is%20%28E36%29%20L6-2494cc%202.5L%20DOHC%20%28M50%20TU%29/Repair%20and%20Diagnosis/';
const directory=(await read('work/e36/repair-directory.json')).links;
function manualLinks(page){
  const title=page.title.toLowerCase();
  const bodyTargets=[
    [/engine_mood_mounting_parts/, 'Body and Frame/Doors, Hood and Trunk/Hood/Locations/', 'Hood location'],
    [/trunk_lid_closing_system/, 'Body and Frame/Doors, Hood and Trunk/Trunk / Liftgate/Locations/Standard/', 'Trunk lid location'],
    [/outside_mirror/, 'Body and Frame/Mirrors/Service and Repair/Replacing Rear-View Mirror On Front Door/', 'Door mirror replacement'],
    [/trim_panel_dashboard/, 'Body and Frame/Interior Moulding / Trim/Dashboard / Instrument Panel/Service and Repair/Replacing Instrument Panel Trim, Dash Board/', 'Dashboard trim replacement'],
    [/glove_box/, 'Body and Frame/Interior Moulding / Trim/Glove Compartment/Service and Repair/Replacing Glove Box/', 'Glove box replacement'],
    [/slide_lifting_roof/, 'Body and Frame/Roof and Associated Components/Sunroof / Moonroof/Service and Repair/Removing and Installing Sun Roof Lid/', 'Sunroof lid removal and installation'],
    [/door_trim_panel/, 'Body and Frame/Doors, Hood and Trunk/Doors/Front Door/Front Door Panel/', 'Front door panel reference'],
    [/front_door_hinge_door_brake/, 'Body and Frame/Doors, Hood and Trunk/Doors/Front Door/Front Door Limiter/', 'Door check strap reference'],
    [/door_window_lifting_mechanism/, 'Body and Frame/Doors, Hood and Trunk/Doors/Front Door/Front Door Window Regulator/', 'Front door window regulator'],
    [/\/(?:m_)?trim_panel_rear\.html$/, 'Body and Frame/Bumper/Rear Bumper/Service and Repair/Replacing Complete Rear Bumper/', 'Rear bumper replacement'],
    [/bumper_trim_panel_front/, 'Body and Frame/Bumper/Front Bumper/Service and Repair/Replacing Complete Front Bumper (E36)/', 'Front bumper replacement'],
    [/steering_wheel_airbag|dashboard_covering_passenger_s_airbag/, 'Restraints and Safety Systems/Air Bag Systems/Air Bag(s) Arming and Disarming/', 'Airbag system precautions'],
    [/front_seat_(?:backrest|electrical_backrest)_frame|bmw_sports_seat_frame/, 'Body and Frame/Seats/Seat Back/Service and Repair/Front/Replacing Backrest Shell on Front Seat (Electrical/Mechanical)/', 'Front seat backrest shell'],
    [/seat_front_head_restraint|rear_seat_head_restraint/, 'Body and Frame/Seats/Head Rest/', 'Head restraints'],
    [/front_seat_rail/, 'Body and Frame/Seats/Seat Track/', 'Seat runners and mounting'],
    [/seat_front_cushion_cover|pad_seat_pan_of_bmw_sports_seat|single_parts_of_front_seat_controls/, 'Body and Frame/Seats/Service and Repair/Front Seats/', 'Front seat removal and installation'],
    [/seat_rear_cushion_cover/, 'Body and Frame/Seats/Service and Repair/Rear Seats/Load Through System/Cushion and Backrest/', 'Load-through rear seat cushion and backrest'],
    [/safety_belt_front|safety_belt_rear/, 'Restraints and Safety Systems/Seat Belt Systems/Seat Belt/', 'Seat belts'],
    [/fixed_steering_column_tube/, 'Steering and Suspension/Steering/Steering Column/Service and Repair/Removing and Installing Complete Steering Column/', 'Steering column removal and installation'],
    [/floor_covering|floor_mats_lock/, 'Body and Frame/Interior Moulding / Trim/Carpet/', 'Interior carpet'],
    [/headlining_handle/, 'Body and Frame/Interior Moulding / Trim/Headliner/', 'Headliner and roof trim'],
    [/sun_visors/, 'Body and Frame/Interior Moulding / Trim/Sun Visor/', 'Sun visors'],
    [/roller_sun_blind_storage_shelf/, 'Body and Frame/Interior Moulding / Trim/Rear Shelf/', 'Rear parcel shelf'],
    [/centre_console|armrest_front/, 'Body and Frame/Interior Moulding / Trim/Console/', 'Centre console'],
    [/gearshift_knobs_coverings_plaques/, 'Transmission and Drivetrain/Manual Transmission/Transaxle/Shifter M/T/', 'Manual gearshift'],
    [/air_conditioning_control/, 'Heating and Air Conditioning/Control Assembly/', 'Heating and air-conditioning controls'],
    [/air_ducts/, 'Heating and Air Conditioning/Air Register/', 'Dashboard air outlets'],
    [/pedals_supporting_bracket_clutch_pedal/, 'Transmission and Drivetrain/Clutch/Clutch Pedal Assembly/', 'Clutch pedal assembly'],
    [/pedals_supporting_bracket_brake_pedal/, 'Brakes and Traction Control/Brake Pedal Assy/', 'Brake pedal assembly'],
    [/accelerator_pedal_bowden_cable/, 'Powertrain Management/Fuel Delivery and Air Induction/Accelerator Pedal/', 'Accelerator pedal'],
    [/cover_door_sill_wheel_arch|lateral_trim_panel/, 'Body and Frame/Interior Moulding / Trim/Trim Panel/', 'Interior trim reference'],
  ];
  const target=bodyTargets.find(([pattern])=>pattern.test(page.source_url));
  const bodySource=target&&directory.find(row=>row.path===target[1]);
  if(bodySource)return [{chapter:'BMW',page:1,pdf:1,printed:'1995 325is',title:target[2],href:bodySource.url,guides:[]}];
  const source=repairSources.find(item=>item.title.toLowerCase().includes('gearbox')&&/gearbox/.test(title))||repairSources.find(item=>item.title.toLowerCase().includes('water pump')&&/water_pump_thermostat/.test(page.source_url))||repairSources.find(item=>item.title.toLowerCase().includes('clutch')&&/clutch/.test(title));
  if(source)return [{chapter:'BMW',page:1,pdf:1,printed:'1995 325is',title:source.title,href:source.reference.href,guides:[]}];
  const phrases=/brake/.test(title)?['Brakes and Traction Control/Disc Brake System/Service and Repair/']:
    /gearbox|transmission/.test(title)?['Transmission and Drivetrain/Manual Transmission\/Transaxle/Service and Repair/']:
    /clutch/.test(title)?['Transmission and Drivetrain/Clutch/Service and Repair/']:
    /engine|cylinder|piston|oil pan/.test(title)?['Engine, Cooling and Exhaust/Engine/Service and Repair/']:
    /radiator|coolant|water pump|thermostat|cooling/.test(title)?['Engine, Cooling and Exhaust/Cooling System/Service and Repair/']:
    /steering|tie rod/.test(title)?['Steering and Suspension/Steering/Service and Repair/']:
    /spring|axle|suspension|wheel carrier/.test(title)?['Steering and Suspension/Suspension/Service and Repair/']:
    /door|seat|trim|roof|hood|trunk|glaz/.test(title)?['Body and Frame/Service and Repair/']:[];
  const match=phrases.map(phrase=>directory.find(row=>row.path===phrase)||directory.find(row=>row.path===phrase.slice(0,phrase.lastIndexOf('Service and Repair/')))).find(Boolean);
  return [{chapter:'BMW',page:1,pdf:1,printed:'1995 325is · '+page.category,title:'BMW service information · '+page.category,href:match?.url||manualRoot,guides:[]}];
}
const nodes=[{id:'vehicle',name:'1995 BMW 325i Coupe · US 325is',parentId:null,kind:'vehicle',systemIds:[],assetId:null,meshNames:[],matrix:identity,bounds:null,internal:false,canonicalId:null,oem:null,guideIds:[],thumbnail:null}];
const systemNames={engine:'Engine','engine-bay':'Engine bay',transmission:'Transmission and clutch','manual-gearbox':'Getrag S5D 250G',driveshaft:'Propeller shaft',differential:'Differential',cooling:'Cooling',suspension:'Suspension','front-suspension':'Front suspension','rear-suspension':'Rear suspension',steering:'Steering',braking:'Brakes',underbody:'Underbody',fuel:'Fuel',exhaust:'Exhaust',interior:'Cabin',body:'Body and panels',exterior:'Exterior trim',electrical:'Electrical components'};
for(const[key,name]of Object.entries(systemNames))nodes.push({...nodes[0],id:'system:'+key,name,parentId:'vehicle',kind:'system'});
for(const [key,name]of [['m50-engine','M50TU engine internals'],['m50-short-block','M50TU short block'],['m50-head','M50TU cylinder head'],['m50-timing','M50TU timing drive'],['m50-oil','M50TU lubrication']])nodes.push({...nodes[0],id:'system:'+key,name,parentId:'system:engine',kind:'system'});
for(const [key,name]of [['body-trim','Interior trim and fasteners'],['dashboard-trim','Dashboard and footwell trim'],['center-console','Centre console and shifter'],['front-seat-left','Driver seat trim and frame'],['front-seat-right','Passenger seat trim and frame'],['carpet-trim','Carpet, mats and sill covers'],['front-seat-belts','Front seat belts and guides'],['pillar-trim','Pillar trim'],['headliner-trim','Headlining and roof fittings'],['door-trim-front-left','Left door trim and regulator'],['door-trim-front-right','Right door trim and regulator']])nodes.push({...nodes[0],id:'system:'+key,name,parentId:'system:interior',kind:'system'});
const scenes={body:new Group(),cabin:new Group(),wheels:new Group(),axles:new Group(),gearbox:new Group(),mechanical:new Group(),engine:new Group()};
const bindings={},seen=new Set(nodes.map(n=>n.id));
const geometryCache=new Map();
function scope(key,name,systems,parent='vehicle'){
  const nodeId='e36assembly:'+key;if(seen.has(nodeId))return nodeId;seen.add(nodeId);
  nodes.push({...nodes[0],id:nodeId,name,parentId:parent,kind:'assembly',systemIds:systems.map(s=>'system:'+s)});return nodeId;
}
function sourcePage(key){return pages.get(key)||(sourceKeys[key]||[]).map(key=>pages.get(key)).find(Boolean);}
function bind(node,page,number){
  if(!page)return;
  const assemblyId=stable('catalog-assembly',page.source_url);
  const matches=number?page.parts.filter(row=>row.number===number):[];
  const positions=matches.map(row=>({assemblyId,id:assemblyId+'-'+row.record_hash.slice(0,24),number:row.number,partId:partIdentity(row.number)}));
  if(matches.length){node.canonicalId=partIdentity(matches[0].number);node.oem=matches[0].number;}
  node.sourceContext={contextId:context.id,assemblyId,...(positions.length===1?{positionId:positions[0].id}:{})};
  bindings[node.id]={nodeId:node.id,title:node.name,kind:matches.length?'component':'assembly',note:matches.length?'Catalog identity; check production and equipment conditions. Geometry includes reference-shaped surfaces.':'Assembly reference. No exact ordering number is inferred from appearance.',assemblyIds:[assemblyId],positions,manual:manualLinks(page),guideIds:[],visualSources:[{title:page.title,url:page.source_url}]};
}
function add(nodeId,name,parentId,systems,draw,options={}){
  name=name.charAt(0).toUpperCase()+name.slice(1);
  if(seen.has(nodeId))throw Error('Duplicate model identity: '+nodeId);seen.add(nodeId);
  const group=new Group();group.name=nodeId.replaceAll(/[^a-zA-Z0-9_-]/g,'_');draw(group);
  if(!group.children.length)throw Error('Empty E36 part: '+nodeId);
  let matrix;
  if(options.centered&&!options.localFrame)matrix=compactPositionedPart(group,geometryCache);
  else {compactPart(group);matrix=options.localFrame??identity;}
  if(options.localFrame){
    const inverse=new Matrix4().fromArray(matrix).invert();
    group.traverse(object=>{if(object.isMesh)object.geometry.applyMatrix4(inverse);});
  }
  const bounds=new Box3().setFromObject(group,true);
  if(bounds.isEmpty()||!bounds.min.toArray().every(Number.isFinite)||!bounds.max.toArray().every(Number.isFinite))throw Error('Invalid E36 geometry: '+nodeId);
  const asset=options.exterior?'body':options.cabin||nodeId.startsWith('e36cabin:')?'cabin':nodeId.startsWith('wheel:')?'wheels':nodeId.startsWith('e36axle:')?'axles':nodeId.startsWith('e36gearbox:')?'gearbox':'mechanical';scenes[asset].add(group);
  const node={...nodes[0],id:nodeId,name,parentId,kind:'part',matrix,systemIds:systems.map(s=>'system:'+s),assetId:'e36:'+asset,meshNames:[group.name],bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},exterior:!!options.exterior,paintSurface:!!options.paint,displayDirection:options.direction||[0,.25,0],internal:!!options.internal,
    ...(options.cabin||options.glazing?{cabinVisible:true}:{}),...(options.glazing?{cabinGlazing:true}:{}),...(options.behindTrim?{behindTrim:true}:{}),...(options.trimCover?{trimCover:true}:{}),
    ...(options.gearbox?{gearbox:options.gearbox}:nodeId.startsWith('e36gearbox:')?{gearbox:{section:false,spread:options.direction??[0,-.4,.2]}}:{})};
  nodes.push(node);bind(node,sourcePage(options.page),options.number);return node;
}
scope('body','Body shell and opening panels',['body','exterior']);
const artist=await read('work/e36/donor/body-reference.json');
const artistBytes=await fs.readFile('work/e36/donor/body.glb');
const artistJsonLength=artistBytes.readUInt32LE(12),artistDocument=JSON.parse(artistBytes.subarray(20,20+artistJsonLength));
const artistNames=new Set(artistDocument.nodes.map(node=>node.name));
function exteriorSeparation(id){
  const side=id.includes('left')?-1:id.includes('right')?1:0;
  const fixed={
    'e36body:hood':[.15,1.25,0], 'e36body:trunk':[-.35,1.15,0],
    'e36body:roof':[0,1.40,0], 'e36body:sunroof':[0,1.90,0],
    'e36body:windshield':[.35,.80,0], 'e36body:rear-window':[-.40,.80,0],
    'e36body:cowl':[.30,.55,0], 'e36body:nose-panel':[.85,.12,0],
    'e36body:tail-panel':[-.80,.15,0],
  };
  if(fixed[id])return fixed[id];
  if(id.includes('bumper'))return[id.includes('front')?1.20:-1.15,-.08,0];
  if(id.endsWith(':window'))return[.03,.72,side*1.15];
  if(id.endsWith(':mirror'))return[.35,.42,side*1.55];
  if(id.endsWith(':trim'))return[.02,.12,side*1.45];
  if(/^e36body:door-(left|right)$/.test(id))return[.03,.10,side*1.15];
  if(id.includes('front-fender'))return[.50,.10,side*.85];
  if(id.includes('rear-quarter'))return[-.48,.18,side*.85];
  if(id.includes('quarter-window'))return[-.48,.70,side*1.15];
  if(id.includes('headlight'))return[1.05,.32,side*.35];
  if(id.includes('tail-light'))return[-.95,.30,side*.40];
  if(id.includes('rocker'))return[0,-.18,side*1.35];
  return[0,.42,side*1.40];
}
for(const part of artist.parts){
  if(/^e36cabin:pillar-lining-a-/.test(part.id)||part.id==='e36cabin:headliner')continue;
  if(seen.has(part.id)||!part.meshNames.every(name=>artistNames.has(name)))throw Error('Invalid E36 body component: '+part.id);
  seen.add(part.id);
  const direction=exteriorSeparation(part.id);
  const node={...nodes[0],id:part.id,name:part.name,parentId:part.parentId,kind:'part',systemIds:part.systemIds.map(id=>'system:'+id),
    assetId:'e36:exterior',meshNames:part.meshNames,bounds:part.bounds,exterior:part.exterior??true,paintSurface:!!part.paintSurface,displayDirection:direction,
    ...(part.cabinVisible?{cabinVisible:true}:{}),...(part.cabinGlazing?{cabinVisible:true,cabinGlazing:true}:{})};
  nodes.push(node);bind(node,sourcePage(part.page));
}
buildE36Cabin(add,scope);
await buildE36Mechanical(add,scope);

// Reuse the shared M50 component masters, with E36 source bindings and sump packaging.
const sourceRoot=path.resolve('private/site-content/public');
const pin=await read('data/digital-twin/525i-service-release.json');
const donor=await read(sourceRoot+pin.manifestUrl);
const excluded=new Set(donor.nodes.filter(n=>/^m50:(oil-pan|oil-pickup|oil-drain-plug|oil-pan-bolt)/.test(n.id)).map(n=>n.id));
let changed=true;while(changed){changed=false;for(const n of donor.nodes)if(n.parentId&&excluded.has(n.parentId)&&!excluded.has(n.id)){excluded.add(n.id);changed=true;}}
const engineNodes=donor.nodes.filter(n=>n.id.startsWith('m50:')&&!excluded.has(n.id));
const engineScope=scope('engine','M50TU six-cylinder engine',['engine','engine-bay']);
const engineTransform=new Matrix4().makeTranslation(-.10,-.061,0);
const engineParts=new Map();
for(const n of engineNodes){
  if(seen.has(n.id))throw Error('Conflicting shared engine identity');seen.add(n.id);
  const offset=/piston|rod-/.test(n.id)?[0,.55,.10]:/crankshaft|oil-pump/.test(n.id)?[0,-.45,0]:/intake|injector|fuel-rail|throttle/.test(n.id)?[0,.15,-.55]:/exhaust/.test(n.id)?[0,0,.55]:/timing|pulley|sprocket|tensioner|water-pump|thermostat/.test(n.id)?[.65,.12,0]:[0,.65,0];
  const node={...n,name:n.name.replace(/E34|525i/g,'M50TU'),parentId:n.parentId?.startsWith('m50:')?n.parentId:engineScope,systemIds:[...new Set(['system:engine','system:engine-bay','system:m50-engine',...n.systemIds.filter(id=>id.startsWith('system:m50-'))])],matrix:identity,assetId:n.assetId?'e36:engine':null,meshNames:n.assetId?[n.id.replaceAll(':','_')]:[],exterior:false,paintSurface:false,displayDirection:n.displayDirection||offset,guideIds:[],canonicalId:null,oem:null};
  delete node.sourceContext;delete node.previousIds;delete node.thumbnail;
  node.thumbnail=null;
  if(n.assetId)engineParts.set(n.id,{source:n,node});nodes.push(node);
}
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
for(const asset of donor.assets.filter(a=>engineNodes.some(n=>n.assetId===a.id))){
  const bytes=await fs.readFile(sourceRoot+asset.url);
  if(hash(bytes)!==asset.sha256)throw Error('Shared engine source hash mismatch');
  const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');gltf.scene.updateMatrixWorld(true);
  for(const {source,node}of engineParts.values()){
    if(source.assetId!==asset.id)continue;
    const group=new Group();group.name=node.meshNames[0];
    const placement=engineTransform.clone().multiply(new Matrix4().fromArray(source.matrix));
    gltf.scene.traverse(o=>{
      if(!o.isMesh)return;let p=o,match=false;while(p){if(source.meshNames.includes(p.name)){match=true;break;}p=p.parent;}
      if(!match)return;
      const geometry=o.geometry.clone();
      for(const name of ['position','normal']){
        const attribute=geometry.getAttribute(name);if(!attribute)continue;
        const values=[];for(let i=0;i<attribute.count;i++)values.push(attribute.getX(i),attribute.getY(i),attribute.getZ(i));
        geometry.setAttribute(name,new Float32BufferAttribute(values,3));
      }
      geometry.applyMatrix4(placement.clone().multiply(o.matrixWorld));group.add(new Mesh(geometry,o.material));
    });
    if(!group.children.length)throw Error('Missing shared M50 component: '+node.id);
    compactPart(group);scenes.engine.add(group);const b=new Box3().setFromObject(group,true);node.bounds={min:b.min.toArray(),max:b.max.toArray()};
    if(source.bounds){
      const expected=new Box3(new Vector3(...source.bounds.min),new Vector3(...source.bounds.max)).applyMatrix4(placement);
      if(!expected.expandByScalar(.005).containsBox(b))throw Error('Shared engine component moved outside its installed bounds: '+node.id);
    }
    const key=node.id.replace('m50:','');
    const enginePages=[
      [/^(?:rod|rod-cap|rod-bolt|rod-shell)(?::|$)/,'crankshaft_connecting_rod'],
      [/^(?:piston|piston-pin|piston-ring)(?::|$)/,'crankshaft_pistons'],
      [/^(?:crankshaft|main-cap|main-bolt|main-shell)(?::|$)/,'crankshaft_with_bearing_shells'],
      [/oil-filter/,'lubrication_system_oil_filter'],[/oil-pump/,'lubrication_system_oil_pump_with_drive'],
      [/water-pump|thermostat|pump-nut/,'water_pump_thermostat'],[/exhaust/,'exhaust_manifold'],
      [/intake|throttle|fuel-rail|injector/,'intake_manifold_system'],[/vanos/,'cylinder_head_vanos'],
      [/cam|valve|tappet|lifter|spring|retainer/,'valve_timing_gear_camshaft'],
      [/front-cover-bolt/,'timing_case'],[/rocker-cover|valve-cover|coil-cover|cover-bolt|oil-filler/,'cylinder_head_cover'],[/head|spark-plug|ignition-coil/,'cylinder_head_attached_parts'],
      [/alternator/,'alternator_individual_parts'],[/starter/,'starter_individual_parts'],
      [/power-steering/,'power_steering_pump'],[/ac-compressor/,'air_conditioning_compressor'],
      [/pulley|belt/,'belt_drive_water_pump_alternator'],[/timing|sprocket|tensioner|guide/,'timing_gear_timing_chain_top'],
      [/block|core-plug/,'engine_block_mounting_parts'],
    ];
    const page=(source.oem?facts.find(page=>page.parts.some(row=>row.number===source.oem)):undefined)||sourcePage(enginePages.find(([pattern])=>pattern.test(key))?.[1]);
    bind(node,page,source.oem);
  }
}
add('e36body:hood:inner-frame','Hood bracing and acoustic pad','e36body:hood',['body'],g=>{
  for(const s of [-1,1])tube(g,[1.0,1.2,1.50,1.80].map(x=>{const p=hoodPoint(x,s*.45);return[p[0],p[1]-.020,p[2]];}),.008,bodyMaterials.paint);
  for(const x of [1.0,1.45,1.79])tube(g,[-.50,0,.50].map(z=>{const p=hoodPoint(x,z);return[p[0],p[1]-.020,p[2]];}),.007,bodyMaterials.paint);
  patch(g,bodyMaterials.rubber,(u,v)=>{const p=hoodPoint(1.01+u*.72,(v*2-1)*.50);return[p[0],p[1]-.023,p[2]];},36,24);
},{page:'heat_insulation',exterior:true,direction:[0,.85,0]});
add('e36body:trunk:inner-frame','Trunk lid inner bracing and latch','e36body:trunk',['body'],g=>{
  for(const s of [-1,1])tube(g,[[-1.70,s*.54],[-1.95,s*.30],[-2.16,s*.54]].map(([x,z])=>{const p=trunkPoint(x,z);return[p[0],p[1]-.025,p[2]];}),.011,bodyMaterials.paint);
  for(const x of [-1.70,-2.16])tube(g,[-.54,0,.54].map(z=>{const p=trunkPoint(x,z);return[p[0],p[1]-.025,p[2]];}),.009,bodyMaterials.paint);
  const latch=trunkPoint(-2.18,0);box(g,[.038,.040,.071],[latch[0],latch[1]-.037,0],bodyMaterials.rubber,.005);
},{page:'trunk_lid_closing_system',exterior:true,direction:[-.1,.7,0]});
for(const [side,sign]of [['left',-1],['right',1]])for(const y of [.42,.76]){
  add('e36body:hinge-fixed-'+side+'-'+y,side+' door hinge pillar bracket','e36assembly:body',['body'],g=>{
    box(g,[.052,.036,.030],[.649,y,sign*.756],bodyMaterials.chrome,.004);
    cylinder(g,.008,.048,[.639,y,sign*.768],bodyMaterials.chrome,'y',24);
  },{page:'front_door_hinge_door_brake',direction:[.1,0,sign*.3]});
  add('e36body:door-'+side+':hinge-'+y,side+' door hinge leaf','e36body:door-'+side,['body'],g=>{
    box(g,[.058,.020,.025],[.620,y,sign*.768],bodyMaterials.chrome,.003);
  },{page:'front_door_hinge_door_brake',exterior:true,direction:[0,0,sign*.3]});
}
add('e36body:fuel-neck','Filler recess, cap and tether','e36assembly:body',['fuel','body'],g=>{
  cylinder(g,.064,.020,[-1.78,.798,.763],bodyMaterials.rubber,'z',40);cylinder(g,.039,.018,[-1.78,.798,.773],bodyMaterials.rubber,'z',32);
  tube(g,[[-1.81,.79,.773],[-1.83,.765,.774],[-1.78,.750,.775]],.002,bodyMaterials.rubber);
},{page:'plastic_fuel_tank',direction:[0,0,.5]});

for(const id of [...replacedE36ServiceParts,...removedE36ClimateParts]){
  const index=nodes.findIndex(node=>node.id===id);if(index<0)throw Error('Missing service component to replace: '+id);
  const [old]=nodes.splice(index,1);seen.delete(id);delete bindings[id];
  for(const scene of Object.values(scenes))for(const name of old.meshNames){const object=scene.getObjectByName(name);if(object)object.removeFromParent();}
}
buildE36ServiceParts(add);

const installed=id=>{
  const node=nodes.find(node=>node.id===id),bounds=node?.bounds;
  if(!bounds)throw Error('Missing installed component: '+id);
  const world=new Box3(new Vector3(...bounds.min),new Vector3(...bounds.max)).applyMatrix4(new Matrix4().fromArray(node.matrix));
  return {min:world.min.toArray(),max:world.max.toArray()};
};
if(installed('m50:block').min[0]<.65)throw Error('The M50 block is outside the front engine bay');
if(installed('e36luggage:well').min[1]<.270)throw Error('The spare-wheel well projects below its rear body envelope');
for(const [side,sign]of [['left',-1],['right',1]]){
  const tower=installed('e36bay:strut-tower-'+side);
  const hoodHeight=Math.min(...[1.13,1.25,1.37].map(x=>hoodPoint(x,sign*.50)[1]));
  if(tower.max[1]>hoodHeight-.005)throw Error('Strut tower intersects the closed hood: '+side);
  for(const suffix of ['window','mirror','trim','inner-shell','door-card']){
    const node=nodes.find(node=>node.id==='e36body:door-'+side+':'+suffix);
    if(node?.parentId!=='e36body:door-'+side)throw Error('Door component has no opening attachment: '+side+' '+suffix);
  }
  const rails=installed('e36cabin:seat-'+side+':rails');
  if(rails.min[1]<.237||rails.min[1]>.246)throw Error('Seat mounting feet do not meet the carpet: '+side);
  for(const suffix of ['headrest','back-cover','back-frame','release']){
    const node=nodes.find(node=>node.id==='e36cabin:seat-'+side+':'+suffix);
    if(node?.parentId!=='e36cabin:seat-'+side+':backrest')throw Error('Seat folding attachment is missing: '+side+' '+suffix);
  }
  for(let i=1;i<=10;i++){
    const clip=nodes.find(node=>node.id==='e36body:door-'+side+':trim-clip-'+i);
    if(clip?.parentId!=='e36body:door-'+side+':door-card')throw Error('Door clip is detached from its trim: '+side+' '+i);
  }
}

// Hardware without an ordering identity belongs to its source assembly, never to an inferred OEM number.
const nodesById=new Map(nodes.map(node=>[node.id,node]));
for(const node of nodes.filter(node=>node.assetId&&!bindings[node.id])){
  let parent=nodesById.get(node.parentId);
  while(parent&&!parent.sourceContext)parent=nodesById.get(parent.parentId);
  const page=parent?.sourceContext&&facts.find(page=>stable('catalog-assembly',page.source_url)===parent.sourceContext.assemblyId);
  if(page)bind(node,page);
}
for(const node of nodes.filter(node=>node.assetId&&node.id.startsWith('e36cabin:'))){
  if(!bindings[node.id])throw Error('Cabin component has no catalog source: '+node.id);
}
const serviceParts=Object.values(assemblyProcedures).filter(job=>job.modelId===id).map(job=>({guide:job.topic,parts:new Set(assemblyCatalogParts(job))}));
for(const node of nodes.filter(node=>node.assetId)){
  if(node.systemIds.includes('system:interior')||node.id==='e36cabin:floor'||/^e36body:door-(?:left|right)(?::(?:inner-shell|regulator))?$/.test(node.id)){
    const targets=[
      [/^e36cabin:(?:dashboard|instruments|knee-panel|undertray-right|steering|column-|glovebox|pedal|toe-trim|duct-|demister)/,'dashboard-trim'],
      [/^e36cabin:(?:center-|console|rear-console|armrest|shifter-|shift-|radio|climate-|onboard-)/,'center-console'],
      [/^e36cabin:seat-left:/,'front-seat-left'],[/^e36cabin:seat-right:/,'front-seat-right'],
      [/^e36cabin:(?:carpet|floor|mat-|rear-mat-|sill-)/,'carpet-trim'],
      [/^e36cabin:(?:front-belt-|belt-guide-)|^e36cabin:seat-(?:left|right):buckle/,'front-seat-belts'],
      [/pillar/,'pillar-trim'],[/^e36cabin:(?:headlin|grab-|visor-|ceiling-)|^e36body:sunroof:lining$/,'headliner-trim'],
      [/^e36body:door-left(?::|$)/,'door-trim-front-left'],[/^e36body:door-right(?::|$)/,'door-trim-front-right'],
    ];
    node.systemIds.push('system:body-trim',...targets.filter(([pattern])=>pattern.test(node.id)).map(([,key])=>'system:'+key));
    if(!node.behindTrim&&(/^e36cabin:(?:carpet|dashboard$|knee-panel$|undertray-right$|column-trim-(?:upper|lower)$|console(?::(?:rear-shell|shift-surround|front-ashtray|cup-holder))?$|center-stack$|armrest$|shifter-boot$|glovebox$|toe-trim-|b-pillar-.*:trim$)|^e36cabin:seat-(?:left|right):(?:cushion|thigh-extension|backrest|back-cover|side-trim)$|^e36cabin:(?:pillar-lining-|headliner$|grab-handle-.*:cap-)|^e36body:sunroof:lining$|^e36body:door-(?:left|right):(?:door-card|pull|pocket|latch-handle|speakers)$/.test(node.id)))node.trimCover=true;
  }
  const guideIds=serviceParts.filter(job=>job.parts.has(node.id)&&job.guide).map(job=>job.guide);
  node.guideIds=guideIds;if(bindings[node.id])bindings[node.id].guideIds=guideIds;
}

globalThis.FileReader=class{async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();}async readAsDataURL(blob){this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onloadend?.();}};
await fs.mkdir(root+folder,{recursive:true});
const artistHash=hash(artistBytes),artistUrl=folder+artistHash+'.glb';
await fs.writeFile(root+artistUrl,artistBytes);
const assets=[{id:'e36:exterior',url:artistUrl,sha256:artistHash,bytes:artistBytes.length}];
for(const[key,scene]of Object.entries(scenes)){
  const bytes=await compressGeometryGlb(Buffer.from(await new GLTFExporter().parseAsync(scene,{binary:true})),{normalBits:12});
  if(bytes.length>8*1024*1024)throw Error('E36 '+key+' asset exceeds the viewer budget: '+bytes.length+' bytes');
  const loaded=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const names=new Set();loaded.scene.traverse(object=>names.add(object.name));
  for(const node of nodes.filter(node=>node.assetId==='e36:'+key))if(!node.meshNames.some(name=>names.has(name)))throw Error('Exported component is missing: '+node.id);
  const sha256=hash(bytes),url=folder+sha256+'.glb';await fs.writeFile(root+url,bytes);assets.push({id:'e36:'+key,url,sha256,bytes:bytes.length});
}
const catalogFolder='/catalog/workshop/e36-325i-coupe-1995/r'+revision+'/';await fs.mkdir(root+catalogFolder,{recursive:true});
async function catalogAsset(value){const bytes=Buffer.from(JSON.stringify(value)),sha256=hash(bytes),url=catalogFolder+sha256+'.json';await fs.writeFile(root+url,bytes);return{url,sha256,bytes:bytes.length};}
const assemblies={},searchItems=[],catalogSystems={};
for(const page of facts){
  const assemblyId=stable('catalog-assembly',page.source_url),key=new URL(page.source_url).pathname.split('/').at(-1).replace(/\.html$/,'');
  const items=page.parts.map(row=>({id:assemblyId+'-'+row.record_hash.slice(0,24),partId:partIdentity(row.number),number:row.number,name:row.name,reference:row.reference,quantity:row.quantity,packageQuantity:row.package_quantity,conditions:row.conditions,replacedBy:row.replaced_by,recordHash:row.record_hash}));
  const drawings=page.drawings.map(d=>({id:stable('catalog-drawing',assemblyId+':'+d.source_id),assembly_id:assemblyId,source_id:stable('catalog-source',page.source_url),remote_url:d.image_url,image_path:null,credit:'BMW catalog illustration · source: BMWPartsDeal',source_label:d.name,rights_status:d.rights_status,coordinate_space:'percent',hotspots:d.hotspots,applicability:d.scope||page.source_vehicle_label,assemblies:{catalog_context_id:context.id}}));
  const asset=await catalogAsset({schemaVersion:1,contextId:context.id,assemblyId,title:page.title,sourceUrl:page.source_url,sourceSha256:page.source_sha256,sourceSelection:page.source_vehicle_label,sourceConditions:page.source_conditions,unselectedOptions:page.unselected_options,items,drawings});
  const systems=[...new Set(nodes.filter(n=>n.sourceContext?.assemblyId===assemblyId).flatMap(n=>n.systemIds))];
  assemblies[assemblyId]={id:assemblyId,title:page.title,category:page.category,key,contextId:context.id,sourceUrl:page.source_url,sourceSha256:page.source_sha256,itemCount:items.length,systemIds:systems,manual:manualLinks(page),...asset};
  for(const system of systems)(catalogSystems[system]??=[]).push(assemblyId);
  for(const item of items)searchItems.push({number:item.number,name:item.name,partId:item.partId,assemblyId,positionId:item.id});
}
const guides=Object.fromEntries(e36Guides.map(guide=>[guide.slug,{title:guide.title,kind:guide.kind,status:guide.reviewStatus,sourceChecked:guide.sourceChecked}]));
const catalog={schemaVersion:1,modelId:id,modelRevision:revision,context:{id:context.id,name:context.name,scope:'1995 325is Coupe source selection. Transmission and production restrictions remain with each ordering position.'},bindings,assemblies,systems:catalogSystems,guides,search:await catalogAsset({schemaVersion:1,contextId:context.id,items:searchItems}),coverage:{renderable:nodes.filter(n=>n.assetId).length,bound:Object.keys(bindings).length,withCandidates:Object.values(bindings).filter(b=>b.positions.length).length,sourcePages:facts.length,expectedPages:461,sourcePositions:searchItems.length,distinctNumbers:new Set(searchItems.map(row=>row.number)).size}};
const configuration={id,model:'325i',year:1995,body:'Coupe',engine:'M50TU',transmission:'Manual'};
const openingPanels=[
  {id:'e36body:hood',label:'Hood',pivot:[.675,.925,0],axis:[0,0,1],angle:67,slide:[0,0,0]},
  ...[['left',-1],['right',1]].map(([side,s])=>({id:'e36body:door-'+side,label:side==='left'?'Left door':'Right door',pivot:[.639,.61,s*.777],axis:[0,1,0],angle:s*65,slide:[0,0,0]})),
  {id:'e36body:trunk',label:'Trunk',pivot:[-1.603,.995,0],axis:[0,0,1],angle:-66,slide:[0,0,0]},
  {id:'e36body:sunroof',label:'Sunroof',pivot:[-.60,1.32,0],axis:[0,0,1],angle:5,slide:[-.505,-.050,0],dropBeforeSlide:true},
  {id:'e36body:fuel-door',label:'Fuel flap',pivot:[-1.692,.800,.786],axis:[0,1,0],angle:85,slide:[0,0,0]},
  {id:'e36cabin:glovebox',label:'Glove box',pivot:[.333,.568,.428],axis:[0,0,1],angle:68,slide:[0,0,0],camera:{position:[-.20,.84,.25],target:[.34,.63,.43]}},
  {id:'e36luggage:floor-cover',label:'Spare-wheel cover',requires:'e36body:trunk',pivot:[-1.51,.578,0],axis:[0,0,1],angle:-58,slide:[0,.045,0]},
  ...[['left',-1],['right',1]].flatMap(([side,s])=>[
    {id:'e36cabin:seat-'+side+':backrest',label:side==='left'?'Driver seat back':'Passenger seat back',pivot:[...cabinFit.frontSeat.backPivot,s*cabinFit.frontSeat.lateral],axis:[0,0,1],angle:cabinFit.frontSeat.foldDegrees,slide:[0,0,0]},
    {id:'e36cabin:rear-backrest-'+side,label:side==='left'?'Left rear seat back':'Right rear seat back',pivot:[cabinFit.rearSeat.pivotX,cabinFit.rearSeat.pivotY,cabinFit.rearSeat.sections[side].centerZ],axis:[0,0,1],angle:cabinFit.rearSeat.foldDegrees,slide:[0,0,0]},
  ]),
];
const manifest={schemaVersion:2,units:'m',id,revision,reference:'1995 BMW 325i Coupe · US 325is · M50TU · Getrag S5D 250G',mechanicalExplosion:true,studioLighting:true,vehicleReference:configuration,openingPanels,cabin:{driver:{position:[-.50,1.045,-.36],target:[.25,.79,-.11]},rear:{position:[-1.22,1.08,0],target:[.25,.77,0]},movement:{min:[-1.40,.48,-.58],max:[.19,1.18,.58]}},assets,nodes,catalog,credit:{author:'E34 Lore contributors / Ricy / UVZZZ / Silbergrau',url:'https://github.com/RRG314/e34lore',license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/'},credits:[artist.credit,donor.credit],limits:'Attributed Ricy coupe body, adapted to the published envelope and axle locations, with authored cabin and chassis details and shared M50 reference components. Published dimensions are recorded separately from photo-matched surfaces. Castings, interior contours, clearances and installed mounting coordinates remain reference geometry; this is not manufacturing CAD or a verified removal procedure.'};
const ignitionAssembly=Object.values(catalog.assemblies).find(assembly=>assembly.key==='ignition_coil_spark_plug');
configureE36ClimateRoof(manifest);
bindE36M50TUPlugs(manifest,ignitionAssembly,JSON.parse(await fs.readFile(root+ignitionAssembly.url,'utf8')));
bindE36ServiceGuides(manifest,{assemblyProcedures,assemblyCatalogParts,e36Guides,specsForNode});
try{parseReference(manifest);}catch(error){throw Error('E36 reference validation failed: '+error.message);}
const bytes=Buffer.from(JSON.stringify(manifest)),sha256=hash(bytes),manifestUrl=folder+'manifest.'+sha256+'.json';await fs.writeFile(root+manifestUrl,bytes);
const release={...configuration,revision,guidedRepairs:true,label:'325i Coupe · Manual · US 325is',contextId:context.id,manifestUrl,sha256,renderableCount:nodes.filter(n=>n.assetId).length,assetBytes:assets.reduce((sum,a)=>sum+a.bytes,0)};
await fs.writeFile(root+'/review.json',JSON.stringify({release,files:[{url:manifestUrl,sha256,bytes:bytes.length},...assets,...Object.values(assemblies).map(a=>({url:a.url,sha256:a.sha256,bytes:a.bytes})),catalog.search]},null,2)+'\n');
console.log(JSON.stringify({reference:release,sourcePages:facts.length,positions:searchItems.length,openingPanels:openingPanels.length}));

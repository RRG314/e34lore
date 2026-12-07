import {Vector3,Shape,Path,ExtrudeGeometry,Mesh} from 'three';
import definition from '../../data/digital-twin/e36-service-interfaces.json' with {type:'json'};
import {nativeCadLibrary} from '../geometry/native-cad-library.mjs';
import {visualMaterials as M,box,cylinder,ring,tube} from '../geometry/525i-visual-details.mjs';
import {addBolt,addNut,addWasher,fastenerFrame} from './e36-fasteners.mjs';
import {E36} from './e36-325i-body.mjs';
import {buildE36GetragServiceParts} from './e36-getrag-service-parts.mjs';
import {buildE36ManualGearbox} from './e36-manual-gearbox.mjs';
import {buildE36ClimateRoofParts} from './e36-climate-roof.mjs';

const cad=nativeCadLibrary({receipt:'work/e36/cad/service.json',definition:'data/digital-twin/e36-service-interfaces.json',generator:'tools/generations/build-e36-service-cad.py',document:'work/e36/cad/service.FCStd',softParts:['ThermostatSeal']});
const metres=p=>p.map(n=>n*.001);
const gearboxFitParts=new Set(['case',...['first-second','third-fourth','fifth-reverse'].flatMap(pair=>['fork-'+pair,'selector-rail-'+pair])].map(key=>'e36gearbox:'+key));
export const replacedE36ServiceParts=new Set([...gearboxFitParts,'m50:thermostat-housing','m50:oil-filter-housing','e36bay:pump-seal','e36bay:expansion-tank','e36driveshaft:shaft','e36driveshaft:center-support','e36driveshaft:flex-disc','e36axle:steering-rack',...['left','right'].flatMap(s=>['e36axle:front-'+s+':hub-cap','e36axle:front-'+s+':tie-rod','e36axle:rear-'+s+':hub-cap','e36axle:rear-'+s+':bearing'])]);

/** Separate service components share the same installed datums in full and incremental exports. */
export function buildE36ServiceParts(add){
 const emit=add;
 add=(id,name,parent,systems,draw,options={})=>emit(id,name,parent,systems,draw,{...options,centered:true});
 buildE36ManualGearbox((id,name,parent,systems,draw,options)=>{
  if(gearboxFitParts.has(id))add(id,name,parent,systems,g=>{draw(g);if(id==='e36gearbox:case')cad.part(g,'GetragSelectorGallery',M.alloy);},options);
 },'e36assembly:manual-gearbox',M);
 buildE36GetragServiceParts(add,cad);
 buildE36ClimateRoofParts(add);
 const part=(id,name,parent,systems,draw,page,number,options={})=>add(id,name,parent,systems,draw,{page,number,direction:[.25,.15,.2],...options});
 const cooling=['engine','engine-bay','cooling'],driveline=['driveshaft','underbody'],lubrication=['engine','engine-bay'];
 const t=definition.thermostat,page='water_pump_thermostat';
 part('e36bay:pump-seal','Water-pump O-ring · 68×5 mm','e36assembly:cooling',cooling,g=>ring(g,.039,.034,.005,[1.413,.464966,.0785],M.rubber,'x'),page,'11511711484',{internal:true});
 part('m50:thermostat-housing','Thermostat connection flange','m50:cooling',cooling,g=>cad.part(g,'ThermostatHousing',M.alloy),page,'11531722531');
 part('e36bay:thermostat-seal','Thermostat O-ring · 60×3.5 mm','m50:cooling',cooling,g=>cad.part(g,'ThermostatSeal',M.rubber),page,'11531265084',{internal:true});
 part('e36bay:thermostat-gasket','Thermostat housing profile gasket','m50:cooling',cooling,g=>cad.part(g,'ThermostatGasket',M.rubber),page,'11531740437',{internal:true});
 for(const [i,at]of t.bolts.entries())addBolt(add,'e36bay:thermostat-bolt-'+(i+1),'Thermostat housing M6×25 screw','m50:thermostat-housing',cooling,metres(at),'x',M,{diameter:.006,length:.025,af:.010,page,number:'11531740317'});
 addBolt(add,'e36bay:thermostat-lifting-bolt','Thermostat lifting-bracket M8×30 screw','m50:thermostat-housing',cooling,metres(t.liftingBolt),'x',M,{diameter:.008,length:.030,af:.013,page,number:'11531740316'});
 part('e36bay:expansion-tank','Coolant expansion tank and connections','e36assembly:cooling',cooling,g=>{
  box(g,[.137,.249,.104],[1.747,.547,.369],M.reservoir,.024);ring(g,.026,.019,.016,[1.747,.677,.369],M.reservoir,'y');
  tube(g,[[1.75,.555,.32],[1.82,.555,.26],[1.84,.570,0]],.014,M.rubber);
  tube(g,[[1.75,.655,.32],[1.62,.697,.24],[1.53,.686,.20]],.005,M.rubber);
 },'radiator_expansion_tank_frame');
 part('e36bay:pressure-cap','Cooling-system pressure cap','e36assembly:cooling',cooling,g=>{
  ring(g,.029,.018,.018,[1.747,.688,.369],M.plastic,'y',48);cylinder(g,.029,.006,[1.747,.700,.369],M.plastic,'y');
  for(let i=0;i<12;i++){const a=i*Math.PI/6;box(g,[.005,.015,.005],[1.747+Math.cos(a)*.029,.689,.369+Math.sin(a)*.029],M.plastic,.001);}
 },'radiator_expansion_tank_frame');
 for(const [id,points,r]of [
  ['upper-hose',[[1.468,.619,-.093],[1.50,.70,-.22],[1.65,.718,-.31],[1.80,.710,-.32]],.022],
  ['lower-hose',[[1.484,.559,.150],[1.53,.421,.32],[1.66,.348,.36],[1.80,.360,.32]],.024],
 ]){
  part('e36bay:'+id,'Radiator '+id.replace('-',' '),'e36assembly:cooling',cooling,g=>tube(g,points,r,M.rubber,48),'cooling_system_water_hoses');
  for(const [i,at]of [points[0],points.at(-1)].entries())part('e36bay:'+id+'-clamp-'+(i+1),'Radiator hose clamp '+id+' '+(i+1),'e36assembly:cooling',cooling,g=>{
   const delta=new Vector3(...(i?points.at(-2):points[1])).sub(new Vector3(...at)).normalize();const f=fastenerFrame(g,at,delta.toArray());
   ring(f,r+.001,r,.009,[0,0,0],M.machined,'y',32);box(f,[.008,.012,.006],[r,.002,0],M.machined,.001);
  },'cooling_system_water_hoses');
 }
 // The shared filter element already has the M50 installation angle; the cover uses that same axis.
 const filterAxis=[0,Math.cos(Math.PI/6),-Math.sin(Math.PI/6)],filterAt=[1.30,.509,-.079];
 const localFilter=(g,draw)=>{const f=fastenerFrame(g,filterAt,filterAxis);draw(f);};
 part('m50:oil-filter-housing','M50 oil-filter housing and mounting support','m50:lubrication',lubrication,g=>{
  localFilter(g,f=>{ring(f,.046,.041,.178,[0,0,0],M.alloy,'y',64);cylinder(f,.046,.008,[0,-.092,0],M.alloy,'y');
   for(let i=0;i<12;i++){const a=i*Math.PI/6;tube(f,[[Math.cos(a)*.044,-.081,Math.sin(a)*.044],[Math.cos(a)*.046,.075,Math.sin(a)*.046]],.002,M.alloy,5);}});
  box(g,[.080,.070,.044],[1.30,.425,-.015],M.alloy,.009);
 },'lubrication_system_oil_filter','11421738640');
 const filterTop=new Vector3(...filterAt).addScaledVector(new Vector3(...filterAxis),.097).toArray();
 part('e36engine:filter-cover','Original central-screw oil-filter cover','m50:lubrication',lubrication,g=>{
  const f=fastenerFrame(g,filterTop,filterAxis);ring(f,.048,.005,.008,[0,0,0],M.alloy,'y',64);ring(f,.044,.039,.008,[0,-.005,0],M.alloy,'y',48);
 },'lubrication_system_oil_filter','11421711075');
 addBolt(add,'e36engine:filter-bolt','M8 central filter-cover screw','e36engine:filter-cover',lubrication,filterTop,filterAxis,M,{diameter:.008,length:.205,af:.013,page:'lubrication_system_oil_filter',number:'11427839820'});
 part('e36engine:filter-seal','Oil-filter cover seal','m50:lubrication',lubrication,g=>{
  const f=fastenerFrame(g,filterTop,filterAxis);ring(f,.043,.040,.003,[0,-.005,0],M.rubber,'y');
 },'lubrication_system_oil_filter','11421741000',{internal:true});
 const sump=definition.sumpDrain;
 addBolt(add,'e36engine:oil-drain','Original M12 sump drain screw','e36engine:rear-sump',lubrication,metres(sump.head),'z',M,{sign:-1,diameter:.012,length:.016,af:.017,page:'oil_pan_oil_level_indicator',number:'11131273093',direction:[0,-.15,-.2]});
 addWasher(add,'e36engine:oil-drain-seal','Sump drain sealing ring · A12×17','e36engine:rear-sump',lubrication,[1.455,.168,-.123],'z',M,{outer:.017,inner:.012,thickness:.0015,page:'oil_pan_oil_level_indicator',number:'07119963150'});
 for(const [id,name,at,axis,diameter,number]of [
  ['radiator-drain','Radiator drain screw',[1.81,.335,.313],'x',.010,'17111719384'],
  ['block-drain','M14 engine-block coolant drain',[.92,.365,.157],'z',.014,null],
  ['radiator-bleed','Radiator plastic bleed screw',[1.81,.747,.312],'y',.008,null],
 ])addBolt(add,'e36bay:'+id,name,id==='block-drain'?'m50:block':'e36assembly:cooling',cooling,at,axis,M,{diameter,length:.012,af:id==='block-drain'?.019:.012,drive:id==='block-drain'?'hex':'socket',page:id==='block-drain'?'engine_block_mounting_parts':'radiator_expansion_tank_frame',number});
 const diff=definition.differentialPlugs;
 for(const [id,at]of [['fill',diff.fill],['drain',diff.drain]]){
  addBolt(add,'e36axle:differential-'+id,'Differential '+id+' plug with O-ring','e36axle:differential',['differential','underbody'],metres(at),'x',M,{sign:-1,diameter:.022,length:.015,af:.028,drive:'socket',page:'final_drive_cover_trigger_contact',number:'33117525064'});
  part('e36axle:differential-'+id+'-seal','Differential '+id+' plug O-ring','e36axle:differential',['differential','underbody'],g=>ring(g,.0135,.011,.002,metres(at),M.rubber,'x'),'final_drive_cover_trigger_contact',null,{internal:true});
 }
 const support=definition.centerSupport,center=metres(support.center),shaftPage='drive_shaft_center_bearing_universal_joint';
 part('e36driveshaft:shaft','Front propeller shaft and centre-bearing journal','e36assembly:driveshaft',driveline,g=>{
  cylinder(g,.027,.396,[-.31,.303,0],M.steel,'x');cylinder(g,.015,.078,[-.547,.303,0],M.machined,'x');
  ring(g,.048,.018,.016,[-.100,.303,0],M.steel,'x');
 },'drive_shaft_swivel_joint');
 part('e36driveshaft:rear-shaft','Rear propeller shaft and universal joint','e36assembly:driveshaft',driveline,g=>{
  tube(g,[[-.612,.303,0],[-1.11,.286,0]],.027,M.steel);cylinder(g,.021,.053,[-.598,.303,0],M.machined,'x');
  for(const z of [-.030,.030])box(g,[.054,.018,.015],[-1.137,.286,z],M.steel,.004);
  cylinder(g,.012,.083,[-1.145,.286,0],M.machined,'z');ring(g,.048,.018,.010,[-1.164,.286,0],M.steel,'x');
 },'drive_shaft_swivel_joint');
 part('e36driveshaft:clamping-ring','Propeller-shaft sliding-joint threaded ring','e36assembly:driveshaft',driveline,g=>ring(g,.026,.020,.018,[-.590,.303,0],M.steel,'x',6),shaftPage,'26117514037');
 for(const [key,x,number]of [['front',-.536,'26111226552'],['rear',-.561,'26111226553']])part('e36driveshaft:bearing-shield-'+key,'Centre-bearing '+key+' dust shield','e36assembly:driveshaft',driveline,g=>ring(g,.030,.015,.002,[x,.303,0],M.steel,'x'),shaftPage,number);
 part('e36driveshaft:bearing-circlip','Centre-bearing shaft retaining ring','e36assembly:driveshaft',driveline,g=>ring(g,.017,.014,.0015,[-.535,.303,0],M.steel,'x'),shaftPage,'26123648156');
 part('e36driveshaft:center-support','Propeller-shaft centre mount and rubber cushion','e36assembly:driveshaft',driveline,g=>{
  ring(g,.043,.0275,.036,center,M.rubber,'x');
  tube(g,[[-.548,.335,-.125],[-.548,.262,-.067],[-.548,.246,0],[-.548,.262,.067],[-.548,.335,.125]],.008,M.steel);
  for(const s of [-1,1])box(g,[.048,.012,.065],[-.548,.335,s*.125],M.steel,.005);
 },shaftPage,null,{direction:[0,-.24,.18]});
 part('e36driveshaft:center-bearing-outer','Centre-mount bearing outer race · 55 mm OD','e36assembly:driveshaft',driveline,g=>cad.part(g,'CenterBearingOuter',M.machined),shaftPage,'26121225071',{internal:true});
 part('e36driveshaft:center-bearing-inner','Centre-mount bearing inner race · 30 mm bore','e36assembly:driveshaft',driveline,g=>cad.part(g,'CenterBearingInner',M.machined),shaftPage,'26121225071',{internal:true});
 for(const [side,s]of [['left',-1],['right',1]])addNut(add,'e36driveshaft:mount-nut-'+side,'Centre-mount M8 body nut','e36assembly:driveshaft',driveline,[-.548,.326,s*.125],'y',M,{sign:-1,diameter:.008,af:.013,page:shaftPage,number:'07129904874'});
 const disc=definition.flexDisc,c=metres(disc.center);
 part('e36driveshaft:flex-disc','Flexible coupling · 110 mm / 78 mm bolt circle','e36assembly:driveshaft',driveline,g=>{
  ring(g,.055,.018,.031,c,M.rubber,'x');
  for(let i=0;i<6;i++){const a=i*Math.PI/3;ring(g,.009,.006,.031,[c[0],c[1]+Math.cos(a)*.039,c[2]+Math.sin(a)*.039],M.machined,'x',24);}
 },shaftPage,null);
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3,s=i%2?1:-1,y=c[1]+Math.cos(a)*.039,z=Math.sin(a)*.039;
  addBolt(add,'e36driveshaft:flex-bolt-'+(i+1),'Flexible-coupling M12×1.5×58 bolt '+(i+1),'e36assembly:driveshaft',driveline,[c[0]+s*.029,y,z],'x',M,{sign:s,diameter:.012,length:.058,af:.018,page:shaftPage,number:'26117523709'});
  addNut(add,'e36driveshaft:flex-nut-'+(i+1),'Flexible-coupling M12 locking nut '+(i+1),'e36assembly:driveshaft',driveline,[c[0]-s*.031,y,z],'x',M,{sign:-s,diameter:.012,af:.018,page:shaftPage,number:'07129900047'});
 }
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,y=.286+Math.cos(a)*.039,z=Math.sin(a)*.039;
  addBolt(add,'e36driveshaft:rear-bolt-'+(i+1),'Rear universal-joint M10×25 bolt '+(i+1),'e36assembly:driveshaft',driveline,[-1.179,y,z],'x',M,{sign:-1,diameter:.010,length:.025,af:.016,page:shaftPage,number:'26111206718'});
  addNut(add,'e36driveshaft:rear-nut-'+(i+1),'Rear universal-joint M10 ribbed nut '+(i+1),'e36assembly:driveshaft',driveline,[-1.146,y,z],'x',M,{diameter:.010,af:.016,page:shaftPage,number:'26111227843'});
 }
 part('e36driveshaft:heat-shield','Formed propeller-shaft tunnel heat shield','e36assembly:driveshaft',['underbody','driveshaft'],g=>{
  const points=[[-.14,.253],[-.09,.234],[0,.223],[.09,.234],[.14,.253],[.14,.255],[.09,.236],[0,.225],[-.09,.236],[-.14,.255]];
  const shape=new Shape();for(const [i,[z,y]]of points.entries())i?shape.lineTo(-z,y):shape.moveTo(-z,y);shape.closePath();
  const mesh=new Mesh(new ExtrudeGeometry(shape,{depth:1.16,bevelEnabled:false}),M.alloy);mesh.rotation.y=Math.PI/2;mesh.position.x=-.98;g.add(mesh);
 },'heat_insulation_and_air_duct');
 for(const [side,s]of [['left',-1],['right',1]]){
  part('e36axle:differential-mount-'+side,'Differential rear '+side+' mounting ear','e36axle:differential',['differential','rear-suspension'],g=>{
   tube(g,[[-1.51,.365,s*.105],[-1.49,.380,s*.22],[-1.48,.390,s*.28]],.013,M.alloy);ring(g,.025,.0065,.018,[-1.48,.390,s*.28],M.alloy,'y');
  },'final_drive_cover_trigger_contact');
  addBolt(add,'e36axle:differential-rear-bolt-'+side,'Differential rear '+side+' M12×1.5×40 mounting bolt','e36assembly:rear-axle',['differential','rear-suspension'],[-1.48,.407,s*.28],'y',M,{diameter:.012,length:.040,af:.018,page:'final_drive_cover_trigger_contact',number:'33171136186'});
 }
 addBolt(add,'e36axle:differential-front-bolt','Differential front M12×1.5×80 mounting bolt','e36assembly:rear-axle',['differential','rear-suspension'],[-1.13,.36,-.045],'z',M,{sign:-1,diameter:.012,length:.080,af:.018,page:'final_drive_cover_trigger_contact',number:'33176760337'});
 part('e36axle:steering-rack','Power-assisted rack and pinion housing','e36assembly:front-axle',['steering'],g=>{
  cylinder(g,.029,.61,[1.41,.258,0],M.alloy,'z',36);cylinder(g,.033,.15,[1.40,.321,-.235],M.alloy,'y',28);
 },'power_steering');
 // Wheel bearing retainers are separate from the hub and the outer CV joint.
 for(const [side,s]of [['left',-1],['right',1]])for(const [axle,x,track]of [['front',E36.frontAxle,1.408],['rear',E36.rearAxle,1.421]]){
  const prefix='e36axle:'+axle+'-'+side,z=s*track/2,front=axle==='front',p=front?'wheel_bearings':'side_shaft_wheel_bearings';
  addNut(add,prefix+':hub-nut',front?'Front wheel-bearing collar nut':'M24×1.5 output-shaft collar nut',prefix+':hub',[axle+'-suspension','suspension'],[x,E36.axleHeight,z+s*.045],'z',M,{sign:s,diameter:front?.027:.024,af:front?.046:.030,height:.016,page:p,number:front?'31211128336':'33411132565',internal:true});
  if(!front)part(prefix+':bearing-circlip','Rear wheel-bearing retaining circlip',prefix+':knuckle',['rear-suspension','suspension'],g=>{
   ring(g,.0395,.036,.0025,[x,E36.axleHeight,z-s*.03175],M.steel,'z');
  },p,'33411138648',{internal:true,direction:[0,.18,-s*.2]});
  if(front){
   part(prefix+':hub-cap','Front wheel-bearing dust cap',prefix+':hub',['front-suspension','suspension'],g=>{
    ring(g,.035,.0335,.016,[x,E36.axleHeight,z+s*.070],M.alloy,'z');cylinder(g,.035,.002,[x,E36.axleHeight,z+s*.079],M.alloy,'z');
   },p,'31206777789');
   const steeringPage='steering_linkage_tie_rods';
   part(prefix+':tie-rod',side+' steering tie rod and inner axial joint','e36assembly:front-axle',['steering'],g=>{
    tube(g,[[1.41,.258,s*.421],[1.35,.279,s*.642]],.010,M.machined);cylinder(g,.017,.033,[1.41,.258,s*.420],M.steel,'z');
   },steeringPage,side==='left'?'32111139315':'32111139316');
   part(prefix+':rack-boot',side+' steering-rack bellows','e36assembly:front-axle',['steering'],g=>{
    ring(g,.034,.020,.140,[1.41,.258,s*.36],M.rubber,'z');for(let i=0;i<12;i++)ring(g,.037,.032,.006,[1.41,.258,s*(.292+i*.011)],M.rubber,'z',24);
   },steeringPage,'32211139786');
   part(prefix+':rack-lockplate',side+' axial-joint locking plate','e36assembly:front-axle',['steering'],g=>ring(g,.024,.008,.0015,[1.41,.258,s*.421],M.steel,'z'),steeringPage,null);
   addNut(add,prefix+':tie-rod-nut',side+' tie-rod end M10×1 locking nut',prefix+':tie-rod-end',['steering'],[1.35,.326,s*.642],'y',M,{diameter:.010,af:.016,page:steeringPage,number:'32216756327'});
   addNut(add,prefix+':tie-rod-locknut',side+' tie-rod M14×1.5 clamping nut','e36assembly:front-axle',['steering'],[1.38,.269,s*.532],'z',M,{sign:s,diameter:.014,af:.022,page:steeringPage,number:'32111136494'});
  }else{
   part(prefix+':bearing',side+' rear angular-contact wheel bearing · 42×75×37 mm','e36assembly:rear-axle',['rear-suspension','suspension'],g=>{
    for(const offset of [-.00975,.00975])ring(g,.0375,.021,.0175,[x,E36.axleHeight,z-s*.012+offset],M.machined,'z',64);
   },p,'33411130617',{internal:true,direction:[0,.08,s*1.05]});
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    addBolt(add,prefix+':cv-bolt-'+(i+1),side+' output-shaft M10×43 ribbed Torx screw '+(i+1),'e36assembly:rear-axle',['differential','rear-suspension'],[-1.33+Math.cos(a)*.043,.286+Math.sin(a)*.043,s*.228],'z',M,{sign:s,diameter:.010,length:.043,drive:'torx',page:'output_shaft',number:'33207572716'});
   }
   for(let i=0;i<3;i++)part(prefix+':cv-reinforcement-'+(i+1),side+' paired output-shaft bolt reinforcement '+(i+1),'e36assembly:rear-axle',['differential','rear-suspension'],g=>{
    const points=[i*2,i*2+1].map(j=>[-1.33+Math.cos(j*Math.PI/3)*.043,.286+Math.sin(j*Math.PI/3)*.043,s*.224]);
    const delta=new Vector3(...points[1]).sub(new Vector3(...points[0])),half=delta.length()/2,shape=new Shape();
    shape.absarc(half,0,.009,-Math.PI/2,Math.PI/2,false);shape.absarc(-half,0,.009,Math.PI/2,Math.PI*1.5,false);shape.closePath();
    for(const x of [-half,half]){const hole=new Path();hole.absarc(x,0,.0052,0,Math.PI*2,true);shape.holes.push(hole);}
    const mesh=new Mesh(new ExtrudeGeometry(shape,{depth:.002,bevelEnabled:false,curveSegments:12}),M.steel);
    mesh.rotation.z=Math.atan2(delta.y,delta.x);mesh.position.set((points[0][0]+points[1][0])/2,(points[0][1]+points[1][1])/2,s*.224-.001);g.add(mesh);
   },'output_shaft','33207572717');
   const brakePage='parking_brake_brake_shoes',systems=['braking','rear-suspension'];
   const shoe=(g,start)=>{
    const shape=new Shape();shape.absarc(0,0,.077,start,start+Math.PI*.78,false);shape.absarc(0,0,.065,start+Math.PI*.78,start,true);shape.closePath();
    const mesh=new Mesh(new ExtrudeGeometry(shape,{depth:.025,bevelEnabled:true,bevelSize:.0007,bevelThickness:.0007,bevelSegments:1,curveSegments:24}),M.steel);mesh.position.set(x,E36.axleHeight,z-s*.010-.0125);g.add(mesh);
   };
   for(const [key,start,dx]of [['front',-Math.PI*.39,.071],['rear',Math.PI*.61,-.071]]){
    part(prefix+':parking-shoe-'+key,side+' parking-brake '+key+' shoe','e36assembly:rear-axle',systems,g=>shoe(g,start),brakePage,null,{internal:true});
    addBolt(add,prefix+':parking-hold-pin-'+key,side+' parking-shoe '+key+' quarter-turn hold-down pin','e36assembly:rear-axle',systems,[x+dx,E36.axleHeight,z-s*.028],'z',M,{sign:-s,diameter:.004,length:.025,af:.007,page:brakePage});
    part(prefix+':parking-hold-spring-'+key,side+' parking-shoe '+key+' hold-down spring','e36assembly:rear-axle',systems,g=>{
     ring(g,.008,.0025,.003,[x+dx,E36.axleHeight,z-s*.004],M.steel,'z');
    },brakePage,'34419064274',{internal:true});
   }
   for(const [key,dy]of [['upper',.059],['lower',-.059]])part(prefix+':parking-return-'+key,side+' '+key+' parking-shoe return spring','e36assembly:rear-axle',systems,g=>{
    const points=[];for(let i=0;i<=120;i++){const f=i/120,a=f*10*Math.PI*2;points.push([x-.031+f*.062,E36.axleHeight+dy+Math.cos(a)*.003,z-s*.005+Math.sin(a)*.003]);}tube(g,points,.0008,M.steel,120);
   },brakePage,'34419064274',{internal:true});
   part(prefix+':parking-adjuster',side+' parking-shoe star-wheel adjuster','e36assembly:rear-axle',systems,g=>{
    cylinder(g,.004,.050,[x,E36.axleHeight+.070,z-s*.010],M.machined,'x',24);cylinder(g,.008,.007,[x,E36.axleHeight+.070,z-s*.010],M.steel,'x',16);
   },brakePage,'34416851438',{internal:true});
   part(prefix+':parking-expander',side+' parking-shoe cable expander','e36assembly:rear-axle',systems,g=>{
    box(g,[.049,.014,.011],[x,E36.axleHeight-.068,z-s*.010],M.steel,.003);
   },brakePage,'34416868624',{internal:true});
  }
 }
}

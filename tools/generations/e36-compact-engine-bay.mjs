import {MeshPhysicalMaterial,MeshStandardMaterial,DoubleSide} from 'three';
import definition from '../../data/digital-twin/e36-compact-engine-bay.json' with {type:'json'};
import {box,cylinder,ring,tube,visualMaterials as M} from '../geometry/525i-visual-details.mjs';
import {patch} from '../geometry/vehicle-surfaces.mjs';
import {boltGeometry,fastenerFrame} from './e36-fasteners.mjs';
import {staticPartSurface} from '../geometry/static-part-surface.mjs';
import {m42InstalledPoint} from './e36-m42-engine.mjs';

const paint=new MeshPhysicalMaterial({name:'E36_Body_Paint',color:0xb91d2c,metalness:.1,roughness:.23,clearcoat:1,clearcoatRoughness:.08,side:DoubleSide});
const insulation=new MeshStandardMaterial({name:'Engine bulkhead insulation',color:0x323938,roughness:.98,side:DoubleSide});
export function buildCompactEngineBay(add,scope){
 const root=scope('engine-bay-fittings','Engine compartment structure and fittings',['body','engine-bay']);
 const hood=staticPartSurface('work/e36-compact/body/exterior.glb','e36body_hood');
 const fenders=[staticPartSurface('work/e36-compact/body/exterior.glb','e36body_front-fender-left'),staticPartSurface('work/e36-compact/body/exterior.glb','e36body_front-fender-right')];
 const top=(x,z,clearance=.028)=>{
  const direction=[0,-1,0],sample=(zz)=>hood([x,2,zz],direction)||fenders[zz<0?0:1]([x,2,zz],direction);
  let hit=sample(z);
  if(!hit){const a=sample(z-.008),b=sample(z+.008);if(a&&b)hit=[x,(a[1]+b[1])/2,z];}
  // Vent openings have no skin directly above them. Bridge them below the adjacent skin.
  if(!hit)for(const distance of [.02,.04,.06,.08]){
   const adjacent=[[-distance,0],[distance,0],[0,-distance],[0,distance]].map(([dx,dz])=>hood([x+dx,2,z+dz],direction)).filter(Boolean);
   if(adjacent.length>=2){hit=[x,Math.min(...adjacent.map(p=>p[1])),z];break;}
  }
  if(!hit)throw Error('Bay ledge leaves the bonnet and fender footprint: '+x+','+z);
  return hit[1]-clearance;
 };
 const part=(key,name,draw,page,options={})=>add('e36bay:'+key,name,options.parent||root,['engine-bay',...(options.systems||[])],draw,{page,direction:[.1,.5,0],...options});
 const fastener=(key,name,at,parent,page='front_body_parts')=>part(key,name,g=>boltGeometry(fastenerFrame(g,at,[0,1,0]),M,{diameter:.006,length:.018,af:.010}),page,{parent});
 for(const [side,s]of [['left',-1],['right',1]]){
  const w=definition.wheelhouses,r=definition.upperRails;
  const railZ=(u,v)=>{const t=Math.max(0,(u-.70)/.30);return s*(r.innerZ+v*(r.outerZ-r.innerZ)-.085*t*t*(3-2*t));};
  part('wheelhouse-'+side,side+' stamped inner wheelhouse',g=>{
   for(const layer of [0,.002])patch(g,paint,(u,v)=>{const a=.08+u*(Math.PI-.16);return[w.axleX+Math.cos(a)*(w.archRadius+layer),w.axleY+Math.sin(a)*(w.archRadius+layer),s*(w.innerZ+v*(w.outerZ-w.innerZ))];},48,12);
   tube(g,Array.from({length:33},(_,i)=>{const a=.08+i/32*(Math.PI-.16);return[w.axleX+Math.cos(a)*w.archRadius,w.axleY+Math.sin(a)*w.archRadius,s*w.innerZ];}),.004,paint,64);
  },'wheelhouse_front',{paint:true,systems:['body','front-suspension'],direction:[0,.25,s*.8]});
  part('upper-apron-'+side,side+' upper inner-fender ledge and spot-weld flange',g=>{
   patch(g,paint,(u,v)=>{const x=r.rearX+u*(r.frontX-r.rearX),z=railZ(u,v);return[x,top(x,z,r.hoodClearance)-.018*Math.sin(v*Math.PI),z];},48,8);
   patch(g,paint,(u,v)=>{const x=r.rearX+u*(r.frontX-r.rearX),z=railZ(u,0);return[x,top(x,z,r.hoodClearance)-v*.095,z-s*v*.018];},48,8);
   for(let i=0;i<13;i++){const x=.85+i*.075,z=railZ((x-r.rearX)/(r.frontX-r.rearX),.72);cylinder(g,.003,.0015,[x,top(x,z)+.001,z],M.steel,'y',16);}
  },'wheelhouse_front',{paint:true,systems:['body'],direction:[0,.4,s*.7]});
  part('front-side-member-'+side,side+' front longitudinal support and mounting flange',g=>{
   box(g,[1.06,.075,.07],[1.31,.436,s*.485],paint,.012);
   for(const x of [.90,1.72])box(g,[.08,.008,.10],[x,.477,s*.485],paint,.006);
  },'front_body_parts',{paint:true,systems:['body','underbody'],direction:[.2,-.3,s*.55]});
  part('battery-tray-support-'+side,side+' battery and equipment shelf support',g=>box(g,[.038,.155,.022],[.86,.546,s*.60],paint,.004),'front_body_bracket',{paint:true,systems:['body']});
  part('brake-pipe-front-'+side,side+' ABS front brake pipe and wheelhouse clips',g=>{
   const points=s<0?[[1.03,.55,-.47],[1.08,.56,-.57],[1.20,.66,-.64],[1.41,.66,-.63],[1.48,.53,-.57]]:[[1.03,.54,-.43],[.82,.50,-.39],[.80,.50,.40],[1.14,.60,.64],[1.42,.64,.63],[1.48,.53,.57]];
   tube(g,points,.0024,M.steel,64);
   for(const p of points.slice(1,-1))ring(g,.0046,.0024,.007,p,M.plastic,'x',20);
  },'brake_pipe_front_abs',{systems:['braking'],direction:[0,.35,s*.4]});
  part('washer-hose-'+side,side+' washer hose and cowl retainer',g=>tube(g,[[1.57,.68,.61],[1.62,.72,.65],[.87,.78,.65],[.82,.86,s*.31]],.0024,M.rubber,50),'single_parts_for_windshield_cleaning',{systems:['body']});
 }
 part('bulkhead-insulation','Moulded firewall sound insulation',g=>{
  patch(g,insulation,(u,v)=>[.787-.041*u,.48+u*.31,(v*2-1)*.38],12,28);
  for(const z of [-.32,0,.32])cylinder(g,.012,.004,[.768,.65,z],M.plastic,'x',24);
 },'sound_insulating',{systems:['body'],direction:[.4,.3,0]});
 part('cowl-plenum','Cowl air-intake plenum and drain channel',g=>{
  box(g,[.086,.055,1.21],[.785,.841,0],M.plastic,.009);
  for(let i=0;i<40;i++)box(g,[.072,.005,.007],[.795,.872,-.54+i*.028],M.edge,.001);
 },'air_channel',{systems:['body','hvac'],direction:[0,.65,0]});
 part('bulkhead-seal','Engine-compartment rear bonnet seal',g=>tube(g,Array.from({length:25},(_,i)=>{const z=-.60+i*.05,x=.87-.05*(z/.6)**2;return[x,top(x,z,.015),z];}),.007,M.rubber,64),'hood',{systems:['body'],direction:[0,.7,0]});
 part('radiator-top-cover','Upper radiator air guide and latch crossmember',g=>{
  patch(g,M.plastic,(u,v)=>{const z=(v*2-1)*.59,x=1.80+u*.035;return[x,top(x,z,.024),z];},6,48);
  for(const z of [-.48,0,.48])box(g,[.028,.03,.05],[1.82,top(1.82,z,.046),z],M.steel,.004);
 },'air_ducts',{systems:['body','cooling'],direction:[.2,.65,0]});
 for(const [i,z]of[-.50,-.29,.29,.50].entries())fastener('radiator-cover-screw-'+i,'Upper radiator cover screw '+(i+1),[1.82,top(1.82,z,.02),z],'e36bay:radiator-top-cover','air_ducts');
 part('intake-snorkel','Air-cleaner cold-air inlet and rectangular front mouth',g=>{
  tube(g,[[1.51,.68,-.48],[1.64,.67,-.49],[1.76,.67,-.46]],.036,M.plastic,40);
  box(g,[.07,.056,.11],[1.79,.653,-.46],M.plastic,.012);
 },'intake_silencer_filter_cartridge',{systems:['engine'],direction:[.3,.4,-.5]});
 const tray=definition.batteryTray;
 part('battery-tray','Battery tray, raised edges and drain',g=>{
  box(g,tray.size,tray.center,paint,.005);
  for(const z of [.452,.644])box(g,[.275,.025,.008],[.965,.636,z],paint,.003);
  tube(g,[[.84,.625,.63],[.82,.58,.66],[.81,.43,.66]],.004,M.rubber);
 },'battery',{paint:true,systems:['body','electrical'],direction:[0,.4,.5]});
 for(const [i,x]of[.85,1.08].entries())fastener('battery-tray-screw-'+i,'Battery tray retaining screw '+(i+1),[x,.639,.46],'e36bay:battery-tray','battery');
 const booster=definition.brakeBooster,master=definition.masterCylinder,reservoir=definition.brakeReservoir,abs=definition.absUnit;
 part('brake-servo','Vacuum brake booster and bulkhead studs',g=>{
  cylinder(g,booster.radius,booster.depth,booster.center,M.dark,'x',64);
  for(const y of [.634,.750])for(const z of [-.558,-.444])cylinder(g,.004,.022,[.748,y,z],M.machined,'x',20);
  ring(g,.094,.091,.012,[.740,.692,-.501],M.dark,'x',64);
 },'power_brake_unit_depression',{systems:['braking'],direction:[.5,.3,-.1]});
 part('brake-master-cylinder','Brake master cylinder and brake-pipe unions',g=>{
  cylinder(g,master.radius,master.length,master.center,M.alloy,'x',40);
  for(const x of [.815,.89])cylinder(g,.009,.018,[x,.70,-.53],M.machined,'z',6);
 },'brake_master_cylinder_expansion_tank',{parent:'e36bay:brake-servo',number:'34311163711',systems:['braking'],direction:[.65,.15,0]});
 part('brake-fluid-reservoir','Brake-fluid expansion reservoir',g=>{
  box(g,reservoir.size,reservoir.center,M.reservoir,.012);
  for(const x of [.80,.875])cylinder(g,.009,.022,[x,.711,-.501],M.rubber,'y',24);
 },'brake_master_cylinder_expansion_tank',{parent:'e36bay:brake-master-cylinder',systems:['braking'],direction:[0,.7,0]});
 part('brake-fluid-cap','Brake reservoir level-switch cap and connector',g=>{cylinder(g,.026,.016,[.817,.806,-.501],M.plastic,'y',40);box(g,[.024,.014,.014],[.817,.815,-.48],M.plastic,.003);},'brake_master_cylinder_expansion_tank',{parent:'e36bay:brake-fluid-reservoir',systems:['braking','electrical'],direction:[0,.85,0]});
 part('abs-hydraulic-unit','ABS hydraulic block, pump and mounting cradle',g=>{
  box(g,abs.size,abs.center,M.alloy,.006);cylinder(g,.031,.075,[1.005,.53,-.374],M.dark,'z',40);
  box(g,[.11,.008,.16],[1.005,.47,-.425],M.dark,.004);
  for(const x of [.98,1.03])for(const z of [-.47,-.43])cylinder(g,.006,.013,[x,.583,z],M.machined,'y',6);
 },'abs_hydro_unit_control_unit_support',{systems:['braking','electrical'],direction:[.3,.4,-.3]});
 for(let i=0;i<2;i++)part('master-brake-pipe-'+i,'Master cylinder to ABS hydraulic pipe '+(i+1),g=>tube(g,[[.815+i*.07,.70,-.54],[.90+i*.04,.66,-.56],[.94+i*.06,.60,-.52],[.98+i*.05,.59,-.47]],.0024,M.steel,48),'brake_pipe_front_abs',{systems:['braking']});
 part('booster-vacuum-line','Brake-booster vacuum hose and non-return valve',g=>{
  tube(g,[[.745,.70,-.417],[.80,.73,-.38],[.87,.74,-.28],m42InstalledPoint([-.18,.35,-.29])],.0065,M.rubber,48);cylinder(g,.012,.024,[.745,.70,-.414],M.plastic,'z',28);
 },'power_brake_unit_depression',{systems:['braking','engine']});
 for(const [name,z]of[['feed',-.20],['return',-.18]])part('fuel-line-'+name,'Fuel '+name+' line and manifold connection',g=>tube(g,[[.77,.44,z],[.85,.50,z],[.90,.56,z],m42InstalledPoint([-.19,.345,-.155])],.0045,M.rubber,40),'fuel_pipe',{systems:['fuel','engine']});
 part('throttle-cable','Throttle cable, sheath and bulkhead grommet',g=>{tube(g,[[.787,.70,-.12],[.83,.78,-.18],[1.06,.79,-.24],m42InstalledPoint([.22,.39,-.255])],.0035,M.rubber,56);ring(g,.010,.004,.005,[.787,.70,-.12],M.rubber,'x',24);},'accelerator_pedal_bowden_cable',{systems:['engine']});
 part('dipstick-tube','Engine oil dipstick guide and handle',g=>{
  const p=m42InstalledPoint([-.12,.15,-.155]);tube(g,[p,[.91,.57,-.25],[.90,.74,-.30]],.004,M.steel,40);ring(g,.016,.010,.007,[.90,.758,-.30],new MeshStandardMaterial({name:'Oil dipstick handle',color:0x9e342a,roughness:.6}),'x',32);
 },'oil_pan_oil_level_indicator',{systems:['engine']});
 part('dme-harness-tray','Bulkhead engine-harness trough and clip-on cover',g=>{
  box(g,[.035,.037,.90],[.80,.796,0],M.plastic,.006);
  for(const z of [-.39,-.18,.18,.39])box(g,[.046,.012,.013],[.80,.82,z],M.edge,.002);
 },'cable_covering_control_unit_support',{systems:['electrical'],direction:[0,.6,0]});
 part('engine-loom','M42 engine loom, DME connection and injector branch',g=>{
  tube(g,[[.80,.79,.48],[.82,.79,.31],[.84,.77,.03],[.86,.70,-.13],m42InstalledPoint([-.15,.34,-.155]),m42InstalledPoint([.14,.34,-.155])],.011,M.rubber,64);
  for(let i=0;i<4;i++){const x=.1365-i*.091,p=m42InstalledPoint([x,.34,-.155]);tube(g,[p,m42InstalledPoint([x,.31,-.155])],.0035,M.rubber,16);box(g,[.020,.014,.016],p,M.plastic,.003);}
 },'engine_wiring_harness',{systems:['electrical','engine'],direction:[0,.6,-.2]});
 for(const [side,s]of [['left',-1],['right',1]])part('engine-earth-'+side,side+' engine earth braid and eyelets',g=>{
  tube(g,[[1.05,.43,s*.23],[1.10,.43,s*.37],[1.12,.47,s*.48]],.004,M.steel,32);for(const at of [[1.05,.43,s*.23],[1.12,.47,s*.48]])ring(g,.008,.0035,.0015,at,M.machined,'y',24);
 },'battery_cable',{systems:['electrical'],direction:[0,.3,s*.5]});
 const coil=definition.ignitionCoil;
 add('m42:coil-pack','M42 four-outlet ignition coil pack','e36assembly:m42-engine',['engine','engine-bay','electrical'],g=>{
  box(g,coil.size,coil.center,M.plastic,.006);
  for(let i=0;i<17;i++)box(g,[.004,.007,.075],[1.054+i*.012,.716,.326],M.edge,.001);
  for(const outlet of coil.outlets){cylinder(g,.010,.024,outlet,M.plastic,'z',24);ring(g,.0105,.006,.004,[outlet[0],outlet[1],outlet[2]-.013],M.rubber,'z',24);}
  box(g,[.021,.025,.032],[1.029,.676,.326],M.plastic,.003);
 },{page:'ignition_coil',number:'12131247281',direction:[0,.65,.5]});
 part('coil-mount','Ignition-coil wing bracket and rubber supports',g=>{
  box(g,[.25,.006,.10],[1.15,.646,.337],M.steel,.003);
  for(const x of [1.05,1.25]){box(g,[.016,.048,.040],[x,.627,.356],M.steel,.003);cylinder(g,.009,.007,[x,.653,.337],M.rubber,'y',24);}
 },'ignition_coil',{parent:'m42:coil-pack',systems:['electrical'],direction:[0,.45,.5]});
 for(const [i,x]of[1.05,1.25].entries())part('coil-nut-'+i,'Ignition-coil M5 mounting nut '+(i+1),g=>{
  cylinder(g,.0025,.016,[x,.653,.337],M.steel,'y',20);cylinder(g,.0046,.004,[x,.663,.337],M.machined,'y',6);
 },'ignition_coil',{parent:'e36bay:coil-mount',systems:['electrical'],number:'07119915502',direction:[0,.65,0]});
 part('coil-primary-lead','Ignition-coil primary loom and clipped connector',g=>{
  tube(g,[[.82,.79,.31],[.84,.76,.34],[.99,.68,.34],[1.03,.67,.326]],.005,M.rubber,40);
  box(g,[.021,.022,.029],[1.025,.676,.326],M.plastic,.003);
 },'engine_wiring_harness',{systems:['electrical'],direction:[0,.5,.5]});
 const ps=definition.steeringReservoir;
 part('steering-reservoir','Power-steering fluid reservoir and support band',g=>{
  cylinder(g,ps.radius,ps.height,ps.center,M.plastic,'y',48);
  ring(g,ps.radius+.003,ps.radius,.018,[.99,.64,-.585],M.steel,'y',40);
  box(g,[.036,.012,.046],[.99,.631,-.627],M.steel,.003);
  for(const x of [.979,1.001])cylinder(g,.007,.024,[x,.593,-.585],M.plastic,'y',24);
 },'hydro_steering_oil_pipes',{systems:['steering'],direction:[0,.55,-.5]});
 part('steering-reservoir-cap','Power-steering reservoir ribbed screw cap',g=>{
  cylinder(g,.040,.018,[.99,.723,-.585],M.plastic,'y',48);
  for(let i=0;i<20;i++){const a=i*Math.PI/10;box(g,[.006,.017,.006],[.99+Math.cos(a)*.038,.723,-.585+Math.sin(a)*.038],M.edge,.001);}
 },'hydro_steering_oil_pipes',{parent:'e36bay:steering-reservoir',systems:['steering'],direction:[0,.75,0]});
 const steeringPump=m42InstalledPoint([.22,-.05,-.18]),rack=ps.rackConnection;
 const steeringLines=[
  ['supply','Power-steering reservoir-to-pump supply hose',[[.979,.59,-.585],[1.03,.54,-.50],[1.16,.45,-.30],steeringPump],.008],
  ['pressure','Power-steering pump-to-rack pressure hose',[steeringPump,[1.32,.40,-.24],[1.48,.31,-.24],rack],.006],
  ['return','Power-steering rack return hose',[rack,[1.43,.35,-.38],[1.19,.40,-.56],[1.001,.59,-.585]],.007],
 ];
 for(const [key,name,points,radius]of steeringLines){
  part('steering-hose-'+key,name,g=>tube(g,points,radius,M.rubber,48),'hydro_steering_oil_pipes',{systems:['steering'],direction:[.2,.25,-.45]});
  for(const [i,p]of[points[0],points.at(-1)].entries())part('steering-union-'+key+'-'+i,name+' end fitting '+(i+1),g=>{
   ring(g,radius+.002,radius,.008,p,M.machined,'y',24);
  },'hydro_steering_oil_pipes',{parent:'e36bay:steering-hose-'+key,systems:['steering'],direction:[.2,.4,-.4]});
 }
 part('ac-condenser','Air-conditioning condenser, headers and mounting ears',g=>{
  for(const z of [-.302,.302])cylinder(g,.012,.346,[1.867,.514,z],M.alloy,'y',32);
  for(let i=0;i<53;i++)box(g,[.018,.0022,.59],[1.867,.345+i*.0065,0],M.dark,.0005);
  for(const z of [-.327,.327])for(const y of [.37,.66])box(g,[.016,.022,.045],[1.867,y,z],M.steel,.003);
 },'air_conditioning_condenser_and_mounting_parts',{systems:['hvac','cooling'],direction:[.65,.25,0]});
 const dryer=definition.receiverDryer;
 part('ac-dryer','A/C receiver-dryer and mounting strap',g=>{
  cylinder(g,dryer.radius,dryer.height,dryer.center,M.alloy,'y',40);
  ring(g,dryer.radius+.002,dryer.radius,.018,[1.695,.465,.575],M.steel,'y',36);
  cylinder(g,.016,.010,[1.695,.571,.575],M.machined,'y',28);
  cylinder(g,.009,.023,[1.695,.587,.575],M.plastic,'y',24);
 },'drying_container',{systems:['hvac'],direction:[.2,.5,.6]});
 const compressor=m42InstalledPoint([.15,-.05,.18]);
 const refrigerantLines=[
  ['discharge','A/C compressor-to-condenser pressure line',[compressor,[1.37,.30,.36],[1.76,.33,.39],[1.87,.37,.302]],.006],
  ['dryer','A/C condenser-to-receiver line',[[1.87,.65,.302],[1.85,.65,.49],[1.72,.58,.575],[1.695,.571,.575]],.0045],
  ['liquid','A/C receiver-to-expansion-valve line',[[1.695,.571,.575],[1.65,.54,.64],[1.10,.53,.65],[.82,.55,.58],[.78,.56,.35]],.0045],
  ['suction','A/C evaporator-to-compressor suction line',[[.78,.585,.35],[.86,.585,.48],[1.12,.43,.45],[1.31,.28,.35],compressor.map((v,i)=>i===0?v-.025:v)],.009],
 ];
 for(const [key,name,points,radius]of refrigerantLines)part('ac-line-'+key,name,g=>{
  tube(g,points,radius,M.alloy,48);
  if(key==='discharge'||key==='suction')tube(g,points.slice(0,3),radius+.002,M.rubber,32);
  for(const at of[points[0],points.at(-1)])cylinder(g,radius+.003,.012,at,M.machined,'y',6);
 },'coolant_lines',{systems:['hvac'],direction:[.15,.3,.65]});
 part('ac-line-clip','A/C wing pipe retainer and rubber liner',g=>{
  box(g,[.026,.016,.024],[1.10,.53,.65],M.plastic,.003);
  ring(g,.006,.0045,.020,[1.10,.53,.65],M.rubber,'x',24);
 },'coolant_lines',{systems:['hvac'],direction:[0,.5,.7]});
}

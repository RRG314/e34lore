import {MeshStandardMaterial,MeshPhysicalMaterial,DoubleSide,CatmullRomCurve3,Vector3} from 'three';
import {patch,bead,lerp,smooth} from '../geometry/vehicle-surfaces.mjs';
import {box,cylinder,ring,tube,lathe} from '../geometry/525i-visual-details.mjs';
import {bodyMaterials as B,roofPoint,trunkPoint} from './e36-325i-body.mjs';
import {fit,radians,placed,rod,solid,rect,text,doorPoint,doorTrimPoint,doorMoulding,columnPoint,pillarPoint,carpetHeight,headrest as rearHeadrest,rearCushion,rearBackrest} from './e36-cabin-surfaces.mjs';
import {cockpit as cockpitFit,stackFrame,dashboardTop,clusterFrame,storageFrame} from './e36-cockpit-shape.mjs';
import {nativeCabinPart,nativeCabinSurface} from '../geometry/native-cabin-parts.mjs';
import {nativeCockpitPart} from '../geometry/native-cockpit-parts.mjs';
import {buildCabinFittings} from './e36-cabin-fittings.mjs';

const M={
 plastic:new MeshStandardMaterial({name:'E36_Textured_Dashboard',color:0x222426,roughness:.66}),
 edge:new MeshStandardMaterial({name:'E36_Trim_Black',color:0x111314,roughness:.71}),
 leather:new MeshPhysicalMaterial({name:'E36_Montana_Leather',color:0x292b2c,roughness:.42,clearcoat:.12,clearcoatRoughness:.42}),
 insert:new MeshStandardMaterial({name:'E36_Leather_Center_Panels',color:0x242729,roughness:.55}),
 carpet:new MeshStandardMaterial({name:'E36_Moulded_Carpet',color:0x282b2d,roughness:1}),
 headliner:new MeshStandardMaterial({name:'E36_Headlining',color:0x696c6a,roughness:1}),
 metal:new MeshStandardMaterial({name:'E36_Zinc_Fasteners',color:0x8a9297,metalness:.84,roughness:.37}),
 white:new MeshStandardMaterial({name:'E36_Instrument_Markings',color:0xd7d9d5,roughness:.65}),
 red:new MeshStandardMaterial({name:'E36_Red_Controls',color:0x9f2119,roughness:.54}),
 blue:new MeshStandardMaterial({name:'E36_Blue_Controls',color:0x26537f,roughness:.5}),
 amber:new MeshStandardMaterial({name:'E36_Amber_Display',color:0xb86f21,roughness:.65}),
 clusterFace:new MeshStandardMaterial({name:'E36_Graphite_Instrument_Mask',color:0x393d3f,roughness:.75}),
 lens:new MeshPhysicalMaterial({name:'E36_Gauge_Lenses',color:0xc2cccb,roughness:.12,transparent:true,opacity:.10,depthWrite:false}),
};
for(const material of Object.values(M))material.side=DoubleSide;
const seat=fit.frontSeat,rear=fit.rearSeat,wheel=fit.steeringWheel;
function screw(g,at,axis='y',size=.004){cylinder(g,size,.008,at,M.metal,axis,6);}
function dial(g,at,radius,range,units){
 cylinder(g,radius,.001,at,M.edge,'x',64);
 const start=-Math.PI*.73,end=Math.PI*.73;
 for(let i=0;i<=range*5;i++){
  const a=lerp(start,end,i/(range*5)),major=i%5===0,r=radius*(major?.75:.86);
  rod(g,[at[0]-.002,at[1]+Math.cos(a)*r,at[2]+Math.sin(a)*r],[at[0]-.002,at[1]+Math.cos(a)*radius*.94,at[2]+Math.sin(a)*radius*.94],major?.0007:.0004,units==='X1000'&&i>=32?M.red:M.white,5);
 }
 for(let i=0;i<=range;i++){
  const a=lerp(start,end,i/range),value=units==='MPH'?String(i*20):units==='F'?['0','1/2','1'][i]:units==='C'?['C','','H'][i]:String(i);
  text(g,value,[at[0]-.0025,at[1]+Math.cos(a)*radius*.57,at[2]+Math.sin(a)*radius*.57],radius*.13,M.white);
 }
 const angle=start;
 rod(g,[at[0]-.004,at[1],at[2]],[at[0]-.004,at[1]+Math.cos(angle)*radius*.77,at[2]+Math.sin(angle)*radius*.77],.0007,M.white);
 cylinder(g,.003,.003,[at[0]-.0045,at[1],at[2]],M.edge,'x',16);
 text(g,units,[at[0]-.0025,at[1]-radius*.36,at[2]],radius*.10,M.white);
 if(units==='MPH')for(let speed=40;speed<=240;speed+=40){
  const a=lerp(start,end,speed/1.609344/160);
  text(g,String(speed),[at[0]-.0025,at[1]+Math.cos(a)*radius*.38,at[2]+Math.sin(a)*radius*.38],radius*.075,M.white);
 }
}
function frontSeatFrame(g,side){return placed(g,[seat.backPivot[0],seat.backPivot[1],side*seat.lateral],radians(seat.reclineDegrees));}
function rearSeatFrame(g,side){const section=rear.sections[side<0?'left':'right'];return placed(g,[rear.pivotX,rear.pivotY,section.centerZ],radians(rear.reclineDegrees));}
function vent(g,at,width,height,depth=.045){
 const [x,y,z]=at;
 box(g,[.003,height,width],[x+depth,y,z],M.edge,.001);
 for(const sign of [-1,1]){
  box(g,[depth,.004,width],[x+depth/2,y+sign*(height/2-.002),z],M.edge,.001);
  box(g,[depth,height,.004],[x+depth/2,y,z+sign*(width/2-.002)],M.edge,.001);
 }
 for(let i=0;i<5;i++)box(g,[.024,height-.010,.002],[x+.022,y,z+(i-2)*width*.18],M.plastic,.0005);
 for(let i=0;i<7;i++){
  const sy=y-height*.38+i*height*.76/6;
  box(g,[.018,.002,width-.010],[x+.010,sy,z],M.plastic,.0005);
 }
 box(g,[.006,.009,.024],[x, y,z-width*.17],M.edge,.002);
}

export function buildE36Cabin(add,scope){
 const cabin=scope('cabin','Cabin and interior trim',['interior']);
 const cockpit=scope('cockpit','Dashboard, steering and controls',['interior','steering'],cabin);
 const console=scope('console','Centre console and gearshift',['interior'],cabin);
 for(const [side,s]of [['left',-1],['right',1]]){
  const id='e36cabin:pillar-lining-a-'+side,curve=new CatmullRomCurve3(fit.aPillar.path.map(([x,y,z])=>new Vector3(x,y,s*z)),false,'centripetal');
  const point=(u,v,depth=0)=>{
   const p=curve.getPoint(u),t=curve.getTangent(u),across=new Vector3(t.y,-t.x,0).normalize();
   const width=fit.aPillar.width*(.78+.22*Math.sin(Math.PI*u));
   p.addScaledVector(across,(v-.5)*width);p.z-=s*(.004*Math.sin(Math.PI*v)+depth);return p.toArray();
  };
  add(id,side+' formed A-pillar trim',cabin,['interior'],g=>{
   for(const depth of [0,fit.aPillar.thickness])patch(g,M.headliner,(u,v)=>point(u,v,depth),64,16);
   for(const v of [0,1])bead(g,M.edge,u=>point(u,v,.001),.0013,64);
  },{page:'covering_column_center',cabin:true,direction:[-.08,-.20,-s*.22]});
  add(id+':return',side+' A-pillar trim return and aperture seal',id,['interior'],g=>{
   for(const edge of [0,1])patch(g,M.plastic,(u,v)=>{const p=point(u,edge);p[2]+=s*v*.023;return p;},64,12);
   bead(g,M.edge,u=>{const p=point(u,0);p[2]+=s*.020;return p;},.003,64);
  },{page:'covering_column_center',cabin:true,direction:[-.08,-.20,-s*.22]});
  for(let i=0;i<3;i++)add(id+':clip-'+(i+1),side+' A-pillar trim spring clip '+(i+1),id,['interior'],g=>{
   const at=curve.getPoint(.18+i*.30);at.z+=s*.005;
   box(g,[.018,.012,.003],at.toArray(),M.metal,.001);
   for(const y of [-.005,.005])box(g,[.014,.002,.007],[at.x,at.y+y,at.z+s*.003],M.metal,.001);
  },{page:'covering_column_center',behindTrim:true,direction:[-.08,-.12,-s*.30]});
 }
 add('e36cabin:floor','Floor pan, transmission tunnel and footwells',cabin,['body'],g=>{
  patch(g,B.paint,(u,v)=>{const x=lerp(-1.525,.635,u),z=lerp(-.710,.710,v);return[x,carpetHeight(x,z)-.028,z];},88,26);
  patch(g,B.paint,(u,v)=>{const a=v*Math.PI;return[lerp(-1.53,.72,u),.222+.147*Math.sin(a),.172*Math.cos(a)];},40,26);
  box(g,[.042,.53,1.36],[.677,.48,0],B.paint,.024);
 },{page:'floor_panel',behindTrim:true,direction:[0,-.75,0]});
 add('e36cabin:carpet','Moulded carpet and transmission tunnel',cabin,['interior'],g=>{
  for(const side of [-1,1]){
   patch(g,M.carpet,(u,v)=>{const x=lerp(-1.50,.680,u),z=side*lerp(.167,.738,v);return[x,carpetHeight(x,z),z];},92,32);
   patch(g,M.carpet,(u,v)=>{const x=lerp(-.65,.680,u),y=lerp(carpetHeight(x,.738),.560,v);return[x,y,side*(.738+.006*Math.sin(v*Math.PI))];},44,20);
   patch(g,M.carpet,(u,v)=>{const x=lerp(-1.50,.680,u),a=v*Math.PI/2;return[x,carpetHeight(x,0)+.146*smooth((x+1.22)/.22)*Math.cos(a),side*.179*Math.sin(a)];},92,26);
  }
  patch(g,M.carpet,(u,v)=>[.680,lerp(carpetHeight(.680,0),.690,u),lerp(-.738,.738,v)],18,32);
 },{page:'floor_covering',cabin:true,direction:[0,.45,0]});
 add('e36cabin:dashboard','Dashboard shell and instrument binnacle',cockpit,['interior'],g=>{
  nativeCockpitPart(g,'dashboard',M.plastic);
 },{page:'instrument_panel',cabin:true,direction:[.04,.66,0]});
 add('e36cabin:instruments','Instrument-cluster housing',cockpit,['interior'],g=>{
  nativeCockpitPart(clusterFrame(g),'cluster-case',M.edge);
 },{page:'instrument_cluster',cabin:true,direction:[-.20,.18,-.15]});
 add('e36cabin:instruments:dial-face','Gauge mask, scales and pointers','e36cabin:instruments',['interior'],g=>{
  const f=clusterFrame(g);nativeCockpitPart(f,'cluster-face',M.clusterFace);
  for(const gauge of cockpitFit.cluster.gauges){
   const unit=gauge.id==='speed'?'MPH':gauge.id==='tach'?'X1000':gauge.id==='fuel'?'F':'C';
   dial(f,[.010,gauge.y*.001,gauge.z*.001],gauge.radius*.001,unit==='MPH'?8:unit==='X1000'?7:2,unit);
  }
  for(const z of [-.070,.070])solid(f,rect(.061,.012,.002),.001,[.009,-.040,z],M.edge);
  for(let i=0;i<12;i++)box(f,[.001,.005,.007],[.009,-.060,-.170+i*.031],M.edge,.001);
 },{page:'instrument_cluster',cabin:true,direction:[-.38,.18,-.15]});
 add('e36cabin:instruments:lens','Instrument-cluster clear lens','e36cabin:instruments',['interior'],g=>{
  nativeCockpitPart(clusterFrame(g),'cluster-lens',M.lens);
 },{page:'instrument_cluster',cabin:true,direction:[-.50,.18,-.15]});
 add('e36cabin:knee-panel','Driver knee bolster and pedal closing panel',cockpit,['interior'],g=>{
  nativeCockpitPart(g,'driver-knee',M.plastic);
  solid(g,rect(.095,.030,.005),.006,[.267,.580,-.661],M.edge);
 },{page:'trim_panel_leg_room',cabin:true,direction:[-.22,-.16,-.1]});
 add('e36cabin:undertray-right','Passenger dashboard closing panel',cockpit,['interior'],g=>{
  nativeCockpitPart(g,'passenger-undertray',M.plastic);
 },{page:'trim_panel_leg_room',cabin:true,direction:[-.14,-.25,.12]});
 add('e36cabin:steering-column','Steering-column shaft and support tube',cockpit,['interior','steering'],g=>{
  rod(g,columnPoint(.045),columnPoint(.510),.013,M.metal,24);
  rod(g,columnPoint(.085),columnPoint(.360),.023,M.metal,32);
 },{page:'fixed_steering_column_tube',behindTrim:true,direction:[.05,-.24,0]});
 for(const [part,s,number]of [['upper',1,'32311093251'],['lower',-1,'32311093274']])add('e36cabin:column-trim-'+part,part+' steering-column trim shell','e36cabin:steering-column',['interior','steering'],g=>{
  nativeCockpitPart(placed(g,wheel.center,radians(wheel.tiltDegrees)),'column-'+part,M.plastic);
 },{page:'fixed_steering_column_tube',number,cabin:true,direction:[0,s*.22,0]});
 add('e36cabin:column-lock','Steering lock and ignition cylinder','e36cabin:steering-column',['interior','steering'],g=>{
  const f=placed(g,columnPoint(.183),radians(wheel.tiltDegrees));
  box(f,[.050,.043,.030],[.025,0,.037],M.metal,.008);
  cylinder(f,.016,.030,[.025,0,.060],M.metal,'z',28);
  cylinder(f,.024,.026,[.025,0,.078],M.edge,'z',32);
  cylinder(f,.017,.004,[.025,0,.093],M.metal,'z',32);
  box(f,[.013,.002,.002],[.025,0,.096],M.edge,0);
 },{page:'steering_lock_ignition_switch',cabin:true,direction:[.05,-.12,.22]});
 add('e36cabin:steering-wheel','Four-spoke leather steering-wheel rim',cockpit,['interior','steering'],g=>{
  nativeCockpitPart(placed(g,wheel.center,radians(wheel.tiltDegrees)),'wheel-rim',M.leather);
 },{page:'steering_wheel_airbag',cabin:true,direction:[-.33,.12,-.08]});
 add('e36cabin:steering-wheel:frame','Steering-wheel hub and four spokes','e36cabin:steering-wheel',['interior','steering'],g=>{
  nativeCockpitPart(placed(g,wheel.center,radians(wheel.tiltDegrees)),'wheel-frame',M.edge);
 },{page:'steering_wheel_airbag',cabin:true,direction:[-.45,.12,-.08]});
 add('e36cabin:steering-airbag','Driver airbag and horn pad','e36cabin:steering-wheel',['interior','steering'],g=>{
  const w=placed(g,wheel.center,radians(wheel.tiltDegrees));nativeCockpitPart(w,'airbag-pad',M.plastic);
  const x=cockpitFit.wheel.emblemFace*.001;
  text(w,'AIRBAG',[-.0485,-.050,0],.0045,M.edge);
  cylinder(w,.021,.0025,[x+.00125,.023,0],M.metal,'x',40);cylinder(w,.019,.001,[x-.0002,.023,0],M.edge,'x',40);
  for(let quadrant=0;quadrant<4;quadrant++)patch(w,quadrant%2?M.blue:M.white,(u,v)=>{const a=(quadrant+u)*Math.PI/2,r=.0135*v;return[x-.0008,.023+Math.sin(a)*r,Math.cos(a)*r];},12,5);
  text(w,'BMW',[x-.0009,.039,0],.0047,M.white);
 },{page:'steering_wheel_airbag',cabin:true,direction:[-.61,.10,-.07]});
 for(const s of [-1,1])add('e36cabin:column-stalk-'+(s<0?'left':'right'),s<0?'Turn signal and high-beam stalk':'Wiper and washer stalk','e36cabin:steering-column',['interior','steering'],g=>{
  const f=placed(g,wheel.center,radians(wheel.tiltDegrees));
  rod(f,[.139,.007,s*.047],[.105,.021,s*.159],.005,M.edge,12);
  solid(f,rect(.047,.023,.005),.028,[.101,.021,s*.163],M.edge,.001);
  text(f,s<0?'L R':'I II',[.084,.023,s*.163],.003,M.white);
 },{page:'steering_column_switch',cabin:true,direction:[-.18,.06,s*.25]});
 add('e36cabin:dashboard-vents','Driver fresh-air outlet',cockpit,['interior'],g=>{
  vent(g,[.294,.751,-.676],.118,.080);
 },{page:'air_ducts',cabin:true,direction:[-.22,.08,0]});
 add('e36cabin:dashboard-vent-right','Passenger twin-outlet fascia, glove-box release and lock',cockpit,['interior'],g=>{
  nativeCockpitPart(g,'passenger-fascia',M.edge);
  for(const z of [.256,.632])vent(g,[.283,.768,z],.084,.077,.050);
  solid(g,rect(.274,.049,.007),.006,[.286,.782,.444],M.plastic,.004);
  for(const z of [.311,.576]){
   cylinder(g,.006,.035,[.286,.733,z],M.plastic,'z',20);
   for(let i=0;i<5;i++)box(g,[.002,.007,.001],[.280,.734,z-.012+i*.006],M.white,0);
  }
  solid(g,rect(.044,.023,.003),.009,[.285,.734,.426],M.edge,.001);
  cylinder(g,.008,.004,[.280,.734,.464],M.metal,'x',24);
  box(g,[.002,.009,.0015],[.277,.734,.464],M.edge,0);
 },{page:'glove_box',cabin:true,direction:[-.22,.08,.15]});
 add('e36cabin:passenger-airbag','Passenger airbag cover',cockpit,['interior'],g=>{
  patch(g,M.plastic,(u,v)=>{const x=lerp(.335,.590,u),z=lerp(.223,.642,v);return[x,dashboardTop(x,z)+.0009,z];},28,28);
  for(const x of [.335,.590])bead(g,M.edge,t=>{const z=lerp(.223,.642,t);return[x,dashboardTop(x,z)+.0014,z];},.0007,28);
 },{page:'dashboard_covering_passenger_s_airbag',cabin:true,direction:[0,.55,.15]});
 add('e36cabin:center-stack','Centre-stack carrier and side fairings',console,['interior'],g=>{
  nativeCockpitPart(stackFrame(g,.640),'stack-carrier',M.plastic);
 },{page:'centre_console',cabin:true,direction:[-.05,.42,.08]});
 add('e36cabin:console:storage-pocket','Storage pocket below the on-board computer','e36cabin:console',['interior'],g=>{
  nativeCockpitPart(storageFrame(g),'storage-pocket',M.edge);
 },{page:'centre_console',cabin:true,direction:[-.25,.25,.08]});
 add('e36cabin:center-vent','Centre fresh-air outlets and temperature wheel','e36cabin:center-stack',['interior'],g=>{
  const f=stackFrame(g,.765);vent(f,[-.003,0,0],.254,.072,.050);
  for(const z of [-.079,.079]){
   cylinder(f,.006,.040,[-.003,-.027,z],M.edge,'z',24);
   for(let i=0;i<6;i++)box(f,[.003,.004,.001],[-.009,-.028,z-.016+i*.006],M.plastic,.0005);
  }
  box(f,[.002,.005,.002],[-.010,-.027,-.104],M.blue,.0005);box(f,[.002,.005,.002],[-.010,-.027,-.054],M.red,.0005);
  text(f,'0',[-.010,-.027,.054],.0035,M.white);text(f,'I',[-.010,-.027,.105],.0035,M.white);
 },{page:'air_ducts',cabin:true,direction:[-.32,.34,0]});
 add('e36cabin:radio','BMW cassette radio','e36cabin:center-stack',['interior','electrical'],g=>{
  const f=stackFrame(g,.704);solid(f,rect(.204,.047,.004),.024,[-.003,0,0],M.edge,.001);
  solid(f,rect(.072,.015,.001),.002,[-.016,.010,-.010],M.plastic);
  box(f,[.003,.003,.066],[-.018,.017,-.010],M.edge,0);text(f,'BMW',[-.018,.009,-.014],.004,M.white);
  for(const z of [.047,.079])solid(f,rect(.028,.015,.001),.002,[-.016,.010,z],M.edge);
  cylinder(f,.009,.008,[-.020,-.009,-.084],M.plastic,'x',28);
  text(f,'ANTI THEFT',[-.018,.007,-.083],.0022,M.white);
  for(let i=0;i<6;i++){
   const z=-.053+(i%3)*.025,y=-.004-Math.floor(i/3)*.015;
   box(f,[.004,.010,.021],[-.017,y,z],M.plastic,.001);text(f,String(i+1),[-.0195,y,z],.003,M.white);
  }
  for(const [z,label]of [[.029,'BAND'],[.063,'PROG'],[.088,'SCAN']]){
   box(f,[.004,.010,.022],[-.017,-.004,z],M.plastic,.001);text(f,label,[-.0195,-.004,z],.002,M.white);
  }
  box(f,[.004,.010,.022],[-.017,-.019,.029],M.plastic,.001);text(f,'MUTE',[-.0195,-.019,.029],.002,M.white);
  for(const z of [.063,.088])box(f,[.004,.010,.021],[-.017,-.019,z],M.plastic,.001);
 },{page:'radio',cabin:true,direction:[-.45,.17,-.04]});
 add('e36cabin:climate-controls','Four-knob dual-temperature heating and air-conditioning controls','e36cabin:center-stack',['interior'],g=>{
  const f=stackFrame(g,.625);solid(f,rect(.222,.078,.006),.024,[-.003,0,0],M.edge,.002);
  for(const [z,r,y]of [[-.081,.026,0],[-.027,.018,-.004],[.027,.018,-.004],[.081,.026,0]]){
   cylinder(f,r,.009,[-.022,y,z],M.plastic,'x',40);
   const inner=Math.abs(z)<.05;
   for(let i=0;i<13;i++){
    const a=lerp(-2.25,2.25,i/12),radius=r+.005;
    rod(f,[-.022,y+Math.cos(a)*radius,z+Math.sin(a)*radius],[-.022,y+Math.cos(a)*(radius+.002),z+Math.sin(a)*(radius+.002)],.00055,inner?(i<6?M.blue:M.red):M.white,5);
   }
   const handle=box(f,[.006,r*1.55,.005],[-.029,y,z],M.edge,.002);handle.rotation.x=inner?-.7:.12;
  }
  for(const [y,z]of [[.023,-.032],[.023,.032],[-.028,-.032]]){
   cylinder(f,.008,.005,[-.021,y,z],M.plastic,'x',24);cylinder(f,.0015,.002,[-.025,y+.003,z],M.white,'x',12);
  }
 },{page:'air_conditioning_control',cabin:true,direction:[-.43,.05,.05]});
 add('e36cabin:onboard-computer','On-board computer and lower switch panel','e36cabin:center-stack',['interior','electrical'],g=>{
  const f=stackFrame(g,.540);solid(f,rect(.202,.056,.004),.022,[-.003,0,0],M.edge);
  solid(f,rect(.166,.017,.001),.001,[-.016,.014,0],M.edge);
  const labels=['1000','100','CONSUM','TEMP','SPEED','DIST','CHECK','CLOCK','DATE','10','1','RANGE','CODE','LIMIT','TIMER','km/mls','MEMO','SET/RES'];
  for(let i=0;i<18;i++){
   const z=-.088+(i%9)*.022,y=-.006-Math.floor(i/9)*.014;
   box(f,[.004,.011,.020],[-.017,y,z],M.plastic,.001);text(f,labels[i],[-.0192,y,z],.0022,M.white);
  }
 },{page:'on_board_computer',cabin:true,direction:[-.38,-.08,.07]});
 add('e36cabin:console','Front console shell and gearshift aperture',console,['interior'],g=>{
  nativeCabinPart(g,'console-front',M.plastic);
 },{page:'centre_console',cabin:true,direction:[0,.45,.1]});
 add('e36cabin:console:rear-shell','Rear handbrake console shell','e36cabin:console',['interior'],g=>{
  nativeCabinPart(g,'console-rear',M.plastic);
 },{page:'rear_centre_console',cabin:true,direction:[-.18,.35,0]});
 add('e36cabin:console:shift-surround','Removable gearshift retaining surround','e36cabin:console',['interior'],g=>{
  nativeCabinPart(g,'shifter-surround',M.edge);
 },{page:'gearshift_knobs_coverings_plaques',cabin:true,direction:[0,.64,0]});
 add('e36cabin:console:window-switches','Front window switches and hazard switch','e36cabin:console',['interior','electrical'],g=>{
  for(const side of [-1,1]){
   box(g,[.050,.008,.030],[.091,.429,side*.111],M.edge,.004);
   for(const x of [.078,.102])box(g,[.019,.004,.022],[x,.435,side*.111],M.plastic,.003);
  }
  box(g,[.024,.008,.030],[-.004,.424,0],M.edge,.003);
  box(g,[.014,.001,.015],[-.004,.429,0],M.red,.002);
 },{page:'centre_console',cabin:true,direction:[0,.75,0]});
 add('e36cabin:console:front-ashtray','Front ashtray, lid and cigar lighter','e36cabin:console',['interior'],g=>{
  box(g,[.050,.028,.191],[.210,.415,.018],M.edge,.003);
  box(g,[.050,.005,.148],[.210,.433,.039],M.plastic,.004);
  cylinder(g,.014,.007,[.210,.438,-.050],M.plastic,'y',28);
  ring(g,.017,.014,.003,[.210,.438,-.050],M.amber,'y',32);
 },{page:'centre_console',cabin:true,direction:[0,.87,0]});
 add('e36cabin:console:cup-holder','Longitudinal twin cup-holder insert','e36cabin:console:rear-shell',['interior'],g=>{
  nativeCabinPart(g,'cup-insert',M.edge);
  for(const x of [-.291,-.389]){
   cylinder(g,.031,.004,[x,.354,.036],M.edge,'y',40);
   patch(g,M.edge,(u,v)=>{const a=u*2*Math.PI,r=.030+.001*v;return[x+r*Math.cos(a),lerp(.356,.403,v),.036+r*Math.sin(a)];},40,8);
  }
 },{page:'rear_centre_console',cabin:true,direction:[0,.52,.15]});
 add('e36cabin:console:handbrake','Parking-brake lever, grip and gaiter','e36cabin:console:rear-shell',['interior','braking'],g=>{
  rod(g,[-.224,.407,-.047],[-.330,.463,-.047],.011,M.edge,20);
  rod(g,[-.330,.463,-.047],[-.438,.475,-.047],.015,M.leather,24);
  patch(g,M.leather,(u,v)=>{const a=u*Math.PI*2;return[-.266+.071*Math.cos(a)*(1-v),.410+.040*v,-.047+.018*Math.sin(a)*(1-v)];},48,18);
 },{page:'handbrake_lever',cabin:true,direction:[-.12,.56,-.12]});
 add('e36cabin:armrest','Padded front armrest and hinge',console,['interior'],g=>{
  const f=placed(g,[-.523,.509,0]);f.rotation.z=-.06;
  nativeCabinPart(f,'armrest',M.leather);
  box(g,[.045,.103,.095],[-.605,.442,0],M.plastic,.014);
 },{page:'armrest_front',cabin:true,direction:[-.10,.65,0]});
 add('e36cabin:shifter-boot','Leather gearshift boot and retaining frame',console,['interior'],g=>{
  patch(g,M.leather,(u,v)=>{const a=u*Math.PI*2,c=Math.cos(a),s=Math.sin(a),t=smooth(v),fold=(.004*Math.sin(a*5+v*5)+.002*Math.sin(a*9-v*4))*Math.sin(v*Math.PI),x=lerp(.072*Math.sign(c)*Math.abs(c)**.28,.015*c,t),z=lerp(.059*Math.sign(s)*Math.abs(s)**.28,.015*s,t);return[.102+x+fold*c,.433+v*.096,z+fold*s];},80,34);
  bead(g,M.edge,t=>{const a=t*Math.PI*2,c=Math.cos(a),s=Math.sin(a);return[.102+.073*Math.sign(c)*Math.abs(c)**.28,.434,.060*Math.sign(s)*Math.abs(s)**.28];},.0016,80);
 },{page:'gearshift_knobs_coverings_plaques',cabin:true,direction:[0,.23,0]});
 add('e36cabin:shift-knob','Five-speed gearshift knob',console,['interior','transmission'],g=>{
  cylinder(g,.009,.034,[.102,.541,0],M.metal,'y',16);
  const f=placed(g,[.102,.575,0]);lathe(f,[[0,-.030],[.018,-.027],[.026,-.008],[.026,.012],[.019,.029],[0,.032]],M.leather,'y',48);
  for(const z of [-.010,0,.010])rod(g,[z===.010?.103:.094,.606,z],[.111,.606,z],.0006,M.white,5);
  rod(g,[.103,.606,-.010],[.103,.606,.010],.0006,M.white,5);
  rod(g,[.111,.606,-.010],[.111,.606,-.018],.0006,M.white,5);
  rod(g,[.103,.606,-.018],[.111,.606,-.018],.0006,M.white,5);
  const legend=placed(g,[.102,.6065,0],-Math.PI/2);
  for(const [value,y,z]of [['R',.010,-.017],['1',.010,-.009],['3',.010,0],['5',.010,.009],['2',-.010,-.009],['4',-.010,0]])text(legend,value,[0,y,z],.004,M.white);
 },{page:'gearshift_knobs_coverings_plaques',cabin:true,direction:[0,.40,0]});
 add('e36cabin:glovebox','Curved glove-box lid and inner tray',cockpit,['interior'],g=>{
  const face=(u,v,inner=false)=>{
   const z=lerp(.208,.681,u),y=lerp(.557,.704,v),x=.307-.021*Math.sin(v*Math.PI/2)+.016*(Math.abs((z-.4445)/.2365)**8);
   const cups=[.338,.548].reduce((n,center)=>n+.007*Math.exp(-(((Math.hypot(y-.635,z-center))/.036)**6)),0);
   return[x+(inner?.026-cups:0),y,z];
  };
  for(const inner of [false,true])patch(g,M.plastic,(u,v)=>face(u,v,inner),42,26);
  for(const edge of [0,1]){
   patch(g,M.plastic,(u,v)=>{const a=face(edge,u);a[0]+=v*.026;return a;},26,8);
   patch(g,M.plastic,(u,v)=>{const a=face(u,edge);a[0]+=v*.026;return a;},42,8);
  }
  // The recesses and lip belong to the opening lid, not the stationary liner.
  for(const z of [.338,.548]){
   patch(g,M.edge,(u,v)=>{const a=u*Math.PI*2,y=.635+Math.sin(a)*.037*v,zz=z+Math.cos(a)*.037*v,p=face((zz-.208)/.473,(y-.557)/.147,true);p[0]+=.0004;return p;},48,14);
   bead(g,M.plastic,t=>{const a=t*Math.PI*2,y=.635+Math.sin(a)*.041,zz=z+Math.cos(a)*.041;return face((zz-.208)/.473,(y-.557)/.147,true);},.001,48);
  }
  box(g,[.012,.012,.433],[.337,.579,.444],M.edge,.003);
 },{page:'glove_box',cabin:true,direction:[-.28,-.15,.25]});
 add('e36cabin:glovebox-liner','Glove-box storage tray and housing',cockpit,['interior'],g=>{
  box(g,[.211,.010,.410],[.431,.570,.428],M.edge,.004);
  for(const z of [.226,.630])box(g,[.211,.140,.010],[.431,.635,z],M.edge,.004);
  box(g,[.010,.140,.410],[.532,.635,.428],M.edge,.004);
 },{page:'glove_box',cabin:true,direction:[.05,.1,.40]});
 for(const [id,z,number]of [['clutch',cockpitFit.pedals.clutchZ*.001,'35311158659'],['brake',cockpitFit.pedals.brakeZ*.001,'35211158386']]){
  add('e36cabin:pedal-'+id,id[0].toUpperCase()+id.slice(1)+' pedal arm','e36cabin:pedal-carrier',['interior'],g=>{
   nativeCockpitPart(g,id+'-arm',M.metal);
  },{page:'pedals_supporting_bracket_'+id+'_pedal',number,cabin:true,direction:[-.15,-.16,0]});
  add('e36cabin:pedal-'+id+':pad',id[0].toUpperCase()+id.slice(1)+' pedal rubber cover','e36cabin:pedal-'+id,['interior'],g=>{
   nativeCockpitPart(placed(g,[...cockpitFit.pedals.padOrigin.map(n=>n*.001),z],radians(cockpitFit.pedals.padTiltDegrees)),'pedal-pad',M.edge);
  },{page:'pedals_supporting_bracket_'+id+'_pedal',cabin:true,direction:[-.28,-.16,0]});
 }
 const [gasX,gasZ]=cockpitFit.pedals.acceleratorHinge.map(n=>n*.001),gasY=carpetHeight(gasX,gasZ)+.009,gasAngle=radians(cockpitFit.pedals.acceleratorTiltDegrees);
 const gasPoint=(x,y)=>[gasX+x*Math.cos(gasAngle)-y*Math.sin(gasAngle),gasY+x*Math.sin(gasAngle)+y*Math.cos(gasAngle),gasZ];
 add('e36cabin:pedal-accelerator','Floor-hinged accelerator pedal',cockpit,['interior'],g=>{
  nativeCockpitPart(placed(g,[gasX,gasY,gasZ],gasAngle),'accelerator-pad',M.edge);
 },{page:'accelerator_pedal_bowden_cable',number:'35411158855',cabin:true,direction:[-.12,.04,0]});
 add('e36cabin:pedal-accelerator:hinge','Accelerator floor hinge and bearing','e36cabin:pedal-accelerator',['interior'],g=>{
  cylinder(g,.009,.044,[gasX,gasY,gasZ],M.edge,'z',24);
  for(const z of [-.023,.023])box(g,[.026,.010,.008],[gasX,gasY-.004,gasZ+z],M.edge,.002);
 },{page:'accelerator_pedal_bowden_cable',cabin:true,direction:[-.06,-.06,.12]});
 add('e36cabin:pedal-accelerator:lever','Accelerator operating lever and pedal roller','e36cabin:pedal-accelerator',['interior'],g=>{
  const tip=gasPoint(.011,.139),pivot=[.595,.486,gasZ];
  rod(g,tip,[.568,.452,gasZ],.005,M.metal,16);rod(g,[.568,.452,gasZ],pivot,.005,M.metal,16);
  cylinder(g,.010,.022,tip,M.edge,'z',24);
  rod(g,[.595,.486,gasZ-.035],[.595,.486,gasZ+.035],.006,M.metal,20);
  for(const dz of [-.031,.031]){box(g,[.067,.012,.008],[.623,.486,gasZ+dz],M.metal,.002);box(g,[.008,.053,.008],[.652,.507,gasZ+dz],M.metal,.001);}
 },{page:'accelerator_pedal_bowden_cable',behindTrim:true,direction:[-.05,.10,.20]});
 add('e36cabin:dead-pedal','Driver footrest and ribbed heel surface',cockpit,['interior'],g=>{
  const point=(u,v)=>{const x=lerp(.352,.554,u),z=lerp(-.660,-.563,v);return[x,carpetHeight(x,z)+.009,z];};
  patch(g,M.edge,point,32,20);
  for(let i=0;i<8;i++)bead(g,M.plastic,t=>{const p=point(.07+.86*t,.08+i*.12);p[1]+=.002;return p;},.0018,28);
 },{page:'floor_covering',cabin:true,direction:[-.1,.1,-.2]});
 for(const [side,s]of [['left',-1],['right',1]]){
  const assembly=scope('front-seat-'+side,s<0?'Driver sport seat':'Passenger sport seat',['interior'],cabin),z=s*seat.lateral;
  add('e36cabin:seat-'+side+':rails',side+' seat runners and mounting feet',assembly,['interior'],g=>{
   for(const dz of [-.164,.164]){
    box(g,[.531,.024,.031],[-.267,seat.railHeight,z+dz],M.metal,.003);
    box(g,[.415,.025,.030],[-.273,.307,z+dz],M.edge,.003);
    for(const x of [-.490,-.050])box(g,[.055,.036,.049],[x,.257,z+dz],M.metal,.003);
   }
  },{page:'front_seat_rail',behindTrim:true,direction:[0,-.15,s*.15]});
  for(let i=0;i<4;i++)add('e36cabin:seat-'+side+':mount-bolt-'+(i+1),side+' seat mounting bolt '+(i+1),'e36cabin:seat-'+side+':rails',['interior'],g=>{
   const x=i<2?-.49:-.05,dz=i%2?-.164:.164;screw(g,[x,.303,z+dz],'y',.006);ring(g,.010,.005,.002,[x,.298,z+dz],M.metal,'y',20);
  },{page:'front_seat_rail',behindTrim:true,direction:[0,.23+i*.035,s*.16]});
  add('e36cabin:seat-'+side+':frame',side+' seat pan and powered adjuster',assembly,['interior'],g=>{
   box(g,[.42,.035,.38],[-.265,.329,z],M.metal,.010);
   for(const dz of [-.16,.16])rod(g,[-.48,.325,z+dz],[-.08,.348,z+dz],.013,M.metal,14);
   for(const dz of [-.193,.193]){
    box(g,[.064,.108,.018],[-.480,.382,z+dz],M.metal,.006);
    rod(g,[-.475,.329,z+dz],[-.500,.437,z+dz],.012,M.metal,16);
   }
   cylinder(g,.024,.143,[-.19,.332,z],M.edge,'z',24);
  },{page:'bmw_sports_seat_frame_electrical',behindTrim:true,direction:[0,.10,s*.30]});
  add('e36cabin:seat-'+side+':cushion',side+' sport-seat cushion and side bolsters',assembly,['interior'],g=>{
   const f=placed(g,[seat.centerX,.385,z]);nativeCabinPart(f,'cushion',M.leather);
   for(const dz of [-.145,.145])bead(f,M.edge,t=>nativeCabinSurface('cushion',[lerp(-.200,.166,t),1,dz],[0,-1,0]),.00065,40);
   for(const x of [-.10,.055])bead(f,M.edge,t=>nativeCabinSurface('cushion',[x,1,lerp(-.145,.145,t)],[0,-1,0]),.00055,30);
  },{page:'pad_seat_pan_of_bmw_sports_seat',cabin:true,direction:[.12,.42,s*.20]});
  add('e36cabin:seat-'+side+':backrest',side+' folding sport-seat backrest and bolsters',assembly,['interior'],g=>{
   const f=frontSeatFrame(g,s);nativeCabinPart(f,'backrest',M.leather);
   for(const dz of [-.135,.135])bead(f,M.edge,t=>nativeCabinSurface('backrest',[1,lerp(.025,.440,t),dz],[-1,0,0]),.00065,44);
   for(const y of [.155,.320])bead(f,M.edge,t=>nativeCabinSurface('backrest',[1,y,lerp(-.135,.135,t)],[-1,0,0]),.00055,32);
  },{page:'bmw_sports_seat_frame_electrical',cabin:true,direction:[-.30,.48,s*.18]});
  add('e36cabin:seat-'+side+':back-cover',side+' rear backrest shell and map pocket','e36cabin:seat-'+side+':backrest',['interior'],g=>{
   const f=frontSeatFrame(g,s);nativeCabinPart(f,'back-cover',M.plastic);
   rod(f,[-.090,.211,-.155],[-.090,.211,.155],.003,M.edge,12);
   patch(f,M.leather,(u,v)=>[-.085-.018*Math.sin(u*Math.PI)*Math.sin(v*Math.PI),lerp(.045,.205,u),lerp(-.156,.156,v)],20,26);
  },{page:'bmw_sports_seat_frame_electrical',cabin:true,direction:[-.48,.46,s*.18]});
  add('e36cabin:seat-'+side+':headrest',side+' adjustable head restraint','e36cabin:seat-'+side+':backrest',['interior'],g=>{
   nativeCabinPart(placed(frontSeatFrame(g,s),[0,.650,0]),'headrest',M.leather);
  },{page:'seat_front_head_restraint',cabin:true,direction:[0,.79,s*.20]});
  add('e36cabin:seat-'+side+':thigh-extension',side+' adjustable sport-seat thigh support','e36cabin:seat-'+side+':cushion',['interior'],g=>{
   const f=placed(g,[seat.centerX,.385,z]);nativeCabinPart(f,'thigh',M.leather);
   bead(f,M.edge,t=>nativeCabinSurface('thigh',[.270,1,lerp(-.140,.140,t)],[0,-1,0]),.00065,32);
  },{page:'pad_seat_pan_of_bmw_sports_seat',cabin:true,direction:[.38,.42,s*.20]});
  for(const [part,y,length]of [['post',.538,.109],['guide',.497,.012]])for(const [index,dz]of [-.074,.074].entries())add('e36cabin:seat-'+side+':headrest-'+part+'-'+(index+1),side+' head-restraint '+part+' '+(index+1),'e36cabin:seat-'+side+':'+(part==='post'?'headrest':'backrest'),['interior'],g=>{
   cylinder(frontSeatFrame(g,s),part==='post'?.005:.011,length,[0,y,dz],part==='post'?M.metal:M.edge,'y',20);
  },{page:'seat_front_head_restraint',cabin:true,direction:[0,part==='post'?.88:.56,s*.20]});
  add('e36cabin:seat-'+side+':back-frame',side+' backrest frame and recliner','e36cabin:seat-'+side+':backrest',['interior'],g=>{
   const f=frontSeatFrame(g,s);
   for(const dz of [-.177,.177])rod(f,[0,.012,dz],[0,.465,dz],.014,M.metal,16);
   rod(f,[0,.465,-.177],[0,.465,.177],.013,M.metal,16);
   for(const dz of [-.193,.193])cylinder(f,.035,.019,[0,0,dz],M.metal,'z',28);
  },{page:'bmw_sports_seat_frame_electrical',behindTrim:true,direction:[-.20,.32,s*.40]});
  add('e36cabin:seat-'+side+':release',side+' coupe backrest release lever','e36cabin:seat-'+side+':backrest',['interior'],g=>{
   const f=frontSeatFrame(g,s),at=nativeCabinSurface('backrest',[.020,.390,s],[0,0,-s]);at[2]+=s*.005;box(f,[.055,.030,.017],at,M.edge,.005);
  },{page:'bmw_sports_seat_frame_electrical',cabin:true,direction:[-.10,.30,s*.58]});
  add('e36cabin:seat-'+side+':side-trim',side+' moulded seat base skirt and electric switches',assembly,['interior'],g=>{
   for(const lateral of [-1,1]){
    patch(g,M.plastic,(u,v)=>{const x=lerp(-.505,.005,u),top=.378+.016*Math.sin(u*Math.PI),zz=z+lateral*(.225+.007*Math.sin(v*Math.PI));return[x,lerp(.306,top,v),zz];},36,16);
    patch(g,M.plastic,(u,v)=>{const x=lerp(-.505,.005,u);return[x,.307,z+lateral*lerp(.172,.225,v)];},36,10);
   }
   patch(g,M.plastic,(u,v)=>[.004,lerp(.308,.366,v),z+lerp(-.225,.225,u)],28,12);
   for(const [x,w]of [[-.17,.067],[-.27,.042]])box(g,[w,.017,.010],[x,.350,z+s*.236],M.edge,.004);
  },{page:'single_parts_of_front_seat_controls',cabin:true,direction:[0,.13,s*.54]});
  add('e36cabin:seat-'+side+':buckle',side+' front belt buckle and seat bracket',assembly,['interior'],g=>{
   rod(g,[-.423,.324,z-s*.194],[-.390,.415,z-s*.194],.009,M.metal,12);
   box(g,[.035,.068,.030],[-.390,.429,z-s*.194],M.edge,.006);box(g,[.028,.010,.027],[-.390,.465,z-s*.194],M.red,.003);
  },{page:'safety_belt_front',cabin:true,direction:[-.04,.25,-s*.30]});
  const door='e36body:door-'+side;
  add(door+':inner-shell',side+' door shell, edge returns and moisture barrier',door,['body'],g=>{
   patch(g,B.paint,(u,v)=>doorPoint(u,lerp(.300,.924,v),s,.012),42,26);
   for(const edge of [0,1])patch(g,B.paint,(u,v)=>doorPoint(edge,lerp(.300,.924,u),s,lerp(.002,.023,v)),32,8);
   for(const y of [.300,.924])patch(g,B.paint,(u,v)=>doorPoint(u,y,s,lerp(.002,.023,v)),40,8);
   patch(g,M.edge,(u,v)=>doorPoint(lerp(.06,.94,u),lerp(.335,.885,v),s,.018),34,24);
  },{page:'front_door_hinge_door_brake',behindTrim:true,direction:[0,0,-s*.23]});
  add(door+':door-card',side+' moulded door card and sweeping padded insert',door,['interior'],g=>{
   const panel=(u,v)=>{const y=lerp(.310,.919,v);return doorTrimPoint(u,y,s,.003*Math.sin(u*Math.PI)*Math.sin(v*Math.PI));};
   patch(g,M.plastic,panel,56,38);
   for(const end of [0,1])patch(g,M.plastic,(u,v)=>{
    const y=lerp(.310,.919,u),inner=doorTrimPoint(end,y,s),outer=doorPoint(end,y,s,.017);return inner.map((n,i)=>lerp(n,outer[i],v));
   },40,12);
   for(const y of [.310,.919])patch(g,M.plastic,(u,v)=>{
    const inner=doorTrimPoint(u,y,s),outer=doorPoint(u,y,s,.017);return inner.map((n,i)=>lerp(n,outer[i],v));
   },48,12);
   const oval=[];
   for(let i=0;i<64;i++){const a=i*Math.PI/32;oval.push([.466+.377*Math.cos(a),.713+.091*Math.sin(a)+.010*Math.cos(a)]);}
   doorMoulding(g,M.insert,s,oval,.009,.012,.003);
   bead(g,M.edge,t=>{const a=t*Math.PI*2;return doorTrimPoint(.466+.377*Math.cos(a),.713+.091*Math.sin(a)+.010*Math.cos(a),s,.020);},.001,64);
   bead(g,M.edge,t=>doorTrimPoint(.008+.984*t,.907,s,.003),.002,56);
  },{page:'door_trim_panel',cabin:true,direction:[0,.03,-s*.55]});
  add(door+':pull',side+' moulded upholstered armrest and recessed hand grip',door,['interior'],g=>{
   const outline=[[.115,.650],[.126,.627],[.168,.612],[.490,.615],[.685,.644],[.787,.685],[.832,.732],[.817,.757],[.793,.751],[.751,.709],[.662,.682],[.485,.658],[.173,.673],[.130,.665]];
   doorMoulding(g,M.leather,s,outline,.025,.048,.006);
   const recess=[[.641,.662],[.727,.686],[.764,.712],[.763,.722],[.730,.705],[.639,.683]];
   doorMoulding(g,M.edge,s,recess,.075,.003,0);
   bead(g,M.edge,t=>doorTrimPoint(lerp(.16,.65,t),.624+.023*t*t,s,.070),.0009,36);
  },{page:'door_trim_panel',cabin:true,direction:[0,.08,-s*.70]});
  add(door+':pocket',side+' twin lower moulded storage pockets',door,['interior'],g=>{
   for(const [left,right]of [[.110,.405],[.474,.864]]){
    const outline=[[left,.393],[left+.015,.368],[left+.048,.355],[right-.045,.355],[right-.010,.370],[right,.400],[right-.012,.420],[left+.030,.411]];
    doorMoulding(g,M.plastic,s,outline,.061,.010,.003);
    patch(g,M.plastic,(u,v)=>doorTrimPoint(lerp(left+.020,right-.012,u),.368,s,lerp(.010,.069,v)),32,14);
    for(const u of [left+.018,right-.013])patch(g,M.plastic,(v,w)=>doorTrimPoint(u,lerp(.373,.412,v),s,lerp(.009,.067,w)),18,12);
    bead(g,M.edge,t=>doorTrimPoint(lerp(left+.030,right-.014,t),.416,s,.067),.0022,32);
   }
  },{page:'door_trim_panel',cabin:true,direction:[0,-.04,-s*.74]});
  add(door+':latch-handle',side+' interior door release',door,['interior'],g=>{
   const p=doorTrimPoint(.755,.757,s,.025);box(g,[.110,.049,.014],p,M.edge,.009);
   rod(g,[p[0]-.035,p[1]+.008,p[2]-s*.012],[p[0]+.035,p[1]+.008,p[2]-s*.012],.006,M.plastic,16);
  },{page:'front_door_control_door_lock',cabin:true,direction:[.05,.12,-s*.55]});
  add(door+':speakers',side+' door speaker grilles',door,['interior','electrical'],g=>{
   for(const [u,y,r]of [[.927,.805,.025],[.915,.713,.048]]){
    const p=doorTrimPoint(u,y,s,.021);cylinder(g,r,.007,p,M.edge,'z',40);ring(g,r,r-.003,.003,[p[0],p[1],p[2]-s*.005],M.plastic,'z',40);
    for(let i=-5;i<=5;i++){const x=i*r/6,h=Math.sqrt(Math.max(0,r*r-x*x))*.85;rod(g,[p[0]+x,p[1]-h,p[2]-s*.005],[p[0]+x,p[1]+h,p[2]-s*.005],.00065,M.plastic,5);}
   }
  },{page:'door_trim_panel',cabin:true,direction:[.05,.04,-s*.64]});
  add(door+':regulator',side+' window regulator, motor and runners',door,['body','electrical'],g=>{
   for(const [a,b]of [[[.25,.39],[.75,.78]],[[.25,.78],[.75,.39]]])rod(g,doorPoint(a[0],a[1],s,.009),doorPoint(b[0],b[1],s,.009),.011,M.metal,16);
   const p=doorPoint(.46,.60,s,.005);cylinder(g,.044,.018,p,M.metal,'z',36);
   box(g,[.093,.050,.037],doorPoint(.39,.568,s,.006),M.edge,.008);
   for(const y of [.39,.78])rod(g,doorPoint(.22,y,s,.007),doorPoint(.78,y,s,.007),.008,M.metal,12);
  },{page:'door_window_lifting_mechanism',behindTrim:true,direction:[0,.04,-s*.35]});
  for(let i=0;i<10;i++)add(door+':trim-clip-'+(i+1),side+' door card clip '+(i+1),door+':door-card',['interior'],g=>{
   const u=i<5?.035:.965,y=lerp(.355,.865,(i%5)/4),p=doorTrimPoint(u,y,s,-.003);
   cylinder(g,.0035,.015,[p[0],p[1],p[2]+s*.008],M.white,'z',12);cylinder(g,.0065,.003,p,M.white,'z',16);
  },{page:'door_trim_panel',behindTrim:true,direction:[0,.04,-s*.85]});
  add('e36cabin:rear-side-trim-'+side,side+' rear quarter trim and padded armrest',cabin,['interior'],g=>{
   const point=(u,v)=>{const x=lerp(-1.47,-.651,u),y=lerp(carpetHeight(x,.713)-.004,.920,v);return[x,y,s*(.715-.012*Math.sin(u*Math.PI)*Math.sin(v*Math.PI))];};
   patch(g,M.plastic,point,44,32);
   patch(g,M.insert,(u,v)=>{const x=lerp(-1.363,-.710,u),y=lerp(.612,.798,v);return[x,y,s*(.697-.015*Math.sin(u*Math.PI)*Math.sin(v*Math.PI))];},36,24);
   patch(g,M.leather,(u,v)=>{const x=lerp(-1.32,-.735,u),y=.630+.020*smooth((u-.68)/.32);return[x,y+.022*Math.sin(v*Math.PI),s*lerp(.701,.648,v)];},40,18);
   patch(g,M.plastic,(u,v)=>{const x=lerp(-1.32,-.735,u);return[x,lerp(.597,.633,v),s*.650];},40,12);
   patch(g,M.plastic,(u,v)=>{const x=lerp(-1.47,-.651,u);return[x,.912+.010*Math.sin(v*Math.PI),s*lerp(.704,.747,v)];},44,14);
   for(const edge of [0,1])patch(g,M.plastic,(u,v)=>{const p=point(edge,u);p[2]+=s*v*.030;return p;},32,8);
  },{page:'lateral_trim_panel',cabin:true,direction:[-.15,.15,-s*.45]});
  add('e36cabin:front-belt-'+side,side+' front belt webbing, reel and upper guide',cabin,['interior'],g=>{
   box(g,[.046,.074,.064],pillarPoint(.330,s,.045),M.edge,.008);
   patch(g,M.edge,(u,v)=>{const y=lerp(.370,fit.bPillar.beltGuideHeight-.024,u),p=pillarPoint(y,s,.047);p[0]+=(v-.5)*.043;return p;},40,6);
   const tongue=pillarPoint(.748,s,.050);box(g,[.046,.035,.004],tongue,M.metal,.004);
   const slot=[tongue[0],tongue[1]-.004,tongue[2]-s*.003];box(g,[.026,.009,.002],slot,M.edge,.002);
  },{page:'safety_belt_front',cabin:true,direction:[-.08,.10,-s*.40]});
  add('e36cabin:grab-handle-'+side,side+' roof grab handle',cabin,['interior'],g=>{
   tube(g,[-.765,-.784,-.916,-.934].map((x,i)=>{const z=i===0||i===3?.49:.475;return[x,roofPoint(x,s*z)[1]-(i===0||i===3?.055:.073),s*z];}),.008,M.headliner,28);
  },{page:'headlining_handle',cabin:true,direction:[0,-.18,-s*.2]});
  add('e36cabin:visor-'+side,side+' sun visor and hinge',cabin,['interior'],g=>{
   const y=roofPoint(.01,s*.367)[1],f=placed(g,[.010,y-.064,s*.367],Math.PI/2);
   solid(f,rect(.303,.150,.022),.019,[0,0,0],M.headliner,.004);
   solid(f,rect(.142,.086,.009),.002,[-.010,.002,0],M.headliner,.0004);
   rod(g,[.01,roofPoint(.01,s*.505)[1]-.051,s*.505],[.01,y-.059,s*.440],.0035,M.metal,12);
  },{page:'sun_visors',cabin:true,direction:[.05,-.20,-s*.05]});
  add('e36cabin:sill-'+side,side+' door sill cover and carpet edge',cabin,['interior'],g=>{
   patch(g,M.plastic,(u,v)=>{const x=lerp(-.64,.56,u),z=s*lerp(.682,.748,v);return[x,.283+.008*Math.sin(v*Math.PI),z];},40,12);
  },{page:'cover_door_sill_wheel_arch',cabin:true,direction:[0,.24,-s*.18]});
  add('e36cabin:mat-'+side,side+' front floor mat',cabin,['interior'],g=>{
   const point=(u,v)=>{const x=lerp(-.168,.318,u),z=s*lerp(.246,.624,v);return[x,carpetHeight(x,z)+.006,z];};
   patch(g,M.carpet,point,34,24);
   for(const u of [0,1])bead(g,M.edge,v=>point(u,v),.0014,24);
   for(const v of [0,1])bead(g,M.edge,u=>point(u,v),.0014,34);
  },{page:'floor_mats_lock',cabin:true,direction:[-.06,.30,s*.1]});
 }
 add('e36cabin:headliner','Moulded headlining and sunroof surround',cabin,['interior'],g=>{
  const p=(x,z)=>[x,roofPoint(x,z)[1]-.050,z];
  for(const [xa,xb,za,zb]of [[-1.205,-.700,-.516,.516],[-.220,.136,-.516,.516],[-.700,-.220,-.516,-.385],[-.700,-.220,.385,.516]])
   patch(g,M.headliner,(u,v)=>p(lerp(xa,xb,u),lerp(za,zb,v)),36,32);
  for(const z of [-.385,.385]){
   patch(g,M.headliner,(u,v)=>{const x=lerp(-.700,-.220,u),zz=z+Math.sign(z)*.023*v,a=p(x,zz);a[1]-=.008*(1-smooth(v));return a;},36,12);
   bead(g,M.edge,t=>{const a=p(lerp(-.696,-.224,t),z);a[1]-=.007;return a;},.0013,36);
  }
  for(const x of [-.700,-.220])patch(g,M.headliner,(u,v)=>{const xx=x+(x<-.5?-1:1)*.023*v,a=p(xx,lerp(-.385,.385,u));a[1]-=.008*(1-smooth(v));return a;},48,12);
 },{page:'headlining_handle',cabin:true,direction:[0,-.35,0]});
 add('e36cabin:rear-bench','Contoured rear seat cushion',cabin,['interior'],g=>rearCushion(g,M.leather,M.edge),{page:'seat_rear_cushion_cover',cabin:true,direction:[0,.5,0]});
 for(const [side,s]of [['left',-1],['right',1]]){
  const root='e36cabin:rear-backrest-'+side;
  add(root,side+' folding rear seat backrest',cabin,['interior'],g=>rearBackrest(rearSeatFrame(g,s),M.leather,M.edge,rear.sections[side].halfWidth,M.carpet),{page:'seat_rear_cushion_cover',cabin:true,direction:[-.3,.52,s*.14]});
  add(root+':headrest',side+' rear head restraint',root,['interior'],g=>{
   const f=rearSeatFrame(g,s),headZ=rear.sections[side].headrestZ-rear.sections[side].centerZ;const h=placed(f,[.08,.509,headZ]);h.scale.set(.88,.80,.90);rearHeadrest(h,M.leather,M.edge);
   for(const z of [-.068,.068])cylinder(f,.0045,.085,[.08,.454,z+headZ],M.metal,'y',16);
  },{page:'rear_seat_head_restraint',cabin:true,direction:[-.1,.78,s*.14]});
  add(root+':hinges',side+' rear backrest hinge pins',root,['interior'],g=>{
   const f=rearSeatFrame(g,s);for(const sign of [-1,1])cylinder(f,.013,.026,[0,0,sign*(rear.sections[side].halfWidth-.028)],M.metal,'z',20);
  },{page:'seat_rear_cushion_cover',behindTrim:true,direction:[-.1,.22,s*.28]});
  add('e36cabin:rear-bolster-'+side,side+' fixed rear seat outer bolster',cabin,['interior'],g=>{
   const f=placed(g,[-1.432,.510,s*.651],radians(rear.reclineDegrees));
   solid(f,rect(.100,.432,.025),.105,[-.005,.216,0],M.leather,.012);
   bead(f,M.edge,t=>[.052,lerp(.031,.399,t),-s*.043],.001,36);
  },{page:'seat_rear_cushion_cover',cabin:true,direction:[-.18,.34,s*.30]});
  add('e36cabin:rear-belt-'+side,side+' rear seat belt and buckle',cabin,['interior'],g=>{
   patch(g,M.edge,(u,v)=>{const x=lerp(-1.566,-1.32,u),y=lerp(.952,.537,u);return[x,y,s*(.558+.043*(v-.5))];},28,6);
   box(g,[.030,.055,.029],[-1.245,.522,s*.17],M.edge,.005);box(g,[.026,.009,.025],[-1.245,.552,s*.17],M.red,.002);
  },{page:'safety_belt_rear',cabin:true,direction:[-.12,.15,-s*.20]});
 }
 add('e36cabin:parcel-shelf','Rear parcel shelf, speaker grilles and brake lamp',cabin,['interior'],g=>{
  box(g,[.276,.018,1.28],[-1.56,.943,0],M.carpet,.012);
  for(const z of [-.446,.446]){
   box(g,[.150,.007,.188],[-1.57,.956,z],M.edge,.014);
   for(let i=0;i<15;i++)box(g,[.129,.0015,.0014],[-1.57,.961,z-.078+i*.011],M.plastic,.0004);
  }
  box(g,[.116,.039,.197],[-1.632,.966,0],M.edge,.010);box(g,[.002,.017,.151],[-1.692,.974,0],M.red,.002);
 },{page:'roller_sun_blind_storage_shelf',cabin:true,direction:[-.15,.40,0]});
 add('e36cabin:interior-mirror','Interior rear-view mirror and windshield mount',cabin,['interior'],g=>{
  rod(g,[.274,1.209,0],[.190,1.160,0],.009,M.edge,16);
  solid(g,rect(.224,.065,.013),.024,[.177,1.160,0],M.plastic,.003);
  solid(g,rect(.207,.051,.010),.001,[.163,1.160,0],B.chrome,0);
 },{page:'interior_mirror',cabin:true,direction:[-.03,-.20,0]});
 add('e36cabin:ceiling-light','Front interior light and sunroof controls',cabin,['interior','electrical'],g=>{
  const y=roofPoint(.01,0)[1]-.057;box(g,[.112,.014,.138],[.01,y,0],M.headliner,.010);
  box(g,[.069,.004,.081],[.01,y-.010,0],M.white,.006);
  for(const z of [-.053,.053])box(g,[.021,.005,.018],[.01,y-.010,z],M.edge,.003);
 },{page:'headlining_handle',cabin:true,direction:[0,-.25,0]});
 buildCabinFittings(add,{cabin,cockpit,console,dashboardTop},M,B);
  const luggage=scope('luggage','Trunk, spare wheel and trim',['interior','body']);
  add('e36luggage:well','Spare wheel well and trunk floor',luggage,['body'],g=>{
    const well=placed(g,[-1.93,.390,0]);
    lathe(well,[[.338,.114],[.338,-.075],[.324,-.096],[.295,-.105],[0,-.105],[0,-.117],[.297,-.117],[.331,-.102],[.352,-.080],[.355,.114]],B.paint,'y',64);
    for(const s of [-1,1])box(g,[.755,.017,.30],[-1.855,.551,s*.501],M.carpet,.022);
    // A perimeter frame preserves the load-through opening behind the folding backrests.
    for(const z of [-.610,.610])box(g,[.036,.48,.040],[-1.48,.703,z],M.carpet,.009);
    for(const y of [.481,.933])box(g,[.036,.035,1.26],[-1.48,y,0],M.carpet,.009);
    box(g,[.275,.018,1.26],[-1.597,.925,0],M.carpet,.012);
  },{page:'floor_panel',cabin:true,direction:[0,-.60,0]});
  add('e36luggage:load-through-trim','Rounded load-through aperture and carpeted sill',luggage,['interior'],g=>{
    const outer=new CatmullRomCurve3(rect(1.26,.470,.090).map(([z,y])=>new Vector3(-1.455,y+.707,z)),true,'centripetal');
    const inner=new CatmullRomCurve3(rect(1.15,.370,.080).map(([z,y])=>new Vector3(-1.455,y+.727,z)),true,'centripetal');
    patch(g,M.carpet,(u,v)=>outer.getPoint(u%1).lerp(inner.getPoint(u%1),v).toArray(),96,14);
    patch(g,M.carpet,(u,v)=>{const p=inner.getPoint(u%1);p.x-=v*.030;return p.toArray();},96,10);
    bead(g,M.edge,u=>inner.getPoint(u%1).toArray(),.003,96);
    patch(g,M.carpet,(u,v)=>[lerp(-1.520,-1.425,u),lerp(.578,.505,smooth(u)),lerp(-.589,.589,v)],24,40);
  },{page:'trunk_trim_panel',cabin:true,direction:[-.12,.12,0]});
  add('e36luggage:rear-trim','Luggage-compartment rear closing trim',luggage,['interior'],g=>{
    const top=z=>trunkPoint(-2.155,z)[1]-.025;
    patch(g,M.carpet,(u,v)=>{const z=lerp(-.645,.645,u);return[-2.155,lerp(.552,top(z),v),z];},48,20);
    patch(g,M.carpet,(u,v)=>{const z=lerp(-.645,.645,u);return[lerp(-2.155,-2.170,v),top(z),z];},48,8);
  },{page:'trunk_trim_panel',cabin:true,direction:[-.30,.18,0]});
  for(const [side,s]of [['left',-1],['right',1]])add('e36luggage:side-trim-'+side,side+' luggage-compartment side carpet and access trim',luggage,['interior'],g=>{
    const top=x=>.665+.187*Math.exp(-(((x+1.50)/.25)**2)),inner=x=>.650-.175*Math.exp(-(((x+1.50)/.26)**2));
    patch(g,M.carpet,(u,v)=>{const x=lerp(-2.205,-1.42,u);return[x,lerp(.586,top(x),v),s*(lerp(.614,inner(x),v)+.018*Math.sin(v*Math.PI))];},56,22);
    patch(g,M.carpet,(u,v)=>{const x=lerp(-2.205,-1.42,u);return[x,top(x)+.009*Math.sin(v*Math.PI),s*lerp(inner(x),.704,v)];},56,18);
    bead(g,M.edge,u=>{const x=lerp(-2.205,-1.42,u);return[x,top(x)+.001,s*inner(x)];},.0018,56);
  },{page:'trunk_trim_panel',number:s<0?'51478119213':'51478119214',cabin:true,direction:[-.15,.25,s*.5]});
  for(const [side,s]of [['left',-1],['right',1]])add('e36luggage:side-trim-'+side+':rivet',side+' side-carpet expanding rivet · 8 mm','e36luggage:side-trim-'+side,['interior'],g=>{
    cylinder(g,.004,.017,[-1.94,.650,s*.654],M.edge,'z',24);cylinder(g,.009,.002,[-1.94,.650,s*.644],M.edge,'z',32);
  },{page:'trunk_trim_panel',number:'51471911992',direction:[-.15,.25,s*.65]});
  add('e36luggage:spare-wheel','Spare wheel and retaining screw',luggage,['body'],g=>{
    const spare=placed(g,[-1.93,.386,0]);
    lathe(spare,[[.1905,-.1025],[.287,-.1025],[.306,-.088],[.3135,-.060],[.3135,.060],[.306,.088],[.287,.1025],[.1905,.1025]],B.rubber,'y',64);
    lathe(spare,[[.185,-.094],[.194,-.094],[.194,-.078],[.181,-.070],[.171,-.035],[.171,.035],[.181,.070],[.194,.078],[.194,.094],[.185,.094]],M.metal,'y',64);
    ring(spare,.171,.042,.018,[0,.037,0],M.metal,'y',64);
    for(let i=0;i<5;i++){const a=i*Math.PI*2/5;cylinder(spare,.007,.022,[Math.cos(a)*.060,.053,Math.sin(a)*.060],M.edge,'y',16);}
    cylinder(g,.018,.110,[-1.93,.477,0],M.edge,'y',20);
  },{page:'spare_wheel',cabin:true,direction:[-.20,.85,0]});
  add('e36luggage:floor-cover','Trunk carpet and spare-wheel floor cover',luggage,['interior'],g=>{
    box(g,[.752,.017,1.228],[-1.885,.578,0],M.carpet,.015);box(g,[.035,.005,.120],[-2.16,.589,0],M.edge,.006);
  },{page:'trunk_trim_panel',cabin:true,direction:[-.1,1,0]});
  add('e36luggage:battery','Trunk-mounted battery and hold-down',luggage,['electrical'],g=>{
    box(g,[.240,.188,.170],[-1.92,.651,.543],M.edge,.010);for(const x of [-2.00,-1.84])cylinder(g,.008,.016,[x,.755,.543],M.metal,'y',16);
    tube(g,[[-2,.75,.543],[-2.10,.73,.615],[-2.18,.66,.638]],.006,M.red);box(g,[.260,.013,.020],[-1.92,.757,.543],M.metal,.002);
  },{page:'battery',behindTrim:true,direction:[-.1,.45,.15]});
}

import {patch,bead,lerp} from '../geometry/vehicle-surfaces.mjs';
import {box,cylinder,tube,ring} from '../geometry/525i-visual-details.mjs';
import {fit,pillarPoint,carpetHeight,rod,solid,rect,placed,columnPoint} from './e36-cabin-surfaces.mjs';
import {roofPoint} from './e36-325i-body.mjs';
import {addBolt} from './e36-fasteners.mjs';
import {nativeCockpitPart} from '../geometry/native-cockpit-parts.mjs';
import {cockpit as cockpitFit,clusterPoint,stackPoint} from './e36-cockpit-shape.mjs';
import seatConsole from '../../data/digital-twin/e36-325i-seat-console.json' with {type:'json'};

export function buildCabinFittings(add,{cabin,cockpit,console,dashboardTop},M,B){
 const fastener=(id,name,parent,at,page,axis='x',radius=.003)=>add(id,name,parent,['interior'],g=>{
  cylinder(g,radius,.006,at,M.metal,axis,12);
  const p=[...at],dimension={x:0,y:1,z:2}[axis];p[dimension]-=.0035;
  const dimensions=[radius*1.4,.0007,.0007];if(axis==='y'){dimensions[0]=radius*1.4;dimensions[1]=.0007;}
  box(g,dimensions,p,M.edge,0);
 },{page,behindTrim:true,direction:[-.15,.12,.12]});
 add('e36cabin:grab-handle-front-right','Front passenger roof grab handle',cabin,['interior'],g=>{
  tube(g,[-.13,-.15,-.28,-.30].map((x,i)=>{const z=i===0||i===3?.49:.475;return[x,roofPoint(x,z)[1]-(i===0||i===3?.055:.073),z];}),.008,M.headliner,28);
 },{page:'headlining_handle',cabin:true,direction:[0,-.18,-.2]});
 for(const [handle,side,xs]of [['left',-1,[-.765,-.934]],['right',1,[-.765,-.934]],['front-right',1,[-.13,-.30]]]){
  const parent='e36cabin:grab-handle-'+handle;
  for(const [i,x]of xs.entries()){
   const z=side*.49,y=roofPoint(x,z)[1];
   add(parent+':mount-'+(i+1),'Grab-handle mounting foot '+(i+1),parent,['interior'],g=>box(g,[.029,.012,.024],[x,y-.051,z],M.headliner,.004),{page:'headlining_handle',behindTrim:true,direction:[0,-.15,-side*.10]});
   add(parent+':cap-'+(i+1),'Grab-handle screw cover '+(i+1),parent,['interior'],g=>box(g,[.031,.006,.026],[x,y-.060,z],M.headliner,.003),{page:'headlining_handle',cabin:true,direction:[0,-.26,-side*.10]});
   add(parent+':screw-'+(i+1),'Grab-handle ST4.8×13 retaining screw '+(i+1),parent,['interior'],g=>{
    cylinder(g,.0024,.013,[x,y-.049,z],M.metal,'y',16);
    cylinder(g,.0045,.0025,[x,y-.056,z],M.metal,'y',20);
    for(const d of [[.005,.0007,.0008],[.0008,.0007,.005]])box(g,d,[x,y-.0575,z],M.edge,0);
   },{page:'headlining_handle',behindTrim:true,direction:[0,-.21,-side*.10]});
  }
 }
 for(const [side,s]of [['left',-1],['right',1]]){
  const post='e36cabin:b-pillar-'+side;
  add(post,side+' B-pillar reinforcement',cabin,['body','interior'],g=>{
   for(const depth of [.002,.018])patch(g,B.paint,(u,v)=>{const y=lerp(.28,1.308,u),p=pillarPoint(y,s,depth);p[0]+=(v-.5)*fit.bPillar.width;return p;},48,12);
   for(const edge of [-1,1])patch(g,B.paint,(u,v)=>{const y=lerp(.28,1.308,u),p=pillarPoint(y,s,lerp(.002,.018,v));p[0]+=edge*fit.bPillar.width/2;return p;},48,6);
  },{page:'single_components_for_body_side_frame',behindTrim:true,direction:[-.10,.10,s*.20]});
  add(post+':trim',side+' upper and lower B-pillar trim',post,['interior'],g=>{
   for(const [low,high,material]of [[.29,.907,M.plastic],[.908,1.307,M.headliner]]){
    patch(g,material,(u,v)=>{const y=lerp(low,high,u),p=pillarPoint(y,s,.025+.003*Math.sin(v*Math.PI));p[0]+=(v-.5)*(fit.bPillar.width+.004);return p;},36,20);
    for(const edge of [-1,1])patch(g,material,(u,v)=>{const y=lerp(low,high,u),p=pillarPoint(y,s,lerp(.002,.025,v));p[0]+=edge*(fit.bPillar.width+.004)/2;return p;},36,12);
   }
   for(const edge of [-1,1])bead(g,M.edge,u=>{const y=lerp(.29,1.308,u),p=pillarPoint(y,s,.024);p[0]+=edge*fit.bPillar.width/2;return p;},.002,56);
   bead(g,M.edge,u=>{const p=pillarPoint(.907,s,.029);p[0]+=(u-.5)*fit.bPillar.width;return p;},.0011,16);
  },{page:'cover_door_sill_wheel_arch',cabin:true,direction:[-.08,.05,-s*.26]});
  for(let i=0;i<4;i++){
   const p=pillarPoint(.40+i*.280,s,.020);p[0]+=(i%2?1:-1)*.030;
   fastener(post+':clip-'+(i+1),side+' pillar trim retaining clip '+(i+1),post+':trim',p,'cover_door_sill_wheel_arch','z',.004);
  }
  add('e36cabin:belt-guide-'+side,side+' shoulder-belt guide and pillar mounting bolt',post+':trim',['interior'],g=>{
   const p=pillarPoint(fit.bPillar.beltGuideHeight,s,.0295);
   cylinder(g,.014,.009,p,M.metal,'z',24);
   const f=placed(g,[p[0],p[1]-.012,p[2]-s*.008]);f.rotation.y=Math.PI/2;
   solid(f,rect(.053,.041,.012),.009,[0,0,0],M.plastic,.002);
   const y=p[1]-.024,z=p[2]-s*.016;
   rod(g,[p[0]-.021,y,z],[p[0]+.021,y,z],.005,M.edge,16);
  },{page:'safety_belt_front',cabin:true,direction:[-.10,.04,-s*.40]});
  for(let i=0;i<6;i++)fastener('e36cabin:sill-'+side+':clip-'+(i+1),side+' sill-cover clip '+(i+1),'e36cabin:sill-'+side,[lerp(-.56,.48,i/5),.282,s*.713],'cover_door_sill_wheel_arch','y',.004);
  add('e36cabin:toe-trim-'+side,side+' footwell side trim and dashboard closing panel',cockpit,['interior'],g=>{
   patch(g,M.plastic,(u,v)=>{const x=lerp(.39,.635,u),z=s*lerp(.618,.707,v);return[x,carpetHeight(x,z)+.008,z];},24,16);
   const z=s*.709;
   patch(g,M.plastic,(u,v)=>{const x=lerp(.29,.680,u);return[x,lerp(carpetHeight(x,z),.552,v),z];},32,22);
  },{page:'trim_panel_leg_room',cabin:true,direction:[-.08,-.10,-s*.25]});
  for(let i=0;i<2;i++)fastener('e36cabin:toe-trim-'+side+':screw-'+(i+1),side+' footwell trim screw '+(i+1),'e36cabin:toe-trim-'+side,[.32+i*.245,.493,s*.704],'trim_panel_leg_room','z');
  for(let i=0;i<2;i++)add('e36cabin:mat-'+side+':lock-'+(i+1),side+' floor mat retaining lock '+(i+1),'e36cabin:mat-'+side,['interior'],g=>{
   const x=-.120,z=s*.435+(i?-.135:.135),y=carpetHeight(x,z)+.010;
   cylinder(g,.009,.006,[x,y,z],M.edge,'y',24);
   box(g,[.009,.001,.001],[x,y+.003,z],M.plastic,0);
  },{page:'floor_mats_lock',cabin:true,direction:[0,.15,-s*.10]});
  add('e36cabin:rear-mat-'+side,side+' rear footwell carpet mat',cabin,['interior'],g=>{
   patch(g,M.carpet,(u,v)=>{const x=lerp(-1.02,-.60,u),z=s*lerp(.21,.66,v);return[x,carpetHeight(x,z)+.006,z];},30,20);
   for(const z of [.21,.66])bead(g,M.edge,t=>{const x=lerp(-1.02,-.60,t);return[x,carpetHeight(x,s*z)+.007,s*z];},.0014,30);
  },{page:'floor_covering',cabin:true,direction:[-.03,.20,-s*.15]});
  add('e36cabin:rear-footwell-duct-'+side,side+' under-seat rear footwell air outlet',cabin,['interior'],g=>{
   box(g,[.19,.022,.094],[-.50,.269,s*.380],M.edge,.004);
   for(let i=0;i<5;i++)box(g,[.003,.014,.003],[-.597,.271,s*.380-.033+i*.0165],M.plastic,.0005);
  },{page:'air_ducts',cabin:true,direction:[-.12,.05,-s*.18]});
  const vent=s<0?'e36cabin:dashboard-vents':'e36cabin:dashboard-vent-right';
  for(let i=0;i<2;i++)add(vent+':'+side+'-clip-'+(i+1),side+' outer air-outlet retaining tab '+(i+1),vent,['interior'],g=>box(g,[.032,.010,.018],[.305,.737+i*.045,s<0?-.646:.632],M.edge,.002),{page:'air_ducts',behindTrim:true,direction:[.13,.06,s*.10]});
 }
 for(let i=0;i<6;i++)fastener('e36cabin:glovebox:mount-'+(i+1),'Glove-box housing screw '+(i+1),'e36cabin:glovebox-liner',[.317,i<3?.714:.566,.247+(i%3)*.180],'glove_box');
 for(const [index,z]of [[1,.255],[2,.600]]){
  add('e36cabin:glovebox:hinge-'+index,'Glove-box hinge '+index,'e36cabin:glovebox',['interior'],g=>{
   cylinder(g,.007,.045,[.333,.568,z],M.metal,'z',20);
   box(g,[.028,.006,.035],[.321,.573,z],M.plastic,.002);
  },{page:'glove_box',cabin:true,direction:[-.04,-.15,.12]});
 }
 add('e36cabin:glovebox:latch','Glove-box lock and latch','e36cabin:glovebox',['interior'],g=>{
  box(g,[.025,.023,.046],[.315,.703,.444],M.edge,.004);
  cylinder(g,.006,.012,[.321,.713,.444],M.metal,'y',16);
 },{page:'glove_box',behindTrim:true,direction:[-.1,.15,.12]});
 add('e36cabin:pedal-carrier','Clutch and brake pedal carrier',cockpit,['interior'],g=>{
  nativeCockpitPart(g,'pedal-carrier',M.metal);
 },{page:'pedals_supporting_bracket_clutch_pedal',behindTrim:true,direction:[-.18,-.15,-.08]});
 for(const [side,z]of [['clutch',cockpitFit.pedals.clutchZ*.001],['brake',cockpitFit.pedals.brakeZ*.001]]){
  const page='pedals_supporting_bracket_'+side+'_pedal',parent='e36cabin:pedal-carrier';
  add('e36cabin:pedal-'+side+':pivot',side+' pedal pivot pin',parent,['interior'],g=>{
   cylinder(g,.006,.076,[.546,.548,z],M.metal,'z',24);
   cylinder(g,.009,.003,[.546,.548,z-.039],M.metal,'z',24);
  },{page,behindTrim:true,direction:[0,-.04,-.14]});
  for(const [i,dz]of [[1,-.017],[2,.017]])add('e36cabin:pedal-'+side+':bushing-'+i,side+' pedal pivot bushing '+i,parent,['interior'],g=>{
   ring(g,.010,.006,.026,[.546,.548,z+dz],M.edge,'z',24);
  },{page,behindTrim:true,direction:[0,-.03,Math.sign(dz)*.17]});
  add('e36cabin:pedal-'+side+':retainer',side+' pedal pivot retaining clip',parent,['interior'],g=>{
   ring(g,.009,.0055,.0015,[.546,.548,z+.038],M.metal,'z',24);
  },{page,behindTrim:true,direction:[0,0,.22]});
  for(let i=0;i<2;i++)add('e36cabin:pedal-carrier:'+side+'-bolt-'+(i+1),side+' pedal-carrier mounting bolt '+(i+1),parent,['interior'],g=>{
   const at=[.654,.574,z+(i?.026:-.026)];cylinder(g,.004,.021,at,M.metal,'x',16);
   cylinder(g,.007,.004,[.645,at[1],at[2]],M.metal,'x',6);
  },{page,behindTrim:true,direction:[-.16,0,0]});
 }
 add('e36cabin:column-bracket','Steering-column dashboard bracket',cockpit,['interior','steering'],g=>{
  const p=columnPoint(.286,0,.027);
  box(g,[.072,.018,.184],p,M.metal,.005);
  for(const dz of [-.074,.074])box(g,[.036,.072,.018],[p[0],p[1]+.025,p[2]+dz],M.metal,.004);
 },{page:'fixed_steering_column_tube',behindTrim:true,direction:[.12,.14,-.08]});
 for(let i=0;i<2;i++)addBolt(add,'e36cabin:column-bracket:bolt-'+(i+1),'Steering-column M8×25 fracture bolt '+(i+1),'e36cabin:column-bracket',['interior','steering'],columnPoint(.286,i?.074:-.074,.018),'y',{machined:M.metal,iron:M.edge},{page:'fixed_steering_column_tube',number:'32311160255',diameter:.008,length:.025,drive:'sheared',behindTrim:true});
 for(let i=0;i<3;i++)add('e36cabin:column-trim-clip-'+(i+1),'Steering-column shell retaining clamp '+(i+1),'e36cabin:steering-column',['interior','steering'],g=>{
  const f=placed(g,columnPoint(.183),fit.steeringWheel.tiltDegrees*Math.PI/180),x=-.085+i*.085,z=i%2?-.053:.053;
  tube(f,[[x-.006,.002,z],[x-.006,-.004,z-.004],[x+.006,-.004,z-.004],[x+.006,.002,z]],.0013,M.metal,12);
 },{page:'fixed_steering_column_tube',number:'51131885399',behindTrim:true,direction:[-.06,-.12,i%2?-.15:.15]});
 add('e36cabin:steering-slip-ring','Four-pole steering-wheel slip ring','e36cabin:steering-wheel',['interior','steering','electrical'],g=>{
  const f=placed(g,fit.steeringWheel.center,fit.steeringWheel.tiltDegrees*Math.PI/180);
  cylinder(f,.044,.014,[.047,0,0],M.edge,'x',48);
  for(const r of [.025,.032,.039])tube(f,Array.from({length:49},(_,i)=>[.057,Math.cos(i*Math.PI/24)*r,Math.sin(i*Math.PI/24)*r]),.0012,M.metal,48);
 },{page:'steering_wheel_airbag',number:'32341162111',behindTrim:true,direction:[-.18,.08,.12]});
 for(const [side,s]of [['left',-1],['right',1]])addBolt((id,name,parent,systems,draw,options)=>add(id,name,parent,systems,g=>draw(placed(g,fit.steeringWheel.center,fit.steeringWheel.tiltDegrees*Math.PI/180)),options),'e36cabin:steering-airbag:screw-'+side,'Airbag retaining Torx screw M6×15 · '+side,'e36cabin:steering-wheel',['interior','steering'],[.047,0,s*.080],'x',{machined:M.metal,iron:M.edge},{page:'steering_wheel_airbag',number:'32341097110',diameter:.006,length:.015,drive:'torx',behindTrim:true,direction:[.22,.05,s*.10]});
 for(let i=0;i<2;i++)fastener('e36cabin:instruments:mount-'+(i+1),'Instrument-cluster mounting screw '+(i+1),'e36cabin:instruments',clusterPoint([.024,.074,-.160+i*.320]),'instrument_cluster');
 const mounts=seatConsole.parts.filter(part=>part.mounts).flatMap(part=>part.mounts);
 for(const [i,mount]of mounts.entries())add('e36cabin:console:mount-'+(i+1),'Centre-console mounting screw '+(i+1),'e36cabin:console',['interior'],g=>{
  const [x,y,z]=[mount.x,mount.y,mount.z].map(n=>n*.001);
  cylinder(g,.0017,.016,[x,y-.005,z],M.metal,'y',16);cylinder(g,.0032,.002,[x,y+.004,z],M.metal,'y',20);
  box(g,[.003,.0007,.0006],[x,y+.0052,z],M.edge,0);
 },{page:'centre_console',behindTrim:true,direction:[0,.16,0]});
 for(const [i,z]of [[1,.256],[2,.632]])fastener('e36cabin:undertray-right:mount-'+i,'Passenger closing-panel screw '+i,'e36cabin:undertray-right',[.330,.535,z],'trim_panel_leg_room','y');
 add('e36cabin:rear-console','Rear console closing panel and ashtray',console,['interior'],g=>{
  patch(g,M.plastic,(u,v)=>[-.646+.010*Math.sin(v*Math.PI),lerp(.281,.395,v),lerp(-.096,.096,u)],26,18);
  const f=placed(g,[-.649,.352,0]);f.rotation.y=Math.PI;
  solid(f,rect(.118,.052,.006),.012,[0,0,0],M.edge,.001);
  rod(g,[-.658,.370,-.035],[-.658,.370,.035],.002,M.plastic,12);
 },{page:'rear_centre_console',cabin:true,direction:[-.25,.08,0]});
 const ducts=[['left',-.676],['right',.632],['passenger-inner',.256],['centre',.028]];
 for(const [side,z]of ducts)add('e36cabin:duct-'+side,side+' dashboard air duct and outlet seal',cockpit,['interior'],g=>{
  const mouth=side==='centre'?stackPoint(.765):[.336,.768,z];
  if(side==='centre'){mouth[0]+=.044;mouth[1]-=.022;}else if(side==='left')mouth[1]=.751;
  const points=[[.520,.710,z*.55],[.442,.741,z*.80],[mouth[0]+.008,mouth[1],mouth[2]]];
  tube(g,points,side==='centre'?.040:.027,M.edge,36);
  box(g,[.016,.071,side==='centre'?.250:.080],mouth,M.edge,.004);
 },{page:'air_ducts',behindTrim:true,direction:[.18,.10,z<0?-.12:.12]});
 add('e36cabin:demister','Windshield demister outlets',cockpit,['interior'],g=>{
  for(const s of [-1,1])for(let i=0;i<7;i++){const z=s*(.18+i*.025);box(g,[.032,.002,.003],[.719,dashboardTop(.719,z)+.001,z],M.edge,.0007);}
 },{page:'air_ducts',cabin:true,direction:[.05,.24,0]});
}

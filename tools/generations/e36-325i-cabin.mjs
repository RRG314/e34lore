import {MeshStandardMaterial,MeshPhysicalMaterial,DoubleSide,CatmullRomCurve3,Vector3} from 'three';
import {patch,bead,lerp,smooth} from '../geometry/vehicle-surfaces.mjs';
import {box,cylinder,ring,tube,lathe} from '../geometry/525i-visual-details.mjs';
import {bodyMaterials as B,sideWidth,roofPoint,windshieldBase} from './e36-325i-body.mjs';
import {fit,radians,placed,rod,solid,rect,torus,text,doorPoint,doorTrace,pillarPoint,carpetHeight,frontCushion,frontBackrest,headrest,rearCushion,rearBackrest} from './e36-cabin-surfaces.mjs';
import {buildCabinFittings} from './e36-cabin-fittings.mjs';

const M={
 plastic:new MeshStandardMaterial({name:'E36_Textured_Dashboard',color:0x222426,roughness:.66}),
 edge:new MeshStandardMaterial({name:'E36_Trim_Black',color:0x111314,roughness:.71}),
 leather:new MeshPhysicalMaterial({name:'E36_Montana_Leather',color:0x222526,roughness:.45,clearcoat:.08,clearcoatRoughness:.50}),
 insert:new MeshStandardMaterial({name:'E36_Leather_Center_Panels',color:0x242729,roughness:.55}),
 carpet:new MeshStandardMaterial({name:'E36_Moulded_Carpet',color:0x282b2d,roughness:1}),
 headliner:new MeshStandardMaterial({name:'E36_Headlining',color:0x696c6a,roughness:1}),
 metal:new MeshStandardMaterial({name:'E36_Zinc_Fasteners',color:0x8a9297,metalness:.84,roughness:.37}),
 white:new MeshStandardMaterial({name:'E36_Instrument_Markings',color:0xd7d9d5,roughness:.65}),
 red:new MeshStandardMaterial({name:'E36_Red_Controls',color:0x9f2119,roughness:.54}),
 blue:new MeshStandardMaterial({name:'E36_Blue_Controls',color:0x26537f,roughness:.5}),
 amber:new MeshStandardMaterial({name:'E36_Amber_Display',color:0xb86f21,roughness:.65}),
 lens:new MeshPhysicalMaterial({name:'E36_Gauge_Lenses',color:0xc2cccb,roughness:.12,transparent:true,opacity:.10,depthWrite:false}),
};
for(const material of Object.values(M))material.side=DoubleSide;
const seat=fit.frontSeat,rear=fit.rearSeat,wheel=fit.steeringWheel;
const stackX=y=>.122+.171*smooth((y-.425)/.405);
const stackPoint=(y,z=0)=>[stackX(y)-.11*z,y,z+.035];
function stackFrame(g,y){const f=placed(g,stackPoint(y));f.rotation.y=-.11;return f;}
function screw(g,at,axis='y',size=.004){cylinder(g,size,.008,at,M.metal,axis,6);}
function dial(g,at,radius,range,units){
 cylinder(g,radius,.004,at,M.edge,'x',64);
 ring(g,radius,radius-.001,.002,[at[0]-.003,at[1],at[2]],M.white,'x',64);
 const start=-Math.PI*.73,end=Math.PI*.73;
 for(let i=0;i<=range*5;i++){
  const a=lerp(start,end,i/(range*5)),major=i%5===0,r=radius*(major?.75:.86);
  rod(g,[at[0]-.005,at[1]+Math.cos(a)*r,at[2]+Math.sin(a)*r],[at[0]-.005,at[1]+Math.cos(a)*radius*.94,at[2]+Math.sin(a)*radius*.94],major?.0007:.0004,M.white,5);
 }
 for(let i=0;i<=range;i++){
  const a=lerp(start,end,i/range),value=units==='MPH'?String(i*20):String(i);
  text(g,value,[at[0]-.006,at[1]+Math.cos(a)*radius*.57,at[2]+Math.sin(a)*radius*.57],radius*.13,M.white);
 }
 const angle=-1.55;
 rod(g,[at[0]-.007,at[1],at[2]],[at[0]-.007,at[1]+Math.cos(angle)*radius*.77,at[2]+Math.sin(angle)*radius*.77],.0008,M.red);
 cylinder(g,.003,.003,[at[0]-.008,at[1],at[2]],M.edge,'x',16);
 text(g,units,[at[0]-.006,at[1]-radius*.36,at[2]],radius*.10,M.white);
}
function frontSeatFrame(g,side){return placed(g,[seat.backPivot[0],seat.backPivot[1],side*seat.lateral],radians(seat.reclineDegrees));}
function rearSeatFrame(g,side){return placed(g,[rear.pivotX,rear.pivotY,side*rear.lateral],radians(rear.reclineDegrees));}
function dashboardTop(x,z){
 const base=windshieldBase(z),t=Math.max(0,Math.min(1,(x-.275)/(base[0]-.012-.275))),w=lerp(.756,.700,t);
 const pod=.050*Math.exp(-(((z+.385)/.225)**6))*(1-smooth((t-.17)/.55));
 return lerp(.806,base[1]-.010,smooth(t))+pod-.021*(1-t)*(Math.abs(z)/w)**6;
}
function dashboardSurface(u,v){const z=lerp(-lerp(.756,.700,u),lerp(.756,.700,u),v),x=lerp(.275,windshieldBase(z)[0]-.012,u);return[x,dashboardTop(x,z),z];}
function vent(g,at,width,height){
 solid(g,rect(width,height,.010),.014,at,M.edge,.001);
 for(let i=0;i<7;i++){
  const y=at[1]-height*.38+i*height*.76/6;
  box(g,[.010,.003,width-.014],[at[0]-.010,y,at[2]],M.plastic,.001);
 }
 box(g,[.006,height-.009,.006],[at[0]-.014,at[1],at[2]-width*.17],M.edge,.002);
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
  for(const s of [-1,1]){
   patch(g,M.carpet,(u,v)=>{const x=lerp(-1.50,.635,u),z=s*lerp(.178,.735,v);return[x,carpetHeight(x,z),z];},88,26);
   patch(g,M.carpet,(u,v)=>{const x=lerp(-.65,.635,u),y=lerp(.25,.535,v);return[x,y,s*(sideWidth(x,y)-.060)];},36,18);
  }
  patch(g,M.carpet,(u,v)=>{const a=v*Math.PI;return[lerp(-1.45,.665,u),.245+.146*Math.sin(a),.180*Math.cos(a)];},44,28);
  patch(g,M.carpet,(u,v)=>[.635,lerp(.239,.670,u),lerp(-.730,.730,v)],24,32);
 },{page:'floor_covering',cabin:true,direction:[0,.45,0]});
 add('e36cabin:dashboard','Dashboard shell and instrument binnacle',cockpit,['interior'],g=>{
  patch(g,M.plastic,dashboardSurface,56,54);
  // The fascia is continuous around, rather than across, the glove-box opening.
  for(const [left,right,bottom]of [[-.756,-.155,.690],[-.155,-.106,.735],[-.106,.176,.805],[.176,.197,.735],[.197,.660,.735],[.660,.756,.560]]){
   patch(g,M.plastic,(u,v)=>{const z=lerp(left,right,u),x=.275+.028*smooth((z+.15)/.8);return[x-.012*Math.sin(v*Math.PI),lerp(bottom,dashboardTop(x,z),v),z];},28,18);
  }
  for(const s of [-1,1])patch(g,M.plastic,(u,v)=>{const[x,y,z]=dashboardSurface(u,s<0?0:1);return[x,lerp(.565,y,v),z];},36,16);
  patch(g,M.edge,(u,v)=>{const z=lerp(-.586,-.182,u),a=u*Math.PI;return[lerp(.258,.490,v),.777+.107*Math.sin(a),z];},44,22);
 },{page:'instrument_panel',cabin:true,direction:[.04,.66,0]});
 add('e36cabin:instruments','Instrument cluster and gauge lenses',cockpit,['interior'],g=>{
  solid(g,[[-.203,-.072],[-.203,.012],[-.160,.067],[-.075,.084],[.075,.084],[.160,.067],[.203,.012],[.203,-.072]],.026,[.263,.778,-.385],M.edge,.001);
  dial(g,[.246,.790,-.455],.053,8,'MPH');dial(g,[.246,.790,-.315],.053,7,'X1000');
  for(const [z,label]of [[-.553,'F'],[-.216,'C']]){
   dial(g,[.246,.777,z],.027,2,label);
  }
  solid(g,rect(.074,.014,.002),.002,[.240,.751,-.455],M.edge);
  text(g,'083254',[.238,.751,-.455],.008,M.amber);
  for(let i=0;i<12;i++)box(g,[.002,.005,.007],[.240,.716,-.555+i*.029],i===3?M.red:M.edge,.001);
  solid(g,[[-.200,-.070],[-.200,.012],[-.158,.065],[-.075,.082],[.075,.082],[.158,.065],[.200,.012],[.200,-.070]],.001,[.235,.778,-.385],M.lens,0);
 },{page:'instrument_cluster',cabin:true,direction:[-.20,.18,-.15]});
 add('e36cabin:knee-panel','Driver knee bolster and lower dashboard trim',cockpit,['interior'],g=>{
  patch(g,M.plastic,(u,v)=>{const z=lerp(-.748,-.157,u),y=lerp(.515,.705,v);return[.285-.026*Math.sin(v*Math.PI),y,z];},32,22);
  patch(g,M.plastic,(u,v)=>[lerp(.285,.623,u),.515,lerp(-.748,-.157,v)],28,22);
  solid(g,rect(.095,.030,.005),.012,[.263,.580,-.661],M.edge);
 },{page:'trim_panel_leg_room',cabin:true,direction:[-.22,-.16,-.1]});
 add('e36cabin:steering-column','Steering-column shaft and support tube',cockpit,['interior','steering'],g=>{
  rod(g,[.110,.740,-.385],[.540,.562,-.385],.013,M.metal,24);
  rod(g,[.155,.721,-.385],[.397,.620,-.385],.023,M.metal,32);
 },{page:'fixed_steering_column_tube',behindTrim:true,direction:[.05,-.24,0]});
 for(const [part,s,number]of [['upper',1,'32311093251'],['lower',-1,'32311093274']])add('e36cabin:column-trim-'+part,part+' steering-column trim shell','e36cabin:steering-column',['interior','steering'],g=>{
  const shell=placed(g,[.225,.691,-.385],radians(-23));
  for(const depth of [0,.003])patch(shell,M.plastic,(u,v)=>{const x=lerp(-.122,.122,u),a=v*Math.PI,w=.055+.005*Math.sin(u*Math.PI),h=.046+.005*Math.sin(u*Math.PI);return[x,s*Math.sin(a)*(h-depth),Math.cos(a)*(w-depth)];},36,28);
  for(const edge of [-1,1])patch(shell,M.plastic,(u,v)=>{const a=u*Math.PI,w=.055,h=.046;return[edge*.122,s*Math.sin(a)*(h-v*.003),Math.cos(a)*(w-v*.003)];},28,4);
  for(const z of [-.055,.055])bead(shell,M.edge,t=>[lerp(-.122,.122,t),s*.0005,z],.0007,32);
 },{page:'fixed_steering_column_tube',number,cabin:true,direction:[0,s*.22,0]});
 add('e36cabin:column-lock','Steering lock and ignition cylinder','e36cabin:steering-column',['interior','steering'],g=>{
  box(g,[.050,.043,.030],[.253,.687,-.327],M.metal,.008);
  cylinder(g,.024,.026,[.253,.687,-.307],M.edge,'z',32);
  cylinder(g,.017,.004,[.253,.687,-.292],M.metal,'z',32);
  box(g,[.013,.002,.002],[.253,.687,-.289],M.edge,0);
 },{page:'steering_lock_ignition_switch',cabin:true,direction:[.05,-.12,.22]});
 add('e36cabin:steering-wheel','Four-spoke leather steering wheel',cockpit,['interior','steering'],g=>{
  const w=placed(g,wheel.center,radians(wheel.tiltDegrees));
  torus(w,wheel.outerRadius-wheel.rimRadius,wheel.rimRadius,[0,0,0],M.leather);
  for(const s of [-1,1]){
   solid(w,[[s*.048,.046],[s*.144,.073],[s*.166,.058],[s*.153,.021],[s*.060,.007]],.026,[0,0,0],M.plastic,.003);
   solid(w,[[s*.046,-.028],[s*.089,-.160],[s*.119,-.136],[s*.085,-.014]],.028,[0,0,0],M.plastic,.003);
  }
  cylinder(w,.040,.053,[.014,0,0],M.metal,'x',32);
  for(const s of [-1,1])bead(w,M.edge,t=>[.005+Math.cos(t*Math.PI*2)*.008,Math.cos(t*Math.PI*2)*.171,s*.001+Math.sin(t*Math.PI*2)*.171],.0006,80);
 },{page:'steering_wheel_airbag',cabin:true,direction:[-.33,.12,-.08]});
 add('e36cabin:steering-airbag','Driver airbag and horn pad','e36cabin:steering-wheel',['interior','steering'],g=>{
  const w=placed(g,wheel.center,radians(wheel.tiltDegrees));
  solid(w,[[-.069,.076],[.069,.076],[.093,.030],[.079,-.047],[.052,-.077],[-.052,-.077],[-.079,-.047],[-.093,.030]],.037,[-.023,0,0],M.plastic,.010);
  text(w,'AIRBAG',[-.054,-.050,0],.0045,M.edge);
  cylinder(w,.021,.0025,[-.055,.023,0],M.metal,'x',40);cylinder(w,.019,.003,[-.057,.023,0],M.edge,'x',40);
  for(let quadrant=0;quadrant<4;quadrant++)patch(w,quadrant%2?M.blue:M.white,(u,v)=>{const a=(quadrant+u)*Math.PI/2,r=.0135*v;return[-.059,.023+Math.sin(a)*r,Math.cos(a)*r];},12,5);
  text(w,'BMW',[-.059,.039,0],.0047,M.white);
 },{page:'steering_wheel_airbag',cabin:true,direction:[-.61,.10,-.07]});
 for(const s of [-1,1])add('e36cabin:column-stalk-'+(s<0?'left':'right'),s<0?'Turn signal and high-beam stalk':'Wiper and washer stalk','e36cabin:steering-column',['interior','steering'],g=>{
  rod(g,[.200,.716,-.385+s*.047],[.156,.734,-.385+s*.159],.005,M.edge,12);
  solid(g,rect(.047,.023,.005),.028,[.149,.737,-.385+s*.163],M.edge,.001);
  text(g,s<0?'L R':'I II',[.131,.740,-.385+s*.163],.003,M.white);
 },{page:'steering_column_switch',cabin:true,direction:[-.18,.06,s*.25]});
 add('e36cabin:dashboard-vents','Driver fresh-air outlet',cockpit,['interior'],g=>{
  vent(g,[.270,.756,-.651],.133,.090);
 },{page:'air_ducts',cabin:true,direction:[-.22,.08,0]});
 add('e36cabin:dashboard-vent-right','Passenger fresh-air outlet',cockpit,['interior'],g=>vent(g,[.270,.756,.641],.133,.090),{page:'air_ducts',cabin:true,direction:[-.22,.08,.15]});
 add('e36cabin:passenger-airbag','Passenger airbag cover',cockpit,['interior'],g=>{
  patch(g,M.plastic,(u,v)=>{const x=lerp(.335,.590,u),z=lerp(.223,.642,v);return[x,dashboardTop(x,z)+.0009,z];},28,28);
  for(const x of [.335,.590])bead(g,M.edge,t=>{const z=lerp(.223,.642,t);return[x,dashboardTop(x,z)+.0014,z];},.0007,28);
 },{page:'dashboard_covering_passenger_s_airbag',cabin:true,direction:[0,.55,.15]});
 add('e36cabin:center-stack','Centre-stack carrier and console side fairings',console,['interior'],g=>{
  for(const s of [-1,1]){
   patch(g,M.plastic,(u,v)=>{const y=lerp(.425,.805,u),z=s*lerp(.124,.141,u);return[stackX(y)+v*.055-.11*z,y,z+.035];},36,12);
   patch(g,M.plastic,(u,v)=>{const x=lerp(-.644,.243,u),y=lerp(.285,.397+.037*u,v),z=s*(lerp(.124,.141,u)+.003*Math.sin(v*Math.PI));return[x,y,z];},42,20);
  }
  patch(g,M.plastic,(u,v)=>{const y=lerp(.425,.805,u),z=lerp(-.141,.141,v);return[stackX(y)-.11*z,y,z+.035];},38,30);
 },{page:'centre_console',cabin:true,direction:[-.05,.42,.08]});
 add('e36cabin:center-vent','Centre fresh-air outlets and temperature wheel','e36cabin:center-stack',['interior'],g=>{
  const f=stackFrame(g,.765);vent(f,[.008,0,0],.254,.072);
  for(const z of [-.123,.123])cylinder(f,.009,.007,[-.007,-.005,z],M.edge,'x',20);
  box(f,[.006,.045,.007],[-.009,0,0],M.edge,.001);
  box(f,[.006,.012,.004],[-.013,.018,0],M.red,.001);box(f,[.006,.012,.004],[-.013,-.018,0],M.blue,.001);
 },{page:'air_ducts',cabin:true,direction:[-.32,.34,0]});
 add('e36cabin:radio','BMW cassette radio','e36cabin:center-stack',['interior','electrical'],g=>{
  const f=stackFrame(g,.704);solid(f,rect(.204,.047,.004),.024,[-.003,0,0],M.edge,.001);
  solid(f,rect(.069,.011,.001),.002,[-.017,.009,.040],M.edge);
  text(f,'FM 101.5',[-.019,.009,.040],.0042,M.amber);
  box(f,[.002,.003,.068],[-.019,-.010,.016],M.plastic,.001);
  cylinder(f,.009,.006,[-.021,0,.084],M.plastic,'x',24);
  for(let i=0;i<6;i++)box(f,[.004,.007,.013],[-.019,-.012,-.085+i*.022],M.plastic,.001);
 },{page:'radio',cabin:true,direction:[-.45,.17,-.04]});
 add('e36cabin:climate-controls','Three-dial heating and air-conditioning controls','e36cabin:center-stack',['interior'],g=>{
  const f=stackFrame(g,.624);solid(f,rect(.208,.073,.005),.024,[-.003,0,0],M.edge,.001);
  for(const z of [-.066,0,.066]){
   cylinder(f,.019,.007,[-.022,.003,z],M.plastic,'x',32);
   for(let i=0;i<9;i++){const a=lerp(-2.2,2.2,i/8);rod(f,[-.022,.003+Math.cos(a)*.026,z+Math.sin(a)*.026],[-.022,.003+Math.cos(a)*.029,z+Math.sin(a)*.029],.00045,z===0?(i<4?M.blue:M.red):M.white,5);}
   box(f,[.003,.012,.002],[-.027,.010,z],M.white,.0005);
  }
  for(let i=0;i<3;i++)box(f,[.004,.009,.020],[-.021,-.025,-.065+i*.065],M.plastic,.001);
 },{page:'air_conditioning_control',cabin:true,direction:[-.43,.05,.05]});
 add('e36cabin:onboard-computer','On-board computer and lower switch panel','e36cabin:center-stack',['interior','electrical'],g=>{
  const f=stackFrame(g,.540);solid(f,rect(.202,.056,.004),.022,[-.003,0,0],M.edge);
  text(f,'12:00  20 C',[-.017,.012,.019],.005,M.amber);
  for(let i=0;i<8;i++){box(f,[.004,.009,.017],[-.017,-.015,-.077+i*.022],M.plastic,.001);text(f,String(i+1),[-.020,-.015,-.077+i*.022],.003,M.white);}
 },{page:'on_board_computer',cabin:true,direction:[-.38,-.08,.07]});
 add('e36cabin:console','Gearshift surround, window switches and handbrake console',console,['interior'],g=>{
  patch(g,M.plastic,(u,v)=>{const x=lerp(-.64,.255,u),z=lerp(-.124,.124,v);return[x,.395+.032*smooth((x+.4)/.65)-.009*(z/.124)**4,z];},42,28);
  // Horizontal covers use their actual top plane.
  box(g,[.146,.007,.192],[.102,.428,0],M.edge,.012);
  for(const s of [-1,1]){
   box(g,[.060,.010,.030],[.081,.436,s*.104],M.edge,.004);
   for(const x of [.066,.094])box(g,[.022,.004,.022],[x,.444,s*.104],M.plastic,.003);
  }
  box(g,[.090,.009,.157],[-.100,.416,0],M.plastic,.010);
  bead(g,M.edge,t=>[-.145+t*.086,.422,.071],.001,18);
  for(const z of [-.046,.046])ring(g,.034,.030,.012,[-.367,.415,z],M.edge,'y',40);
  rod(g,[-.240,.410,-.039],[-.340,.474,-.039],.013,M.edge,20);
  rod(g,[-.340,.474,-.039],[-.444,.486,-.039],.016,M.leather,24);
 },{page:'centre_console',cabin:true,direction:[0,.45,.1]});
 add('e36cabin:armrest','Front centre armrest and hinge',console,['interior'],g=>{
  const f=placed(g,[-.523,.509,0]);f.rotation.z=-.06;
  solid(f,rect(.128,.052,.021),.228,[0,0,0],M.leather,.009);
  box(g,[.045,.103,.095],[-.605,.442,0],M.plastic,.014);
 },{page:'armrest_front',cabin:true,direction:[-.10,.65,0]});
 add('e36cabin:shifter-boot','Leather gearshift boot and retaining frame',console,['interior'],g=>{
  patch(g,M.leather,(u,v)=>{const a=u*Math.PI*2,c=Math.cos(a),s=Math.sin(a),t=smooth(v),fold=(.004*Math.sin(a*5+v*5)+.002*Math.sin(a*9-v*4))*Math.sin(v*Math.PI),x=lerp(.072*Math.sign(c)*Math.abs(c)**.28,.015*c,t),z=lerp(.059*Math.sign(s)*Math.abs(s)**.28,.015*s,t);return[.102+x+fold*c,.437+v*.096,z+fold*s];},80,34);
  bead(g,M.edge,t=>{const a=t*Math.PI*2,c=Math.cos(a),s=Math.sin(a);return[.102+.073*Math.sign(c)*Math.abs(c)**.28,.438,.060*Math.sign(s)*Math.abs(s)**.28];},.0016,80);
 },{page:'gearshift_knobs_coverings_plaques',cabin:true,direction:[0,.23,0]});
 add('e36cabin:shift-knob','Five-speed gearshift knob',console,['interior','transmission'],g=>{
  cylinder(g,.009,.034,[.102,.541,0],M.metal,'y',16);
  const f=placed(g,[.102,.575,0]);lathe(f,[[0,-.030],[.018,-.027],[.026,-.008],[.026,.012],[.019,.029],[0,.032]],M.leather,'y',48);
  for(const z of [-.010,0,.010])rod(g,[.094,.606,z],[.111,.606,z],.0006,M.white,5);
  rod(g,[.103,.606,-.010],[.103,.606,.010],.0006,M.white,5);
 },{page:'gearshift_knobs_coverings_plaques',cabin:true,direction:[0,.40,0]});
 add('e36cabin:glovebox','Glove-box lid and recessed handle',cockpit,['interior'],g=>{
  solid(g,[[-.218,.085],[.216,.085],[.226,.058],[.210,-.068],[.180,-.084],[-.192,-.084],[-.219,-.062],[-.225,.040]],.031,[.307,.641,.428],M.plastic,.006);
  solid(g,rect(.071,.024,.004),.008,[.282,.697,.569],M.edge,.001);
  cylinder(g,.0065,.003,[.276,.697,.599],M.metal,'x',20);
  box(g,[.002,.007,.001],[.274,.697,.599],M.edge,0);
 },{page:'glove_box',cabin:true,direction:[-.28,-.15,.25]});
 add('e36cabin:glovebox-liner','Glove-box storage tray and housing',cockpit,['interior'],g=>{
  box(g,[.211,.010,.410],[.431,.570,.428],M.edge,.004);
  for(const z of [.226,.630])box(g,[.211,.140,.010],[.431,.635,z],M.edge,.004);
  box(g,[.010,.140,.410],[.532,.635,.428],M.edge,.004);
 },{page:'glove_box',cabin:true,direction:[.05,.1,.40]});
 for(const [id,z,w,h]of [['clutch',-.521,.052,.066],['brake',-.389,.061,.065]])add('e36cabin:pedal-'+id,id[0].toUpperCase()+id.slice(1)+' pedal',cockpit,['interior'],g=>{
  rod(g,[.546,.548,z],[.440,.332,z],.010,M.metal,14);
  solid(g,rect(w,h,.006),.015,[.432,id==='accelerator'?.318:.338,z],M.edge,.001);
  for(let i=0;i<6;i++)box(g,[.002,.0015,w-.009],[.422,.338-h*.38+i*h*.76/5,z],M.plastic,.0004);
 },{page:id==='accelerator'?'accelerator_pedal_bowden_cable':'pedals_supporting_bracket_'+id+'_pedal',cabin:true,direction:[-.15,-.16,0]});
 add('e36cabin:pedal-accelerator','Floor-hinged accelerator pedal and lower bearing',cockpit,['interior'],g=>{
  const x=.438,z=-.245,y=carpetHeight(x,z)+.006,f=placed(g,[x,y,z],radians(-35));
  cylinder(g,.009,.044,[x,y,z],M.edge,'z',24);
  solid(f,rect(.042,.154,.006),.014,[0,.077,0],M.edge,.0015);
  for(let i=0;i<10;i++)box(f,[.002,.0015,.032],[-.008,.014+i*.014,0],M.plastic,.0004);
  rod(g,[.528,.470,z],[.517,.400,z],.006,M.metal,12);
 },{page:'accelerator_pedal_bowden_cable',cabin:true,direction:[-.12,.04,0]});
 for(const [side,s]of [['left',-1],['right',1]]){
  const assembly=scope('front-seat-'+side,s<0?'Driver comfort seat':'Passenger comfort seat',['interior'],cabin),z=s*seat.lateral;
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
  },{page:'front_seat_electrical_backrest_frame',behindTrim:true,direction:[0,.10,s*.30]});
  add('e36cabin:seat-'+side+':cushion',side+' leather comfort-seat cushion',assembly,['interior'],g=>{
   frontCushion(placed(g,[seat.centerX,.385,z]),M.leather,M.insert,M.edge);
  },{page:'seat_front_cushion_cover',cabin:true,direction:[.12,.42,s*.20]});
  add('e36cabin:seat-'+side+':backrest',side+' folding comfort-seat backrest',assembly,['interior'],g=>{
   const f=frontSeatFrame(g,s);frontBackrest(f,M.leather,M.insert,M.edge);
   const bolster=placed(f,[0,0,0]);bolster.rotation.y=Math.PI;solid(bolster,rect(.390,.082,.029),.070,[-.036,.006,0],M.leather,.008);
  },{page:'front_seat_backrest_frame',cabin:true,direction:[-.30,.48,s*.18]});
  add('e36cabin:seat-'+side+':back-cover',side+' rear backrest shell and map pocket','e36cabin:seat-'+side+':backrest',['interior'],g=>{
   const f=frontSeatFrame(g,s);solid(f,rect(.367,.361,.028),.018,[-.045,.251,0],M.plastic,.003);
   rod(f,[-.058,.210,-.15],[-.058,.210,.15],.004,M.edge,12);
   patch(f,M.leather,(u,v)=>[-.061-.016*Math.sin(u*Math.PI)*Math.sin(v*Math.PI),lerp(.065,.205,u),lerp(-.155,.155,v)],20,26);
  },{page:'front_seat_backrest_frame',cabin:true,direction:[-.48,.46,s*.18]});
  add('e36cabin:seat-'+side+':headrest',side+' adjustable head restraint','e36cabin:seat-'+side+':backrest',['interior'],g=>{
   const f=frontSeatFrame(g,s);headrest(placed(f,[0,.600,0]),M.leather,M.edge);
   for(const dz of [-.074,.074]){
    cylinder(f,.005,.125,[0,.535,dz],M.metal,'y',16);cylinder(f,.012,.009,[0,.490,dz],M.edge,'y',20);
   }
  },{page:'seat_front_head_restraint',cabin:true,direction:[0,.79,s*.20]});
  add('e36cabin:seat-'+side+':back-frame',side+' backrest frame and recliner','e36cabin:seat-'+side+':backrest',['interior'],g=>{
   const f=frontSeatFrame(g,s);
   for(const dz of [-.177,.177])rod(f,[0,.012,dz],[0,.490,dz],.014,M.metal,16);
   rod(f,[0,.490,-.177],[0,.490,.177],.013,M.metal,16);
   for(const dz of [-.193,.193])cylinder(f,.035,.019,[0,0,dz],M.metal,'z',28);
  },{page:'front_seat_electrical_backrest_frame',behindTrim:true,direction:[-.20,.32,s*.40]});
  add('e36cabin:seat-'+side+':release',side+' coupe backrest release lever','e36cabin:seat-'+side+':backrest',['interior'],g=>{
   const f=frontSeatFrame(g,s);box(f,[.055,.030,.017],[.008,.411,s*.214],M.edge,.005);
  },{page:'front_seat_backrest_frame',cabin:true,direction:[-.10,.30,s*.58]});
  add('e36cabin:seat-'+side+':side-trim',side+' seat base trim and electric switches',assembly,['interior'],g=>{
   box(g,[.484,.067,.028],[-.25,.351,z+s*.237],M.plastic,.014);
   for(const [x,w]of [[-.17,.067],[-.27,.042]])box(g,[w,.017,.010],[x,.366,z+s*.258],M.edge,.004);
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
  add(door+':door-card',side+' moulded door card and padded insert',door,['interior'],g=>{
   patch(g,M.plastic,(u,v)=>{const y=lerp(.310,.919,v),inset=.029+.014*Math.sin(u*Math.PI)**2*Math.sin(v*Math.PI);return doorPoint(u,y,s,inset);},48,32);
   const outline=[[.11,.770],[.78,.781],[.86,.724],[.76,.625],[.28,.599],[.10,.653]];
   const points=[...outline,outline[0]];
   const edge=t=>{const a=t*(points.length-1),i=Math.min(points.length-2,Math.floor(a)),f=a-i;return[lerp(points[i][0],points[i+1][0],f),lerp(points[i][1],points[i+1][1],f)];};
   patch(g,M.insert,(u,v)=>{const[p,y]=edge(u),center=[.45,.697];return doorPoint(lerp(center[0],p,v),lerp(center[1],y,v),s,.046);},56,14);
   doorTrace(g,M.edge,s,[...outline,outline[0]],.046,.0016);
   doorTrace(g,M.edge,s,[[.01,.907],[.99,.907]],.030,.0028);
  },{page:'door_trim_panel',cabin:true,direction:[0,.03,-s*.55]});
  add(door+':pull',side+' upholstered door pull and armrest',door,['interior'],g=>{
   const points=[[.79,.708],[.73,.646],[.55,.620],[.28,.620],[.19,.659]].map(([u,y])=>doorPoint(u,y,s,.081));
   tube(g,points,.023,M.leather,42);
   for(const [u,y]of [[.79,.708],[.19,.659]])rod(g,doorPoint(u,y,s,.038),doorPoint(u,y,s,.081),.020,M.plastic,20);
  },{page:'door_trim_panel',cabin:true,direction:[0,.08,-s*.70]});
  add(door+':pocket',side+' lower door storage pocket',door,['interior'],g=>{
   patch(g,M.plastic,(u,v)=>doorPoint(lerp(.13,.81,u),lerp(.352,.450,v),s,.041+.052*Math.sin(v*Math.PI/2)),32,14);
   patch(g,M.plastic,(u,v)=>doorPoint(lerp(.13,.81,u),.352,s,lerp(.035,.092,v)),32,8);
   for(const u of [.13,.81])patch(g,M.plastic,(v,w)=>doorPoint(u,lerp(.352,.450,v),s,lerp(.036,.092,w)),18,8);
   doorTrace(g,M.edge,s,[[.13,.450],[.81,.450]],.092,.003);
  },{page:'door_trim_panel',cabin:true,direction:[0,-.04,-s*.74]});
  add(door+':latch-handle',side+' interior door release',door,['interior'],g=>{
   const p=doorPoint(.80,.754,s,.048);box(g,[.110,.049,.014],p,M.edge,.009);
   rod(g,[p[0]-.035,p[1]+.008,p[2]-s*.012],[p[0]+.035,p[1]+.008,p[2]-s*.012],.006,M.plastic,16);
  },{page:'front_door_control_door_lock',cabin:true,direction:[.05,.12,-s*.55]});
  add(door+':speakers',side+' door speaker grilles',door,['interior','electrical'],g=>{
   for(const [u,y,r]of [[.927,.805,.025],[.915,.713,.048]]){
    const p=doorPoint(u,y,s,.049);cylinder(g,r,.007,p,M.edge,'z',40);ring(g,r,r-.003,.003,[p[0],p[1],p[2]-s*.005],M.plastic,'z',40);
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
   const u=i<5?.035:.965,y=lerp(.355,.865,(i%5)/4),p=doorPoint(u,y,s,.023);
   cylinder(g,.0035,.015,p,M.white,'z',12);cylinder(g,.0065,.003,doorPoint(u,y,s,.031),M.white,'z',16);
  },{page:'door_trim_panel',behindTrim:true,direction:[0,.04,-s*.85]});
  add('e36cabin:rear-side-trim-'+side,side+' rear quarter armrest and trim',cabin,['interior'],g=>{
   patch(g,M.plastic,(u,v)=>{const x=lerp(-1.41,-.655,u),y=lerp(carpetHeight(x,.724)-.004,.921,v),z=s*(.724-.022*Math.sin(u*Math.PI)*Math.sin(v*Math.PI));return[x,y,z];},34,26);
   tube(g,[[-1.29,.651,s*.684],[-.91,.646,s*.675],[-.75,.701,s*.702]],.023,M.leather,28);
   box(g,[.71,.027,.053],[-1.033,.901,s*.716],M.plastic,.009);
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
   const y=roofPoint(.01,s*.367)[1];box(g,[.139,.020,.303],[.01,y-.067,s*.367],M.headliner,.014);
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
 add('e36cabin:rear-bench','Contoured rear seat cushion',cabin,['interior'],g=>rearCushion(g,M.leather,M.edge),{page:'seat_rear_cushion_cover',cabin:true,direction:[0,.5,0]});
 for(const [side,s]of [['left',-1],['right',1]]){
  const root='e36cabin:rear-backrest-'+side;
  add(root,side+' folding rear seat backrest',cabin,['interior'],g=>rearBackrest(rearSeatFrame(g,s),M.leather,M.edge),{page:'seat_rear_cushion_cover',cabin:true,direction:[-.3,.52,s*.14]});
  add(root+':headrest',side+' rear head restraint',root,['interior'],g=>{
   const f=rearSeatFrame(g,s);const h=placed(f,[.08,.509,0]);h.scale.set(.88,.80,.90);headrest(h,M.leather,M.edge);
   for(const z of [-.068,.068])cylinder(f,.0045,.085,[.08,.454,z],M.metal,'y',16);
  },{page:'rear_seat_head_restraint',cabin:true,direction:[-.1,.78,s*.14]});
  add(root+':hinges',side+' rear backrest hinge pins',root,['interior'],g=>{
   const f=rearSeatFrame(g,s);for(const z of [-.27,.27])cylinder(f,.013,.026,[0,0,z],M.metal,'z',20);
  },{page:'seat_rear_cushion_cover',behindTrim:true,direction:[-.1,.22,s*.28]});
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
    for(const s of [-1,1])box(g,[.84,.017,.30],[-1.88,.551,s*.501],M.carpet,.022);
    box(g,[.025,.26,1.29],[-2.245,.650,0],M.carpet,.015);
    // A perimeter frame preserves the load-through opening behind the folding backrests.
    for(const z of [-.610,.610])box(g,[.036,.48,.040],[-1.48,.703,z],M.carpet,.009);
    for(const y of [.481,.933])box(g,[.036,.035,1.26],[-1.48,y,0],M.carpet,.009);
    box(g,[.275,.018,1.26],[-1.597,.925,0],M.carpet,.012);
  },{page:'floor_panel',direction:[0,-.60,0]});
  for(const [side,s]of [['left',-1],['right',1]])add('e36luggage:side-trim-'+side,side+' luggage-compartment side carpet and access trim',luggage,['interior'],g=>{
    const top=x=>.665+.187*Math.exp(-(((x+1.50)/.25)**2)),inner=x=>.650-.175*Math.exp(-(((x+1.50)/.26)**2));
    patch(g,M.carpet,(u,v)=>{const x=lerp(-2.28,-1.42,u);return[x,lerp(.586,top(x),v),s*(lerp(.614,inner(x),v)+.018*Math.sin(v*Math.PI))];},56,22);
    patch(g,M.carpet,(u,v)=>{const x=lerp(-2.28,-1.42,u);return[x,top(x)+.009*Math.sin(v*Math.PI),s*lerp(inner(x),.704,v)];},56,18);
    bead(g,M.edge,u=>{const x=lerp(-2.28,-1.42,u);return[x,top(x)+.001,s*inner(x)];},.0018,56);
  },{page:'trunk_trim_panel',number:s<0?'51478119213':'51478119214',direction:[-.15,.25,s*.5]});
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
  },{page:'spare_wheel',direction:[-.20,.85,0]});
  add('e36luggage:floor-cover','Trunk carpet and spare-wheel floor cover',luggage,['interior'],g=>{
    box(g,[.752,.017,1.228],[-1.885,.578,0],M.carpet,.015);box(g,[.035,.005,.120],[-2.16,.589,0],M.edge,.006);
  },{page:'trunk_trim_panel',direction:[-.1,1,0]});
  add('e36luggage:battery','Trunk-mounted battery and hold-down',luggage,['electrical'],g=>{
    box(g,[.240,.188,.170],[-1.92,.651,.543],M.edge,.010);for(const x of [-2.00,-1.84])cylinder(g,.008,.016,[x,.755,.543],M.metal,'y',16);
    tube(g,[[-2,.75,.543],[-2.10,.73,.615],[-2.18,.66,.638]],.006,M.red);box(g,[.260,.013,.020],[-1.92,.757,.543],M.metal,.002);
  },{page:'battery',behindTrim:true,direction:[-.1,.45,.15]});
}

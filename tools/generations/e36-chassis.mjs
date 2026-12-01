import {Mesh,Group,MeshStandardMaterial,Matrix4,Quaternion,Vector3} from 'three';
import {box,cylinder,ring,tube} from '../geometry/525i-visual-details.mjs';
import {along,loft} from '../geometry/525i-fabrication.mjs';
import {addBolt,addNut,addWasher,fastenerFrame,nutGeometry} from './e36-fasteners.mjs';
import suspensionDefinition from '../../data/digital-twin/e36-325i-suspension.json' with {type:'json'};
import {nativeSuspensionPart} from '../geometry/native-suspension-parts.mjs';
import {E36} from './e36-325i-body.mjs';

const link=(g,a,b,r,M)=>tube(g,[a,b],r,M);
const coatedSteel=new MeshStandardMaterial({name:'E36_Suspension_Ecoat',color:0x282c2e,roughness:.48,metalness:.46});
const bump=new MeshStandardMaterial({name:'E36_Microcellular_Bump_Stop',color:0xad9669,roughness:.92});
function coil(g,r,length,M,turns=6.5){
 const p=[];for(let i=0;i<=260;i++){const t=i/260,a=t*turns*Math.PI*2,y=Math.max(0,Math.min(length,(t-.035)/.93*length));p.push([Math.cos(a)*r,y,Math.sin(a)*r]);}tube(g,p,.0064,M,260);
}
export function buildE36Corner(add,{corner,side,s,x,track,parent,axle,discShape},M){
 const front=axle==='front',systems=[front?'front-suspension':'rear-suspension','suspension'],z=s*track/2,cy=E36.axleHeight;
 const p=front?'front_spring_strut_shock_absorber':'rear_axle_support_wheel_suspension';
 const addPart=(key,name,draw,page=p,options={})=>add(corner+':'+key,side+' '+name,parent,systems,draw,{page,direction:[0,.08,s*.5],...options});
 const bolt=(key,name,host,at,axis,options={})=>addBolt(add,corner+':'+key,side+' '+name,corner+':'+host,systems,at,axis,M,{page:p,sign:axis==='z'?s:1,...options});
 const nut=(key,name,host,at,axis,options={})=>addNut(add,corner+':'+key,side+' '+name,corner+':'+host,systems,at,axis,M,{page:p,sign:axis==='z'?s:1,...options});
 const washer=(key,name,host,at,axis,options={})=>addWasher(add,corner+':'+key,side+' '+name,corner+':'+host,systems,at,axis,M,{page:p,direction:[0,.14,s*.7],...options});
 addPart('knuckle',front?'front steering knuckle':'rear trailing-arm wheel carrier',g=>{
  ring(g,.060,.037,.056,[x,cy,z-s*.012],M.iron,'z',48);
  if(front){
   for(const y of [.242,.373]){link(g,[x,cy,z-s*.036],[x-.028,y,z-s*.052],.025,M.iron);ring(g,.017,.0065,.035,[x-.028,y,z-s*.055],M.iron,'x',32);}
   link(g,[x,cy,z-s*.045],[x,.290,s*.650],.028,M.iron);
  }else for(const a of ['upper','lower'].map(arm=>suspensionDefinition.parts.find(part=>part.id==='rear-'+arm+'-arm').mounts[1].map((n,i)=>n*.001*(i===2?s:1))))link(g,[x,cy,z-s*.04],a,.031,M.iron);
 },p,{direction:[0,-.18,s*.65]});
 addPart('hub',axle+' wheel hub and five-bolt mounting flange',g=>{
  cylinder(g,.030,.060,[x,cy,z-s*.005],M.machined,'z',40);
  ring(g,.071,.020,.012,[x,cy,z+s*.041],M.machined,'z',64);
  cylinder(g,.0363,.016,[x,cy,z+s*.055],M.machined,'z',48);
 },front?'wheel_bearings':'side_shaft_wheel_bearings',{direction:[0,.08,s*.9]});
 addPart('bearing',axle+' wheel bearing',g=>{
  for(const zz of [-.010,.010]){ring(g,.037,.021,.018,[x,cy,z-s*.012+zz],M.machined,'z',48);for(let i=0;i<14;i++){const a=i*Math.PI/7;cylinder(g,.003,.013,[x+Math.cos(a)*.029,cy+Math.sin(a)*.029,z-s*.012+zz],M.machined,'z',10);}}
 },front?'wheel_bearings':'side_shaft_wheel_bearings',{internal:true,direction:[0,.08,s*1.05]});
 addPart('hub-cap',axle+' hub dust cap',g=>{cylinder(g,.022,.010,[x,cy,z+s*.062],M.alloy,'z',48);ring(g,.023,.021,.003,[x,cy,z+s*.057],M.alloy,'z',48);},front?'wheel_bearings':'side_shaft_wheel_bearings',{direction:[0,.12,s*1.12]});
 const brakePage=front?'front_wheel_brake_brake_pad_sensor':'rear_wheel_brake_brake_pad_sensor',discPage=front?'front_brake_brake_disc':brakePage;
 const brake=(key,name,draw,options={})=>add(corner+':'+key,side+' '+axle+' '+name,parent,['braking',...systems],draw,{page:brakePage,direction:[-.10,.08,s*.8],...options});
 brake('backplate','brake dust shield',g=>{
  ring(g,front?.153:.146,.041,.0015,[x,cy,z-s*.043],M.iron,'z',72);
 },{page:discPage,direction:[0,0,-s*.30]});
 brake('disc',front?'ventilated brake disc · 286×22 mm':'brake disc · 280×10 mm',g=>{
  if(front){const mesh=new Mesh(discShape,M.machined);mesh.position.set(x,cy,z-s*.018);if(s<0)mesh.rotation.y=Math.PI;g.add(mesh);}
  else {ring(g,.140,.083,.010,[x,cy,z+s*.025],M.machined,'z',80);ring(g,.083,.037,.052,[x,cy,z],M.iron,'z',64);}
 },{page:discPage,number:front?'34116864060':'34216864051',direction:[0,0,s*1.1]});
 bolt('disc-screw','brake-disc M8×14 retaining screw','disc',[x+.057,cy,z+s*.047],'z',{page:discPage,number:'34211161806',diameter:.008,length:.014,drive:'socket',direction:[0,.10,s*1.3]});
 const c=[x-.108,cy+.045,z+s*.02];
 brake('carrier','brake caliper carrier',g=>{
  for(const y of [-.055,.055]){box(g,[.082,.022,.102],[c[0]+.018,c[1]+y,c[2]-s*.016],M.iron,.007);ring(g,.014,.0065,.025,[c[0]-.023,c[1]+y,c[2]-s*.046],M.iron,'z',24);}
  link(g,[c[0]+.050,c[1]-.055,c[2]-s*.045],[c[0]+.050,c[1]+.055,c[2]-s*.045],.011,M.iron);
 },{number:front?'34106758104':undefined,direction:[-.18,0,s*.55]});
 brake('caliper','floating brake caliper',g=>{
  loft(g,[[[c[0]-.025,c[1]-.047,c[2]],.031,.029],[[c[0]-.025,c[1],c[2]],.042,.042],[[c[0]-.025,c[1]+.047,c[2]],.031,.029]],M.iron,{sides:24,up:[0,0,1],roundness:.6});
  for(const y of [-.042,.042])box(g,[.072,.023,.093],[c[0]+.010,c[1]+y,c[2]],M.iron,.008);
 },{direction:[-.32,.12,s*.8]});
 for(const [face,f]of [['inner',-1],['outer',1]])brake('pad-'+face,face+' brake pad and backing plate',g=>{
  box(g,[.035,.095,.004],[c[0]+.018,c[1],z+s*(.025+f*.020)],M.iron,.008);
  box(g,[.031,.088,.009],[c[0]+.018,c[1],z+s*(.025+f*.0135)],M.rubber,.006);
 },{direction:[-.12,.05,s*(face==='inner'?.35:1.0)]});
 for(let i=0;i<2;i++){
  const y=c[1]+(i?.055:-.055);
  bolt('guide-bolt-'+(i+1),'caliper guide bolt '+(i+1),'caliper',[c[0]-.023,y,c[2]-s*.057],'z',{page:brakePage,number:'34111157041',diameter:.008,length:.050,drive:'socket',sign:-s,direction:[-.15,.1,-s*.25]});
  brake('guide-boot-'+(i+1),'caliper guide sleeve and cap '+(i+1),g=>{ring(g,.012,.0045,.047,[c[0]-.023,y,c[2]-s*.033],M.rubber,'z',32);cylinder(g,.011,.005,[c[0]-.023,y,c[2]-s*.059],M.rubber,'z',24);},{direction:[-.16,.12,-s*.40]});
  bolt('carrier-bolt-'+(i+1),'caliper-carrier screw '+(i+1),'carrier',[c[0]+.050,y,c[2]-s*.065],'z',{page:brakePage,number:front?'34116772428':'34203414763',diameter:front?.012:.010,length:front?.032:.0265,sign:-s,direction:[-.12,-.1,-s*.45]});
 }
 brake('retaining-spring','outer caliper retaining spring',g=>tube(g,[[c[0]-.02,c[1]-.059,c[2]+s*.049],[c[0]+.031,c[1]-.038,c[2]+s*.049],[c[0]+.023,c[1],c[2]+s*.053],[c[0]+.031,c[1]+.038,c[2]+s*.049],[c[0]-.02,c[1]+.059,c[2]+s*.049]],.0018,M.machined),{direction:[-.10,.14,s*1.15]});
 brake('bleeder','caliper bleed screw and rubber cap',g=>{cylinder(g,.003,.020,[c[0]-.023,c[1]+.066,c[2]],M.machined,'y',16);cylinder(g,.005,.009,[c[0]-.023,c[1]+.075,c[2]],M.rubber,'y',20);});
 brake('hose','flexible brake hose and body retainer',g=>{tube(g,[[c[0]-.04,c[1]+.02,c[2]-s*.025],[x-.17,cy+.17,s*.60],[x-.10,.54,s*.57]],.004,M.rubber);ring(g,.011,.004,.004,[x-.10,.54,s*.57],M.machined,'y',24);},{direction:[-.25,.16,s*.3]});
 const sensor=[x+.027,cy+.037,z-s*.040],lead=front?[[...sensor],[x+.065,.40,s*.636],[x-.03,.49,s*.604],[x-.10,.54,s*.57]]:[[...sensor],[x+.13,.31,s*.63],[x+.29,.31,s*.635],[x+.45,.29,s*.627],[x+.58,.32,s*.60]];
 addPart('abs-sensor','ABS wheel-speed sensor',g=>{cylinder(g,.006,.030,sensor,M.plastic,'z',24);box(g,[.028,.009,.016],[sensor[0]+.008,sensor[1]+.009,sensor[2]],M.plastic,.003);},p,{number:front?'34521163027':'34521163028',direction:[.12,.12,-s*.25]});
 addPart('abs-lead','ABS sensor lead and connector',g=>{tube(g,lead,.0033,M.rubber,44);const end=lead.at(-1);box(g,[.026,.020,.014],end,M.plastic,.004);},p,{direction:[.15,.16,-s*.30]});
 bolt('abs-sensor-screw','ABS sensor retaining screw','abs-sensor',[sensor[0]+.015,sensor[1]+.017,sensor[2]],'y',{page:p,number:front?'07129905386':'07129905536',diameter:.006,length:front?.030:.016,drive:'torx',direction:[.12,.2,-s*.3]});
 for(let i=0;i<(front?1:4);i++){const at=lead[i+1];addPart('abs-clip-'+(i+1),'ABS sensor cable holder '+(i+1),g=>{ring(g,.006,.0034,.005,at,M.plastic,'x',20);box(g,[.014,.008,.007],[at[0],at[1]-.006,at[2]],M.plastic,.001);},p,{number:front?'33181181310':'33181181218',direction:[.10,.14,-s*.40]});}
 if(front){
  const strutPoint=at=>at.map((n,i)=>n*.001*(i===2?s:1));
  const lower=strutPoint(suspensionDefinition.frontStrutMounts.lower),upper=strutPoint(suspensionDefinition.frontStrutMounts.upper);
  const inStrut=draw=>g=>along(g,lower,upper,draw);
  const strutDirection=new Vector3(...upper).sub(new Vector3(...lower)).normalize();
  const springFrame=new Matrix4().compose(new Vector3(...lower).addScaledVector(strutDirection,.2519),new Quaternion().setFromUnitVectors(new Vector3(0,1,0),strutDirection),new Vector3(1,1,1)).toArray();
  addPart('strut','front strut damper housing',inStrut(f=>nativeSuspensionPart(f,'front-strut',coatedSteel)),p,{direction:[.05,.35,s*.50]});
  addPart('strut-rod','front strut piston rod and M14 threaded end',inStrut((f,l)=>{cylinder(f,.010,l*.56,[0,l*.70,0],M.machined,'y',32);cylinder(f,.007,.038,[0,l,0],M.machined,'y',28);}),p,{direction:[.05,.55,s*.5]});
  const mountPage='guide_support_spring_pad_attaching_parts';
  addPart('spring','front coil spring',inStrut((f)=>{const g=new Group();g.position.y=.2519;f.add(g);coil(g,.072,.1852,M.iron);}),mountPage,{localFrame:springFrame,direction:[.08,.65,s*.38]});
  for(const [key,y,number]of [['lower',.244,'31331090479'],['upper',.445,'31331128523']])addPart('spring-pad-'+key,key+' front spring rubber pad',inStrut(f=>ring(f,.083,.028,.003,[0,y,0],M.rubber,'y',56)),mountPage,{number,direction:[.06,key==='upper'?.75:.3,s*.4]});
  addPart('spring-plate','front upper spring plate',inStrut(f=>{ring(f,.088,.017,.011,[0,.452,0],M.iron,'y',56);ring(f,.049,.017,.010,[0,.462,0],M.iron,'y',48);}),mountPage,{number:'31331135580',direction:[.04,.82,s*.3]});
  addPart('bump-stop','front auxiliary bump stop',inStrut(f=>{for(let i=0;i<5;i++)ring(f,.022+(i%2)*.004,.010,.017,[0,.347+i*.016,0],bump,'y',32);}),mountPage,{direction:[.05,.55,s*.2]});
  addPart('dust-boot','front damper protection tube',inStrut(f=>ring(f,.030,.026,.140,[0,.336,0],M.rubber,'y',40)),mountPage,{number:'31331137932',direction:[.05,.48,s*.6]});
  addPart('top-mount','front strut guide support and bearing',inStrut((f,l)=>{ring(f,.069,.015,.026,[0,l-.008,0],M.rubber,'y',56);ring(f,.045,.015,.008,[0,l+.002,0],M.machined,'y',48);for(let i=0;i<3;i++){const a=i*Math.PI*2/3;cylinder(f,.004,.036,[Math.cos(a)*.049,l+.008,Math.sin(a)*.049],M.machined,'y',20);}}),mountPage,{number:'31336779613',direction:[.03,.9,s*.3]});
  for(let i=0;i<3;i++)addPart('top-nut-'+(i+1),'strut-tower M8 collar nut '+(i+1),inStrut((f,l)=>{const a=i*Math.PI*2/3;nutGeometry(fastenerFrame(f,[Math.cos(a)*.049,l+.010,Math.sin(a)*.049]),M,{diameter:.008,flange:true});}),mountPage,{number:'07119905374',direction:[0,1.05,s*.3]});
  addPart('rod-washer','front piston-rod support washer · 37×2.5 mm',inStrut((f,l)=>ring(f,.0185,.0075,.0025,[0,l+.004,0],M.machined,'y',48)),mountPage,{number:'31336776760',direction:[0,1.08,s*.22]});
  addPart('dust-collar','front upper support dust collar',inStrut((f,l)=>ring(f,.033,.012,.006,[0,l-.023,0],M.rubber,'y',48)),mountPage,{number:'31331110196',direction:[0,.8,s*.45]});
  addPart('rod-nut','front M14×1.5 piston-rod nut',inStrut((f,l)=>nutGeometry(fastenerFrame(f,[0,l+.006,0]),M,{diameter:.014,af:.022,height:.010})),mountPage,{number:'31321139422',direction:[0,1.13,s*.22]});
  addPart('mount-cap','front strut-tower covering cap',inStrut((f,l)=>cylinder(f,.016,.012,[0,l+.024,0],M.plastic,'y',48)),mountPage,{number:'31311139453',direction:[0,1.2,s*.25]});
  for(let i=0;i<2;i++)bolt('strut-bolt-'+(i+1),'strut-to-knuckle M12×20 bolt '+(i+1),'strut',[x-.042,.320+i*.049,s*.650],'x',{number:'31311136465',diameter:.012,length:.020,direction:[-.25,.1,s*.4]});
  bolt('strut-fit-bolt','strut-to-knuckle M12×42 fit bolt','strut',[x+.018,.335,s*.650],'x',{number:'07119905853',diameter:.012,length:.042,direction:[.25,.1,s*.4]});
  nut('strut-fit-nut','strut-to-knuckle M12 locknut','strut',[x-.031,.335,s*.650],'x',{number:'07119905753',diameter:.012,direction:[-.3,.1,s*.4]});
  const forging=suspensionDefinition.parts.find(part=>part.id==='front-wishbone'),point=at=>at.map((n,i)=>n*.001*(i===2?s:1)),[a,c]=forging.ballJoints.map(point),b=point(forging.rearStem),armPage='front_axle_support_wishbone';
  addPart('control-arm','front wishbone forging',g=>nativeSuspensionPart(g,'front-wishbone',coatedSteel,s<0),armPage,{number:s<0?'31126758513':'31126758514',direction:[.15,-.38,s*.45]});
  for(const [key,at,d]of [['inner',a,.014],['outer',c,.012]]){
   addPart('ball-joint-'+key,'front '+key+' ball joint and boot',g=>{cylinder(g,.023,.029,at,M.iron,'y',36);ring(g,.025,.009,.018,[at[0],at[1]+.014,at[2]],M.rubber,'y',36);cylinder(g,d/2,.040,[at[0],at[1]+.026,at[2]],M.machined,'y',24);},armPage,{number:key==='outer'?'31126758510':undefined,direction:[.15,-.20,s*.6]});
   nut('ball-joint-'+key+'-nut','front '+key+' ball-joint nut','control-arm',[at[0],at[1]+.046,at[2]],'y',{page:armPage,number:key==='outer'?'32216769539':'31106774714',diameter:d,flange:true,direction:[.1,.16,s*.5]});
  }
  addPart('arm-bushing','front wishbone rear rubber bushing',g=>ring(g,.034,.012,.064,b,M.rubber,'x',48),armPage,{direction:[-.2,-.25,s*.4]});
  addPart('arm-bracket','front wishbone rear bushing bracket',g=>{ring(g,.043,.034,.044,b,M.alloy,'x',48);for(const xx of [-.041,.041])box(g,[.026,.018,.058],[b[0]+xx,b[1]+.035,b[2]],M.alloy,.006);},armPage,{number:s<0?'31121139789':'31121139790',direction:[-.22,-.45,s*.4]});
  for(let i=0;i<2;i++){
   bolt('arm-bracket-bolt-'+(i+1),'front bushing-bracket M10×40 screw '+(i+1),'arm-bracket',[b[0]+(i?.041:-.041),b[1]+.023,b[2]],'y',{page:armPage,number:'31111137888',diameter:.010,length:.040,sign:-1,direction:[0,-.60,s*.3]});
   washer('arm-bracket-washer-'+(i+1),'front bushing-bracket A10.5 washer '+(i+1),'arm-bracket',[b[0]+(i?.041:-.041),b[1]+.025,b[2]],'y',{page:armPage,number:'31111114348',outer:.022,inner:.0105,thickness:.002});
  }
  addPart('tie-rod','steering tie rod with adjusting sleeve',g=>{link(g,[1.41,.258,s*.421],[1.35,.279,s*.642],.010,M.machined);ring(g,.014,.009,.020,[1.38,.269,s*.532],M.iron,'z',6);},'steering_linkage_tie_rods',{direction:[.35,-.25,s*.6]});
  addPart('tie-rod-end','outer steering ball joint and boot',g=>{cylinder(g,.022,.027,[1.35,.279,s*.642],M.iron,'y',32);ring(g,.023,.006,.016,[1.35,.295,s*.642],M.rubber,'y',32);cylinder(g,.006,.032,[1.35,.309,s*.642],M.machined,'y',20);},'steering_linkage_tie_rods',{direction:[.35,-.12,s*.7]});
 }else{
  const pivot=[-.770,.195,s*.627],hub=[-1.35,.291,s*.649];
  addPart('central-arm','rear central trailing-arm casting',g=>{loft(g,[[pivot,.034,.036],[[-1.04,.236,s*.637],.040,.044],[hub,.055,.055]],M.iron,{sides:24,up:[0,1,0],roundness:.6});},p,{direction:[-.3,-.32,s*.6]});
  addPart('trailing-bushing','rear trailing-arm front rubber bushing',g=>ring(g,.030,.0065,.071,pivot,M.rubber,'z',48),p,{number:'33326770786',direction:[.2,-.3,s*.5]});
  addPart('trailing-console','rear trailing-arm mounting console',g=>{for(const zz of [-.045,.045])box(g,[.110,.075,.009],[pivot[0],pivot[1]+.015,pivot[2]+zz],M.iron,.008);box(g,[.15,.012,.11],[pivot[0],pivot[1]+.058,pivot[2]],M.iron,.008);},p,{direction:[.15,-.48,s*.4]});
  bolt('trailing-pivot-bolt','rear trailing-arm M12×1.5×70 pivot bolt','trailing-console',[pivot[0],pivot[1],pivot[2]+s*.045],'z',{number:'33326760389',diameter:.012,length:.070,direction:[.18,-.24,s*.8]});
  for(let i=0;i<3;i++)bolt('console-bolt-'+(i+1),'rear trailing-arm console M12×43 screw '+(i+1),'trailing-console',[pivot[0]+(i-1)*.047,pivot[1]+.046,pivot[2]+(i%2?.031:-.031)],'y',{number:'33326760386',diameter:.012,length:.043,sign:-1,direction:[.15,-.6,s*.4]});
  for(const [arm,h]of [['upper',.315],['lower',.179]]){
   const [a,b]=suspensionDefinition.parts.find(part=>part.id==='rear-'+arm+'-arm').mounts.map(at=>at.map((n,i)=>n*.001*(i===2?s:1)));
   addPart(arm+'-lateral-arm','rear '+arm+' lateral control arm',g=>nativeSuspensionPart(g,'rear-'+arm+'-arm',coatedSteel,s<0),p,{number:arm==='upper'?(s<0?'33321095555':'33321095556'):'33326770813',direction:[-.1,-.35,s*.50]});
   for(const [end,at]of [['inner',a],['outer',b]]){
    addPart(arm+'-'+end+'-bushing','rear '+arm+' arm '+end+' mounting',g=>ring(g,.023,.0065,.048,at,end==='outer'&&arm==='upper'?M.machined:M.rubber,'x',40),p,{number:end==='outer'?(arm==='upper'?'33326775551':'33326771828'):(arm==='upper'?'33321092247':'33326770824'),direction:[-.12,-.18,s*.7]});
    bolt(arm+'-'+end+'-bolt','rear '+arm+' arm '+end+' M12 mounting screw',arm+'-lateral-arm',[at[0]+.042,at[1],at[2]],'x',{number:arm==='lower'&&end==='inner'?'33326863853':end==='inner'?'33321139132':'33171090824',diameter:.012,length:end==='inner'?.082:.080,direction:[.25,-.25,s*.45]});
    nut(arm+'-'+end+'-nut','rear '+arm+' arm '+end+' M12×1.5 nut',arm+'-lateral-arm',[at[0]-.046,at[1],at[2]],'x',{number:'33326760668',diameter:.012,flange:true,sign:-1,direction:[-.3,-.25,s*.45]});
   }
  }
  const rearPage='single_components_for_rear_spring_strut';
  addPart('spring','rear coil spring',g=>{const f=new Group();f.position.set(-1.36,.2274,s*.466);g.add(f);coil(f,.065,.1467,M.iron,6);},rearPage,{direction:[-.1,.4,s*.45]});
  for(const [key,y,number]of [['lower',.217,'33531135420'],['upper',.383,'33531136385']])addPart('spring-pad-'+key,'rear '+key+' spring pad',g=>ring(g,.076,.026,key==='upper'?.005:.008,[-1.36,y,s*.466],M.rubber,'y',48),rearPage,{number,direction:[-.1,key==='upper'?.55:.2,s*.45]});
  const bottom=[-1.39,.289,s*.649],top=[-1.50,.799,s*.588],shock=draw=>g=>along(g,bottom,top,draw);
  addPart('shock-tower','rear wheel-housing shock mounting cup',shock((f,l)=>{
   ring(f,.066,.062,l-.382,[0,(l+.350)/2,0],M.iron,'y',48);
   ring(f,.073,.026,.004,[0,l-.018,0],M.iron,'y',56);
   for(const x of [-.045,.045])box(f,[.017,.065,.006],[x,l-.049,0],M.iron,.003);
  }),'floor_panel_trunk_wheel_housing_rear',{direction:[-.2,.65,s*.5]});
  addPart('shock','rear shock absorber housing',shock((f,l)=>{cylinder(f,.023,l*.65,[0,l*.325,0],M.iron,'y',36);ring(f,.025,.0065,.034,[0,0,0],M.rubber,'z',40);}),rearPage,{direction:[-.2,.3,s*.65]});
  addPart('shock-rod','rear shock piston rod and M10 threaded end',shock((f,l)=>{cylinder(f,.008,l*.48,[0,l*.72,0],M.machined,'y',28);cylinder(f,.005,.055,[0,l+.002,0],M.machined,'y',24);}),rearPage,{direction:[-.2,.5,s*.7]});
  addPart('shock-boot','rear shock protection tube',shock((f,l)=>ring(f,.029,.024,l*.44,[0,l*.68,0],M.rubber,'y',36)),rearPage,{number:'33521136283',direction:[-.1,.55,s*.85]});
  addPart('shock-stop','rear auxiliary bump stop',shock((f,l)=>{for(let i=0;i<5;i++)ring(f,.020+(i%2)*.004,.008,.014,[0,l*.73+i*.012,0],bump,'y',28);}),rearPage,{number:'33531136395',direction:[-.2,.65,s*.55]});
  addPart('shock-mount','rear shock upper guide support',shock((f,l)=>{ring(f,.046,.009,.028,[0,l,0],M.rubber,'y',48);box(f,[.094,.005,.059],[0,l+.012,0],M.iron,.012);for(const xx of [-.036,.036])cylinder(f,.004,.032,[xx,l+.020,0],M.machined,'y',20);}),rearPage,{number:'33521092362',direction:[-.2,.75,s*.6]});
  addPart('shock-mount-gasket','rear shock mount body gasket',shock((f,l)=>ring(f,.047,.010,.002,[0,l-.014,0],M.rubber,'y',48)),rearPage,{number:'33526772864',direction:[-.2,.72,s*.4]});
  addPart('shock-spacer','rear shock mount spacer sleeve',shock((f,l)=>ring(f,.008,.0051,.016,[0,l-.003,0],M.machined,'y',40)),rearPage,{number:'33526779398',direction:[-.2,.76,s*.5]});
  for(const [key,offset]of [['lower',-.021],['upper',.015]])addPart('shock-plate-'+key,'rear shock '+key+' support plate',shock((f,l)=>ring(f,.025,.0055,.0025,[0,l+offset,0],M.machined,'y',48)),rearPage,{number:key==='upper'?'33526776759':undefined,direction:[-.2,offset<0?.65:.85,s*.5]});
  for(let i=0;i<2;i++)addPart('shock-top-nut-'+(i+1),'rear shock upper M8 collar nut '+(i+1),shock((f,l)=>nutGeometry(fastenerFrame(f,[(i?.036:-.036),l+.016,0]),M,{diameter:.008,flange:true})),rearPage,{number:'07119905374',direction:[-.2,.88,s*.6]});
  addPart('shock-rod-nut','rear shock M10×1 piston-rod nut',shock((f,l)=>nutGeometry(fastenerFrame(f,[0,l+.017,0]),M,{diameter:.010})),rearPage,{number:'33526773882',direction:[-.2,.95,s*.6]});
  addPart('shock-cap','rear shock rod protection cap',shock((f,l)=>ring(f,.016,.013,.026,[0,l+.021,0],M.plastic,'y',40)),rearPage,{number:'33521119067',direction:[-.2,1.0,s*.6]});
  bolt('shock-lower-bolt','rear shock lower M12×1.5×60 bolt','shock',[bottom[0],bottom[1],bottom[2]+s*.035],'z',{page:rearPage,number:'07119900402',diameter:.012,length:.060,direction:[-.2,-.15,s*.95]});
  addPart('halfshaft','rear halfshaft and splined outer stub',g=>{tube(g,[[-1.33,.286,s*.20],[E36.rearAxle,cy,s*.62]],.014,M.machined);cylinder(g,.018,.090,[x,cy,s*.655],M.machined,'z',32);},'output_shaft',{direction:[-.1,-.28,s*.70]});
  for(const [end,xx,yy,zz]of [['inner',-1.33,.286,.20],['outer',E36.rearAxle,cy,.62]]){
   addPart('cv-'+end,end+' constant-velocity joint',g=>{ring(g,.048,.014,.050,[xx,yy,s*zz],M.iron,'z',48);},'output_shaft',{direction:[-.1,-.25,s*.85]});
   addPart('cv-boot-'+end,end+' halfshaft bellows and clamp bands',g=>{for(let i=0;i<6;i++)ring(g,.019+.015*(end==='inner'?i/5:1-i/5),.014,.008,[xx,yy,s*(zz+(end==='inner'?1:-1)*(.030+i*.009))],M.rubber,'z',32);},'output_shaft',{direction:[-.1,-.2,s*.9]});
  }
 }
}

export function buildE36AxleFittings(add,front,rear,M){
 for(const [i,at]of [[1,[1.31,.195,-.51]],[2,[1.31,.195,.51]],[3,[.94,.257,-.44]],[4,[.94,.257,.44]]])addBolt(add,'e36axle:front-subframe:bolt-'+i,'Front carrier M12×1.5×100 screw '+i,'e36axle:front-subframe',['front-suspension','suspension'],at,'y',M,{page:'front_axle_support_wishbone',number:'31116781023',diameter:.012,length:.100,sign:-1,direction:[0,-.72,at[2]<0?-.25:.25]});
 for(const [position,x]of [['front',-1.13],['rear',-1.51]])for(const [side,s]of [['left',-1],['right',1]]){
  const root='e36axle:rear-subframe:'+position+'-'+side,page='rear_axle_carrier',systems=['rear-suspension','suspension'];
  add(root+':bushing',position+' '+side+' rear carrier mounting bushing','e36axle:rear-subframe',systems,g=>ring(g,position==='front'?.03025:.03125,.007,.088,[x,.330,s*.46],M.rubber,'y',48),{page,direction:[-.10,-.45,s*.25]});
  add(root+':stopper',position+' '+side+' rear carrier stopper · 70 mm','e36axle:rear-subframe',systems,g=>ring(g,.035,.0065,.012,[x,.380,s*.46],M.iron,'y',48),{page,number:'33331132546',direction:[-.10,-.30,s*.3]});
  if(position==='rear')addBolt(add,root+':bolt',side+' rear carrier M12×1.5×116 bolt','e36axle:rear-subframe',systems,[x,.272,s*.46],'y',M,{page,number:'33326760361',diameter:.012,length:.116,sign:-1,direction:[-.1,-.85,s*.3]});
  else {add(root+':stud',side+' front rear-carrier threaded stud','e36axle:rear-subframe',systems,g=>cylinder(g,.006,.116,[x,.330,s*.46],M.machined,'y',24),{page,number:'33311136428',direction:[-.1,-.75,s*.3]});addNut(add,root+':nut',side+' front rear-carrier M12×1.5 nut','e36axle:rear-subframe',systems,[x,.272,s*.46],'y',M,{page,number:'33311133463',diameter:.012,sign:-1,direction:[-.1,-.85,s*.3]});}
 }
 for(const [axle,parent,r,x,y,z]of [['front',front,.012,1.32,.343,.579],['rear',rear,.0075,-1.58,.342,.55]]){
  const systems=[axle+'-suspension','suspension'],page=axle==='front'?'stabilizer_front':'stabilizer_rear',root='e36axle:'+axle+'-stabilizer';
  const endX=x+(axle==='front'?-.09:.21);
  add(root,axle+' anti-roll bar · '+(r*2000)+' mm',parent,systems,g=>tube(g,[[endX,y,-z],[x,y,-.42],[x+.06,y,-.30],[x+.06,y,.30],[x,y,.42],[endX,y,z]],r,M.iron,64),{page,direction:[0,-.55,0]});
  for(const [side,s]of [['left',-1],['right',1]]){
   const at=[x+.06,y,s*.30];
   add(root+':bush-'+side,side+' '+axle+' anti-roll-bar rubber bushing',root,systems,g=>ring(g,r+.009,r,.040,at,M.rubber,'z',40),{page,direction:[0,-.65,s*.2]});
   add(root+':clamp-'+side,side+' '+axle+' anti-roll-bar bracket',root,systems,g=>{ring(g,r+.013,r+.009,.036,at,M.iron,'z',32);for(const d of [-.026,.026])box(g,[.016,.006,.036],[at[0]+d,at[1]+.013,at[2]],M.iron,.002);},{page,direction:[0,-.75,s*.2]});
   add(root+':link-'+side,side+' '+axle+' anti-roll-bar drop link',parent,systems,g=>{link(g,[endX,y,s*z],[endX,y-.10,s*z],.008,M.iron);for(const yy of [y,y-.10])ring(g,.019,.005,.028,[endX,yy,s*z],M.rubber,'x',32);},{page,direction:[-.15,-.45,s*.7]});
   for(let i=0;i<2;i++)addBolt(add,root+':clamp-'+side+':bolt-'+(i+1),side+' '+axle+' stabilizer bracket screw '+(i+1),root+':clamp-'+side,systems,[at[0]+(i?.026:-.026),at[1]+.010,at[2]],'y',M,{page,diameter:.008,length:.025,sign:-1,direction:[0,-.88,s*.2]});
  }
 }
}

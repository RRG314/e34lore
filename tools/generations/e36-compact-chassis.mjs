import {Group,Mesh,MeshStandardMaterial,SphereGeometry,Vector3} from 'three';
import {box,cylinder,ring,tube,lathe,visualMaterials as M} from '../geometry/525i-visual-details.mjs';
import {loft,along} from '../geometry/525i-fabrication.mjs';
import {boltGeometry,fastenerFrame,nutGeometry} from './e36-fasteners.mjs';
import {patch} from '../geometry/vehicle-surfaces.mjs';
const steel=new MeshStandardMaterial({name:'Compact rear axle electrocoat',color:0x262c2f,metalness:.48,roughness:.5});
const alloy=new MeshStandardMaterial({name:'Compact differential alloy',color:0x8b949a,metalness:.68,roughness:.46});
export function buildCompactChassis(add,scope){
 const rear=scope('rear-axle','Compact semi-trailing-arm rear axle',['rear-suspension','suspension','differential']);
 const body=scope('structure','Floor, bulkhead and luggage structure',['body','underbody']);
 const fuel=scope('fuel','Compact fuel system',['fuel','underbody']);
 const exhaust=scope('exhaust','M42 single exhaust system',['exhaust','underbody']);
 const part=(key,name,parent,systems,draw,page,options={})=>add(key,name,parent,systems,draw,{page,direction:[-.2,-.35,.3],...options});
 const bolt=(key,name,parent,at,axis,d,l,af,page,options={})=>part(key,name,parent,['rear-suspension','suspension'],g=>boltGeometry(fastenerFrame(g,at,axis),M,{diameter:d,length:l,af}),page,options);
 part('e36driveshaft:rear-shaft','Compact rear propeller shaft and universal joint',scope('driveshaft','Compact propeller shaft',['driveshaft','underbody']),['driveshaft','underbody'],g=>{
  tube(g,[[-.59,.303,0],[-.96,.312,0]],.023,steel);
  for(const s of [-1,1]){box(g,[.060,.015,.018],[-1.011,.3135+s*.030,0],steel,.006);box(g,[.038,.020,.014],[-1.043,.3135,s*.031],steel,.005);cylinder(g,.009,.027,[-1.035,.3135+s*.030,0],M.machined,'y',32);}
  cylinder(g,.007,.073,[-1.035,.3135,0],M.machined,'z',32);ring(g,.043,.015,.011,[-1.065,.3135,0],steel,'x',48);
 },'drive_shaft_center_bearing_universal_joint',{direction:[0,-.5,.3]});
 part('e36axle:rear-subframe','Compact rear carrier · two body mountings',rear,['rear-suspension'],g=>{
  loft(g,[[[-.91,.270,-.51],.046,.046],[[-.96,.263,-.28],.040,.042],[[-1.00,.25,0],.043,.045],[[-.96,.263,.28],.040,.042],[[-.91,.270,.51],.046,.046]],steel,{sides:16,up:[0,1,0],roundness:.45});
  for(const s of [-1,1]){ring(g,.047,.034,.071,[-.91,.282,s*.51],steel,'y',48);for(const z of [s*.27,s*.57]){box(g,[.064,.062,.009],[-.91,.245,z-.023],steel,.006);box(g,[.064,.062,.009],[-.91,.245,z+.023],steel,.006);}}
 },'rear_axle_support_wheel_suspension',{number:'33311090957'});
 for(const [side,s]of [['left',-1],['right',1]]){
  part('e36compact:carrier-bush-'+side,side+' rear carrier body bushing','e36axle:rear-subframe',['rear-suspension'],g=>{ring(g,.033,.0075,.071,[-.91,.282,s*.51],M.rubber,'y',48);ring(g,.036,.0075,.005,[-.91,.32,s*.51],steel,'y',40);},'rear_axle_support_wheel_suspension',{number:'33311090946'});
  bolt('e36compact:carrier-stud-'+side,side+' carrier body stud','e36axle:rear-subframe',[-.91,.25,s*.51],'y',.014,.14,.022,'rear_axle_support_wheel_suspension',{number:'33321090951',direction:[0,-.6,s*.25]});
  part('e36compact:carrier-nut-'+side,side+' M14×1.5 carrier nut','e36axle:rear-subframe',['rear-suspension'],g=>nutGeometry(fastenerFrame(g,[-.91,.235,s*.51],[0,-1,0]),M,{diameter:.014,af:.022,flange:true}),'rear_axle_support_wheel_suspension',{number:'33331126136'});
  const arm='e36axle:rear-'+side+':central-arm',systems=['rear-suspension','suspension'],a=[-.95,.235,s*.27],b=[-.87,.235,s*.57],hub=[-1.35,.3135,s*.659];
  part(arm,side+' Compact semi-trailing arm',rear,systems,g=>{
   for(const pivot of [a,b])loft(g,[[pivot,.035,.036],[[-1.12,.255,s*.48],.047,.039],[hub,.059,.055]],steel,{sides:16,up:[0,1,0],roundness:.4});
   ring(g,.058,.036,.077,hub,steel,'z',64);
   const f=new Group();f.position.set(-1.19,.267,s*.45);g.add(f);cylinder(f,.078,.010,[0,0,0],steel,'y',64);ring(f,.082,.075,.018,[0,.011,0],steel,'y',64);
   for(const ss of [-1,1])tube(g,[[-1.27,.29,s*(.46+ss*.055)],[-1.13,.29,s*(.40+ss*.055)],[-.97,.25,s*(.34+ss*.055)]],.007,steel);
  },'rear_axle_support_wheel_suspension',{number:s<0?'33321091151':'33321091152',direction:[-.2,-.55,s*.7]});
  for(const [i,p]of[a,b].entries()){
   const axis=new Vector3(...b).sub(new Vector3(...a)).normalize().toArray();
   part('e36compact:arm-bush-'+side+'-'+i,side+' trailing-arm bushing '+(i+1)+' · 30 mm',arm,systems,g=>along(g,new Vector3(...p).addScaledVector(new Vector3(...axis),-.025).toArray(),new Vector3(...p).addScaledVector(new Vector3(...axis),.025).toArray(),(f,l)=>ring(f,.015,.006,.05,[0,l/2,0],M.rubber,'y',40)),'rear_axle_support_wheel_suspension',{number:'33329061945',direction:[0,-.3,s*.9]});
   bolt('e36compact:arm-bolt-'+side+'-'+i,side+' trailing-arm M12×1.5×90 bolt '+(i+1),arm,new Vector3(...p).addScaledVector(new Vector3(...axis),-.045).toArray(),axis,.012,.09,.019,'rear_axle_support_wheel_suspension',{number:'33321136406',direction:[.2,-.3,s]});
  }
  const p='e36axle:rear-'+side;
  part(p+':hub',side+' Compact rear wheel hub and 39 mm bearing seat',arm,['rear-suspension','braking'],g=>{
   const hub=lathe(g,[[.013,.635],[.0195,.635],[.0195,.676],[.028,.700],[.033,.730],[.071,.7455],[.071,.7515],[.0375,.7515],[.0375,.7575],[.0363,.7575],[.0363,.7725],[.013,.7725],[.013,.635]],M.machined,'z',80);hub.position.set(-1.35,.3135,0);if(s<0)hub.rotation.y=Math.PI;
   for(let i=0;i<5;i++){const a=i*Math.PI*2/5;cylinder(g,.006,.0018,[-1.35+Math.cos(a)*.060,.3135+Math.sin(a)*.060,s*.7524],steel,'z',24);}
  },'side_shaft_wheel_bearings',{number:'33411095768',direction:[0,0,s*.85]});
  part(p+':bearing',side+' Compact angular-contact wheel bearing · 39×72×37 mm',arm,['rear-suspension'],g=>{
   const at=[-1.35,.3135,s*.657];ring(g,.036,.031,.037,at,M.steel,'z',64);ring(g,.025,.0195,.037,at,M.machined,'z',64);
   const sphere=new SphereGeometry(.004,12,8);
   for(const z of [-.009,.009])for(let i=0;i<16;i++){const a=i*Math.PI/8;const ball=new Mesh(sphere,M.machined);ball.position.set(-1.35+Math.cos(a)*.028,.3135+Math.sin(a)*.028,s*.657+z);g.add(ball);}
   for(const dz of [-.0185,.0185])ring(g,.035,.020,.001,[-1.35,.3135,s*.657+dz],M.rubber,'z',64);
  },'side_shaft_wheel_bearings',{number:'33411124358',direction:[0,0,s]});
  part(p+':hub-nut',side+' output-shaft M22×1.5 collar nut',arm,['rear-suspension','differential'],g=>nutGeometry(fastenerFrame(g,[-1.35,.3135,s*.782],[0,0,s]),M,{diameter:.022,af:.030,flange:true}),'output_shaft',{number:'33411125664',direction:[0,0,s*1.1]});
  part(p+':hub-lockplate',side+' output-shaft collar-nut securing plate',arm,['rear-suspension','differential'],g=>ring(g,.021,.016,.0015,[-1.35,.3135,s*.773],M.steel,'z',32),'side_shaft_wheel_bearings',{number:'33411124945',direction:[0,0,s*1.15]});
  part(p+':bearing-circlip',side+' bearing retaining ring · 72×2.5 mm',arm,['rear-suspension'],g=>{const mesh=lathe(g,[[.037,0],[.0348,0],[.0348,.0025],[.037,.0025]],M.steel,'z',64,.16,Math.PI*2-.32);mesh.position.set(-1.35,.3135,s*.678);},'side_shaft_wheel_bearings',{number:'33411128346',direction:[0,0,s]});
  part(p+':spring',side+' rear coil spring',rear,systems,g=>{const pts=[];for(let i=0;i<=176;i++){const t=i/176,aa=t*6*Math.PI*2;pts.push([-1.19+Math.cos(aa)*.064,.284+t*.180,s*.45+Math.sin(aa)*.064]);}tube(g,pts,.0065,steel,180);},'single_components_for_rear_spring_strut',{direction:[-.1,.55,s*.6]});
  for(const [key,y]of [['lower',.278],['upper',.473]])part(p+':spring-pad-'+key,side+' rear '+key+' spring pad',rear,systems,g=>ring(g,.077,.030,.008,[-1.19,y,s*.45],M.rubber,'y',48),'single_components_for_rear_spring_strut',{direction:[-.1,key==='upper'?.7:.2,s*.6]});
  const bottom=[-1.40,.285,s*.66],top=[-1.49,.818,s*.60],shock=draw=>g=>along(g,bottom,top,draw);
  part(p+':shock',side+' rear shock absorber',rear,systems,shock((f,l)=>{cylinder(f,.022,l*.60,[0,l*.3,0],steel,'y',40);ring(f,.024,.0065,.033,[0,0,0],M.rubber,'z',40);}), 'single_components_for_rear_spring_strut',{direction:[-.15,.3,s*.9]});
  part(p+':shock-rod',side+' rear damper piston rod',rear,systems,shock((f,l)=>cylinder(f,.007,l*.48,[0,l*.73,0],M.machined,'y',32)),'single_components_for_rear_spring_strut');
  part(p+':shock-boot',side+' rear damper protection tube',rear,systems,shock((f,l)=>ring(f,.027,.023,l*.42,[0,l*.74,0],M.rubber,'y',36)),'single_components_for_rear_spring_strut');
  part(p+':shock-stop',side+' rear auxiliary spring',rear,systems,shock((f,l)=>{for(let i=0;i<5;i++)ring(f,.021-(i%2)*.003,.007,.014,[0,l*.76+i*.012,0],M.rubber,'y',28);}), 'single_components_for_rear_spring_strut');
  part(p+':shock-mount',side+' rear damper upper rubber support',rear,systems,shock((f,l)=>{ring(f,.042,.008,.025,[0,l,0],M.rubber,'y',48);box(f,[.093,.005,.054],[0,l+.012,0],steel,.01);}), 'single_components_for_rear_spring_strut',{direction:[-.1,.7,s*.6]});
  part(p+':shock-mount-gasket',side+' rear damper body gasket',rear,systems,shock((f,l)=>ring(f,.043,.009,.002,[0,l-.014,0],M.rubber,'y',48)),'single_components_for_rear_spring_strut');
  for(const [key,y,r,h,mat]of [['spacer',-.005,.013,.042,M.machined],['plate-lower',-.018,.031,.003,steel],['plate-upper',.017,.031,.003,steel],['cap',.044,.037,.022,M.plastic]])part(p+':shock-'+key,side+' rear damper '+key,rear,systems,shock((f,l)=>ring(f,r,.0075,h,[0,l+y,0],mat,'y',40)),'single_components_for_rear_spring_strut');
  part(p+':shock-rod-nut',side+' rear damper rod locking nut',rear,systems,shock((f,l)=>nutGeometry(fastenerFrame(f,[0,l+.026,0]),M,{diameter:.010,af:.017})),'single_components_for_rear_spring_strut');
  for(let i=0;i<2;i++)part(p+':shock-top-nut-'+(i+1),side+' rear damper upper M8 nut',rear,systems,shock((f,l)=>nutGeometry(fastenerFrame(f,[(i?.035:-.035),l+.017,0]),M,{diameter:.008,flange:true})),'single_components_for_rear_spring_strut');
  bolt(p+':shock-lower-bolt',side+' rear damper lower M12 bolt',rear,[bottom[0],bottom[1],bottom[2]+s*.03],'z',.012,.06,.018,'single_components_for_rear_spring_strut',{direction:[-.2,-.2,s]});
  part(p+':halfshaft',side+' Compact halfshaft and splined hub stub',rear,['rear-suspension','differential'],g=>{tube(g,[[-1.30,.3135,s*.19],[-1.35,.3135,s*.625]],.013,M.machined);cylinder(g,.013,.169,[-1.35,.3135,s*.7095],M.machined,'z',40);},'output_shaft',{direction:[-.1,-.3,s*.8]});
  for(const [key,xx,zz]of [['inner',-1.30,.19],['outer',-1.35,.625]]){
   part(p+':cv-'+key,side+' '+key+' constant-velocity joint',rear,['rear-suspension','differential'],g=>ring(g,key==='inner'?.05:.045,.014,.045,[xx,.3135,s*zz],steel,'z',48),'output_shaft');
   part(p+':cv-boot-'+key,side+' '+key+' CV boot',rear,['rear-suspension','differential'],g=>{for(let i=0;i<6;i++)ring(g,.018+(key==='inner'?.028:.023)*(key==='inner'?1-i/5:i/5),.013,.009,[xx,.3135,s*(zz+(key==='inner'?1:-1)*(.025+i*.009))],M.rubber,'z',32);},'output_shaft');
  }
  for(let i=0;i<6;i++){const aa=i*Math.PI/3;bolt(p+':cv-bolt-'+(i+1),side+' inner CV M8×40 flange screw '+(i+1),rear,[-1.30+Math.cos(aa)*.040,.3135+Math.sin(aa)*.040,s*.216],'z',.008,.040,.010,'output_shaft',{number:'33217522164',direction:[-.2,-.25,s*.9]});}
  for(let i=0;i<3;i++){const aa=(i*2+.5)*Math.PI/3;part(p+':cv-reinforcement-'+(i+1),side+' paired CV-screw reinforcement plate '+(i+1),rear,['differential','rear-suspension'],g=>{const f=box(g,[.045,.015,.002],[-1.30+Math.cos(aa)*.034641,.3135+Math.sin(aa)*.034641,s*.219],M.steel,.004);f.rotation.z=aa+Math.PI/2;},'output_shaft',{number:'33207522163'});}
  part('e36compact:shock-tower-'+side,side+' rear shock tower and body flange',body,['body','rear-suspension'],g=>{
   ring(g,.052,.044,.030,top,steel,'y',48);for(const z of [s*.563,s*.637])cylinder(g,.004,.028,[-1.49,.825,z],M.machined,'y',24);
  },'floor_panel_trunk_wheel_housing_rear');
 }
 part('e36axle:differential','Compact small-case differential housing',rear,['differential'],g=>{
  loft(g,[[[-1.49,.3135,0],.105,.115],[[-1.40,.3135,0],.116,.120],[[-1.22,.3135,0],.098,.09],[[-1.07,.3135,0],.045,.045]],steel,{sides:32,roundness:.65});
  for(const s of [-1,1])ring(g,.044,.014,.038,[-1.30,.3135,s*.167],M.machined,'z',48);
 },'rear_axle_drive',{direction:[-.3,-.5,0]});
 part('e36compact:diff-cover','Compact differential rear cover and single mounting ear','e36axle:differential',['differential'],g=>{box(g,[.018,.20,.23],[-1.495,.3135,0],alloy,.022);ring(g,.034,.022,.051,[-1.50,.413,0],alloy,'z',48);},'final_drive_cover_trigger_contact',{direction:[-.65,0,0]});
 part('e36compact:diff-mount','Differential rear mounting bushing','e36compact:diff-cover',['differential'],g=>ring(g,.022,.0065,.051,[-1.50,.413,0],M.rubber,'z',40),'final_drive_cover_trigger_contact');
 for(const s of [-1,1])part('e36compact:diff-carrier-stay-'+s,'Rear-carrier final-drive support stay',rear,['rear-suspension','differential'],g=>loft(g,[[[-.98,.29,s*.21],.025,.021],[[-1.20,.395,s*.085],.028,.024],[[-1.37,.395,s*.085],.028,.024]],steel,{sides:8,up:[0,1,0],roundness:.2}),'rear_axle_support_wheel_suspension');
 for(let i=0;i<4;i++)bolt('e36compact:diff-carrier-bolt-'+(i+1),'Final-drive carrier screw '+(i+1),'e36axle:differential',[-1.20-(i%2)*.17,.407,(i<2?-1:1)*.075],'y',.012,.045,.019,'rear_axle_drive',{direction:[0,.2,.2]});
 bolt('e36compact:diff-body-bolt','Single rear differential-cover mounting bolt','e36compact:diff-cover',[-1.50,.413,-.040],'z',.012,.080,.019,'final_drive_cover_trigger_contact',{direction:[0,0,.5]});
 part('e36compact:diff-body-bracket','Rear differential body mounting bracket',body,['body','differential'],g=>{for(const s of [-1,1])box(g,[.065,.052,.006],[-1.50,.431,s*.034],steel,.004);},'floor_panel_trunk_wheel_housing_rear');
 for(const [key,y]of [['fill',.345],['drain',.25]])part('e36axle:differential-'+key,'Differential '+key+' plug','e36compact:diff-cover',['differential'],g=>{ring(g,.011,.007,.012,[-1.507,y,.045],M.machined,'x',32);cylinder(g,.014,.004,[-1.517,y,.045],M.machined,'x',6);},'final_drive_cover_trigger_contact',{direction:[-.7,key==='fill'?.15:-.15,.2]});
 part('e36compact:diff-crown','Differential crown wheel · 168 mm', 'e36axle:differential',['differential'],g=>{ring(g,.084,.043,.024,[-1.325,.3135,-.027],M.machined,'z',80);for(let i=0;i<41;i++){const a=i*Math.PI*2/41;const f=box(g,[.007,.008,.023],[-1.325+Math.cos(a)*.082,.3135+Math.sin(a)*.082,-.027],M.steel,.001);f.rotation.z=a;}},'rear_axle_drive',{internal:true,direction:[0,.2,-.6]});
 for(const [key,z]of [['left',-.05],['right',.05]])part('e36compact:diff-side-gear-'+key,'Differential '+key+' side gear','e36axle:differential',['differential'],g=>ring(g,.039,.015,.022,[-1.30,.3135,z],M.machined,'z',40),'rear_axle_drive',{internal:true});
 part('e36compact:diff-pinion','Differential input pinion and flange','e36axle:differential',['differential'],g=>{cylinder(g,.016,.190,[-1.17,.3135,0],M.machined,'x',40);ring(g,.043,.016,.012,[-1.065,.3135,0],M.steel,'x',40);},'rear_axle_drive',{internal:true,direction:[.5,-.25,0]});
 for(let i=0;i<8;i++){const a=i*Math.PI/4;bolt('e36compact:diff-cover-bolt-'+(i+1),'Differential cover screw '+(i+1),'e36compact:diff-cover',[-1.515,.3135+Math.cos(a)*.085,Math.sin(a)*.10],'x',.008,.028,.013,'final_drive_cover_trigger_contact');}
 for(const [key,y]of [['fill',.345],['drain',.25]])part('e36axle:differential-'+key+'-seal','Differential '+key+' sealing washer','e36compact:diff-cover',['differential'],g=>ring(g,.013,.009,.0015,[-1.510,y,.045],M.machined,'x',32),'final_drive_cover_trigger_contact');
 part('e36compact:rear-stabilizer','Compact rear anti-roll bar',rear,['rear-suspension'],g=>tube(g,[[-1.25,.28,-.55],[-1.05,.24,-.48],[-1.02,.24,0],[-1.05,.24,.48],[-1.25,.28,.55]],.008,steel),'stabilizer_rear');
 for(const [side,s]of [['left',-1],['right',1]]){
  part('e36compact:rear-stabilizer-link-'+side,side+' rear stabilizer drop link',rear,['rear-suspension'],g=>{
   tube(g,[[-1.25,.28,s*.55],[-1.25,.35,s*.55]],.008,steel);for(const y of [.28,.35])ring(g,.016,.006,.023,[-1.25,y,s*.55],M.rubber,'z',32);
  },'stabilizer_rear');
  part('e36compact:rear-stabilizer-bush-'+side,side+' rear stabilizer mounting bush and strap',rear,['rear-suspension'],g=>{ring(g,.017,.008,.025,[-1.04,.24,s*.39],M.rubber,'z',32);ring(g,.019,.017,.030,[-1.04,.24,s*.39],steel,'z',32);},'stabilizer_rear');
 }
 for(const s of [-1,1]){
  part('e36compact:floor-'+(s<0?'left':'right'),'Stamped '+(s<0?'left':'right')+' floor pan',body,['body','underbody'],g=>{
   patch(g,steel,(u,v)=>{const x=-.86+u*1.58,z=s*(.13+v*.59);const toe=Math.max(0,(x-.48)/.24);return[x,.247+toe*.20+.004*Math.sin(v*Math.PI*8)**2,z];},64,28);
   for(let i=0;i<4;i++)tube(g,[[-.75,.25,s*(.23+i*.115)],[.38,.25,s*(.23+i*.115)],[.68,.415,s*(.23+i*.115)]],.005,steel);
  },'floor_panel_trunk_wheel_housing_rear',{direction:[0,-.65,s*.3]});
  part('e36compact:sill-inner-'+s,'Inner sill reinforcement',body,['body','underbody'],g=>box(g,[2.10,.09,.052],[-.20,.29,s*.75],steel,.012),'single_components_for_body_side_frame');
  for(const [i,x]of[-.44,.03].entries())part('e36compact:seat-crossmember-'+s+'-'+i,'Front seat mounting crossmember',body,['body','interior'],g=>{box(g,[.068,.040,.48],[x,.267,s*.40],steel,.007);for(const z of [s*.20,s*.60])ring(g,.011,.0045,.006,[x,.290,z],M.machined,'y',32);},'floor_panel_trunk_wheel_housing_rear');
 }
 part('e36compact:tunnel','Transmission tunnel and propeller-shaft cover',body,['body','underbody'],g=>{
  patch(g,steel,(u,v)=>{const x=-.90+u*1.65,a=v*Math.PI;const r=x>.0?.185:.105;return[x,.235+Math.sin(a)*r,Math.cos(a)*r];},64,32);
 },'floor_panel_trunk_wheel_housing_rear',{direction:[0,-.8,0]});
 part('e36compact:bulkhead','Compact front bulkhead and toe-board',body,['body','underbody'],g=>{
  patch(g,steel,(u,v)=>{const z=(v*2-1)*.70;return[.735+.045*(1-u),.425+u*.38,z];},16,24);
  for(const s of [-1,1])tube(g,[[.76,.43,s*.6],[.75,.65,s*.62],[.735,.80,s*.54]],.012,steel);
 },'front_body_parts',{direction:[.45,.15,0]});
 part('e36luggage:floor','Compact luggage floor and rear crossmember',body,['body','luggage-trim'],g=>{box(g,[.80,.007,1.20],[-1.63,.454,0],steel,.009);for(let i=0;i<7;i++)box(g,[.73,.009,.018],[-1.63,.447,-.54+i*.18],steel,.004);},'floor_panel_trunk_wheel_housing_rear',{direction:[-.3,-.35,0]});
 part('e36luggage:floor-cover','Luggage floor carpet and tool-access cover','e36assembly:cabin',['interior','luggage-trim'],g=>box(g,[.72,.013,1.17],[-1.63,.467,0],M.carpet||M.rubber,.009),'trim_panel_luggage_compartment',{cabin:true,direction:[-.2,.7,0]});
 part('e36luggage:spare-carrier','Underfloor spare-wheel tray and lifting rod',body,['underbody','luggage-trim'],g=>{ring(g,.307,.295,.018,[-1.81,.185,0],steel,'y',72);for(const x of [-1.99,-1.63])tube(g,[[x,.20,-.27],[x,.175,-.18],[x,.175,.18],[x,.20,.27]],.008,steel);cylinder(g,.005,.24,[-1.81,.33,0],M.machined,'y',24);},'spare_wheel_mounting',{direction:[-.2,-.5,0]});
 part('e36luggage:spare-wheel','Temporary spare wheel · 3.5B×15 · T125/90 R15','e36luggage:spare-carrier',['underbody','luggage-trim'],g=>{ring(g,.1905,.055,.10,[-1.81,.25,0],steel,'y',72);const f=lathe(g,[[.1905,-.052],[.245,-.0625],[.303,-.045],[.303,.045],[.245,.0625],[.1905,.052]],M.rubber,'y',80);f.position.set(-1.81,.25,0);},'spare_wheel_mounting',{direction:[0,-.7,0]});
 part('e36luggage:tool-tray','Tool tray, wheel-lowering tool and valve access','e36assembly:cabin',['interior','luggage-trim'],g=>{box(g,[.35,.025,.22],[-1.72,.445,0],M.plastic,.015);tube(g,[[-1.87,.465,-.04],[-1.60,.465,-.04],[-1.60,.465,.055]],.006,M.machined);cylinder(g,.022,.006,[-1.72,.463,.07],M.red||M.rubber,'y',32);},'tool_kit_lifting_jack',{behindTrim:true,direction:[-.2,.7,0]});
 part('e36compact:fuel-tank','Compact fuel tank with propeller-shaft saddle',fuel,['fuel','underbody'],g=>{for(const s of [-1,1])box(g,[.47,.16,.43],[-.76,.318,s*.25],M.plastic,.040);box(g,[.35,.04,.22],[-.76,.388,0],M.plastic,.012);},'plastic_fuel_tank',{direction:[-.2,-.6,.3]});
 for(const s of [-1,1]){
  part('e36compact:fuel-strap-'+s,'Fuel tank retaining strap',fuel,['fuel','underbody'],g=>tube(g,[[-.99,.38,s*.27],[-.99,.24,s*.27],[-.55,.24,s*.27],[-.53,.38,s*.27]],.009,steel),'plastic_fuel_tank');
  part('e36compact:fuel-access-'+s,'Fuel sender access cover','e36assembly:cabin',['fuel','interior'],g=>cylinder(g,.066,.003,[-.76,.409,s*.25],steel,'y',48),'fuel_supply',{behindTrim:true});
 }
 part('e36compact:filler-pipe','Fuel filler neck and breather',fuel,['fuel','underbody'],g=>{tube(g,[[-.875,.60,.80],[-.89,.56,.70],[-.85,.43,.60],[-.78,.39,.48]],.021,steel);tube(g,[[-.89,.63,.79],[-.91,.56,.72],[-.87,.45,.62],[-.80,.40,.50]],.007,M.rubber);},'fuel_tank_filler_pipe');
 part('e36compact:fuel-cap','Fuel filler cap and sealing ring','e36assembly:fuel-pocket',['fuel'],g=>{cylinder(g,.028,.018,[-.875,.60,.802],M.plastic,'z',40);box(g,[.034,.011,.012],[-.875,.60,.815],M.plastic,.004);ring(g,.029,.024,.003,[-.875,.60,.791],M.rubber,'z',40);},'fuel_tank_filler_pipe',{behindTrim:true,direction:[0,.1,.7]});
 part('e36compact:fuel-recess','Fuel filler pocket and drain','e36assembly:fuel-pocket',['fuel','body'],g=>{box(g,[.206,.206,.004],[-.875,.60,.765],M.plastic,.012);for(const s of [-1,1]){box(g,[.008,.206,.044],[-.875+s*.101,.60,.785],M.plastic,.004);box(g,[.206,.008,.044],[-.875,.60+s*.101,.785],M.plastic,.004);}},'fuel_tank_filler_pipe',{behindTrim:true,direction:[0,.1,.7]});
 part('e36compact:exhaust-front','M42 front exhaust and catalytic converter',exhaust,['exhaust','underbody'],g=>{tube(g,[[.80,.30,.24],[.48,.18,.26],[.10,.18,-.34],[-.26,.18,-.39]],.025,M.steel);cylinder(g,.065,.36,[-.15,.18,-.39],M.steel,'x',40);},'catalytic_converter_front_silencer',{direction:[0,-.65,.35]});
 part('e36compact:exhaust-rear','Compact rear silencer and tailpipe',exhaust,['exhaust','underbody'],g=>{tube(g,[[-.32,.18,-.39],[-.8,.18,-.51],[-1.24,.18,-.51]],.025,M.steel);box(g,[.52,.14,.29],[-1.62,.24,-.51],M.steel,.050);tube(g,[[-1.87,.24,-.51],[-2.08,.23,-.51]],.030,M.steel);},'rear_silencer',{direction:[-.2,-.7,.4]});
 for(let i=0;i<4;i++)part('e36compact:exhaust-hanger-'+i,'Exhaust rubber mounting '+(i+1),exhaust,['exhaust','underbody'],g=>ring(g,.022,.009,.018,[-.30-i*.48,.29,-.51],M.rubber,'z',32),'rear_silencer');
 for(const [side,s]of [['left',-1],['right',1]]){
  const door='e36body:door-'+side;
  for(const [i,y]of[.48,.77].entries()){
   part(door+':hinge-'+i,side+' door hinge leaf '+(i+1),door,['body'],g=>{box(g,[.047,.026,.035],[.793,y,s*.76],alloy,.004);cylinder(g,.006,.045,[.805,y,s*.76],M.machined,'y',24);},'front_door_hinge_door_brake',{exterior:true});
   for(let j=0;j<2;j++)bolt(door+':hinge-bolt-'+i+'-'+j,side+' door hinge bolt',door,[.795,y+(j?.02:-.02),s*.77],'z',.008,.022,.013,'front_door_hinge_door_brake',{direction:[0,0,s*.7]});
  }
  for(let i=0;i<10;i++)part(door+':trim-clip-'+(i+1),side+' door-card retainer '+(i+1),door,['interior','door-trim-front-'+side],g=>{const x=-.49+(i%5)*.30,y=i<5?.34:.69;ring(g,.005,.002,.009,[x,y,s*.770],M.plastic,'z',20);},'door_trim_panel',{behindTrim:true,direction:[0,.1,s*.9]});
  for(let i=0;i<4;i++)bolt('e36cabin:seat-'+side+':mount-bolt-'+i,side+' front seat floor mounting bolt '+(i+1),'e36assembly:cabin',[-.44+(i%2)*.47,.292,s*(i<2?.20:.60)],'y',.010,.030,.016,'front_seat_rail',{cabin:true});
  part('e36cabin:rear-side-trim-'+side+':rivet',side+' rear side-trim expanding rivet','e36cabin:rear-side-trim-'+side,['interior','luggage-trim'],g=>{cylinder(g,.004,.014,[-1.40,.64,s*.72],M.plastic,'z',24);cylinder(g,.007,.002,[-1.40,.64,s*.727],M.plastic,'z',24);},'lateral_trim_panel',{behindTrim:true});
 }
 return {rear,body};
}

import {steeringBadge} from './steering-badge.mjs';
import {T,M,box,cylinder,ring,tube,lathe,pin,loft,patch,hardware,facing,roundel} from './e92-build-common.mjs';
import {instrumentText} from './instrument-lettering.mjs';

function dial(g,x,y,z,r,max,label){
 cylinder(g,r+.003,.012,[x,y,z],M.polished,'x',40);cylinder(g,r,.003,[x-.008,y,z],M.dark,'x',40);
 for(let i=0;i<=40;i++){const a=(-.76+i/40*1.52)*Math.PI,outer=r*.91,inner=r*(i%5===0?.73:.83);pin(g,[x-.011,y+Math.cos(a)*outer,z+Math.sin(a)*outer],[x-.011,y+Math.cos(a)*inner,z+Math.sin(a)*inner],i%5===0?.0007:.00035,M.lamp,5);if(i%5===0)instrumentText(g,String(Math.round(i/40*max)),[x-.012,y+Math.cos(a)*r*.58,z+Math.sin(a)*r*.58],r*.13,M.lamp);}
 pin(g,[x-.014,y,z],[x-.014,y-r*.55,z-r*.35],.0009,M.red,6);cylinder(g,.004,.004,[x-.014,y,z],M.dark,'x',16);instrumentText(g,label,[x-.012,y-r*.31,z],r*.10,M.lamp);
}
export function e92Interior({add,assembly,panels,sidePoint,topPoint}){
 const cabin=assembly('e92:interior','Red leather cabin and controls','vehicle',['system:interior'],'Red leather sports seats and door trim, carbon-pattern trim, suede three-spoke wheel and tall manual shifter follow the customer photograph. Concealed fixings and seat structure are representative.');
 const dash=assembly('e92:dashboard','Dashboard, instruments and lower trim',cabin,['system:interior']);
 const o={parent:cabin,systems:['system:interior'],sources:['fim-build'],basis:'photo-matched',cabinVisible:true};
 add('e92:carpet','Formed carpet, footwells and tunnel cover',g=>{
  for(const s of [-1,1]){
   box(g,[1.50,.018,.53],[-.10,.306,s*.45],M.carpet,.015);
   loft(g,[[[.42,.31,s*.43],.26,.009],[[.60,.42,s*.43],.26,.009],[[.64,.60,s*.43],.25,.01]],M.carpet,{sides:16,roundness:.3});
   box(g,[.47,.018,.48],[-.86,.32,s*.43],M.carpet,.015);
   box(g,[1.62,.08,.025],[-.11,.34,s*.73],M.trim,.008);
  }
  loft(g,[[[-1.06,.35,0],.115,.08],[[-.4,.38,0],.156,.105],[[.18,.44,0],.21,.14],[[.65,.49,0],.23,.16]],M.carpet,{sides:28,wall:.005,roundness:.5});
 },{...o,shift:[0,.65,0]});
 add('e92:dashboard:pad','Curved dashboard upper pad and passenger fascia',g=>{
  loft(g,[[[.60,.856,-.71],.125,.047],[[.59,.89,-.36],.16,.052],[[.59,.878,.20],.17,.048],[[.60,.849,.70],.13,.042]],M.trim,{sides:28,roundness:.42});
  box(g,[.07,.115,1.31],[.49,.79,0],M.trim,.035);
  for(const s of [-1,1])box(g,[.15,.26,.075],[.57,.70,s*.68],M.trim,.022);
 },{...o,parent:dash,shift:[0,1.2,0]});
 add('e92:dashboard:return','Dashboard return beneath the windscreen',g=>facing(patch(g,M.trim,(u,v)=>{const z=(v-.5)*1.25;return[.63+u*.30,.886+u*.035-.015*(z/.625)**2,z];},24,32),[0,1,0]),{...o,parent:dash,shift:[0,1.25,0]});
 add('e92:dashboard:carbon','Carbon-pattern dashboard trim and control fascia',g=>{box(g,[.012,.052,.65],[.448,.816,.32],M.carbon,.009);box(g,[.016,.052,.23],[.448,.816,-.58],M.carbon,.009);},{...o,parent:dash,shift:[-.3,1.0,.2]});
 add('e92:dashboard:cluster-hood','Twin-dial instrument binnacle',g=>{
  facing(patch(g,M.trim,(u,v)=>{const a=-.04*Math.PI+v*1.08*Math.PI,r=.231*(1-.17*u);return[.407+u*.24,.885+.104*Math.sin(a)*(1-.42*u),-.35+r*Math.cos(a)];},28,40),[0,1,0]);box(g,[.012,.114,.43],[.455,.892,-.35],M.trim,.025);
 },{...o,parent:dash,shift:[0,1.4,-.25]});
 add('e92:dashboard:instruments','Speedometer, tachometer and driver display',g=>{
  dial(g,.443,.907,-.447,.054,260,'km/h');dial(g,.443,.907,-.267,.054,80,'100/min');box(g,[.003,.026,.067],[.430,.872,-.355],M.red,.002);
 },{...o,parent:dash,shift:[-.3,1.6,-.25]});
 add('e92:dashboard:glovebox','Glove-box lid, handle and hinge barrels',g=>{box(g,[.029,.176,.48],[.50,.674,.387],M.trim,.018);box(g,[.014,.014,.09],[.477,.739,.39],M.steel,.004);for(const z of [.20,.57]){cylinder(g,.007,.03,[.53,.59,z],M.dark,'z',18);hardware(g,[.53,.59,z],'x',.003,.02);}},{...o,parent:dash,shift:[-.15,.7,.55]});
 add('e92:dashboard:glovebox-bin','Glove-box inner bin and damper',g=>{box(g,[.16,.008,.45],[.60,.60,.39],M.trim,.005);box(g,[.008,.14,.45],[.68,.668,.39],M.trim,.006);for(const z of [.16,.62])box(g,[.16,.11,.008],[.60,.65,z],M.trim,.005);pin(g,[.56,.72,.64],[.55,.62,.64],.005,M.trim,14);},{...o,parent:dash,cabinVisible:true,shift:[0,1,.5]});
 add('e92:dashboard:knee-trim','Lower knee trim and steering-column closeout',g=>{box(g,[.055,.17,.50],[.58,.61,-.39],M.trim,.022);for(const z of [-.62,-.18])hardware(g,[.55,.54,z],'x',.003,.02);},{...o,parent:dash,shift:[0,.65,-.5]});
 const hvac=assembly('e92:hvac','Heating, air conditioning and ducts',cabin,['system:hvac']);
 const h={parent:hvac,systems:['system:hvac','system:interior'],sources:['bmw-e92-dimensions'],internal:true,behindTrim:true};
 for(const [id,name,at,size]of [['case-front','HVAC front case',[.67,.62,0],[.10,.35,.43]],['case-rear','HVAC rear case',[.56,.62,0],[.10,.35,.43]],['heater-core','Heater core',[.62,.56,0],[.045,.16,.24]],['evaporator','Evaporator matrix',[.62,.68,0],[.05,.15,.28]]])add('e92:hvac:'+id,name,g=>{box(g,size,at,id.includes('case')?M.trim:M.alloy,.018);if(!id.includes('case'))for(let i=0;i<18;i++)box(g,[size[0]+.002,.0015,size[2]-.01],[at[0],at[1]-size[1]*.45+i*size[1]/19,0],M.steel,.0004);},{...h,shift:[-.1,.5+(id==='case-front'?.2:0),id==='case-front'?-.45:.45]});
 add('e92:hvac:blower','Centrifugal blower motor and squirrel cage',g=>{cylinder(g,.045,.07,[.68,.73,.29],M.dark,'y',28);for(let i=0;i<36;i++){const a=i*Math.PI/18;const p=box(g,[.005,.07,.014],[.68+.065*Math.cos(a),.73,.29+.065*Math.sin(a)],M.trim,.001);p.rotation.y=-a;}for(const y of [.69,.77])ring(g,.074,.046,.005,[.68,y,.29],M.trim,'y',40);},{...h,shift:[0,.85,.55]});
 for(const s of [-1,1]){
  add('e92:hvac:ducts-'+s,(s<0?'Left':'Right')+' demister and footwell ducts',g=>{for(const [from,to,r]of [[[.61,.75,0],[.65,.91,s*.48],.031],[[.60,.70,s*.15],[.48,.81,s*.60],.029],[[.60,.52,s*.15],[.48,.38,s*.35],.027],[[-.20,.38,s*.16],[-.65,.34,s*.27],.021]])tube(g,[from,[(from[0]+to[0])/2,(from[1]+to[1])/2,s*.25],to],r,M.trim,25);},{...h,shift:[0,1,s*.6]});
  add('e92:dashboard:vent-'+s,(s<0?'Left':'Right')+' dashboard vent and demister',g=>{box(g,[.018,.062,.13],[.447,.814,s*.60],M.dark,.010);for(let i=0;i<6;i++)box(g,[.017,.002,.11],[.435,.792+i*.008,s*.60],M.trim,.0008);box(g,[.032,.006,.25],[.68,.908,s*.41],M.dark,.004);for(let i=0;i<14;i++)box(g,[.029,.001,.003],[.68,.912,s*.41+(i-6.5)*.015],M.trim,.0005);},{...o,parent:dash,systems:['system:interior','system:hvac'],shift:[-.1,1.1,s*.4]});
 }
 add('e92:hvac:fascia','Central vents, radio and dual-zone climate panel',g=>{
  box(g,[.04,.25,.34],[.48,.708,0],M.trim,.012);
  for(const s of [-1,1]){box(g,[.013,.056,.136],[.452,.809,s*.085],M.dark,.005);for(let i=0;i<6;i++)box(g,[.014,.002,.123],[.442,.786+i*.008,s*.085],M.trim,.0008);}
  for(const y of [.69,.744]){box(g,[.010,.037,.30],[.452,y,0],M.dark,.004);for(const z of [-.115,.115]){cylinder(g,.012,.010,[.438,y,z],M.polished,'x',24);cylinder(g,.009,.012,[.433,y,z],M.trim,'x',20);}}
  for(let i=0;i<7;i++)box(g,[.006,.009,.019],[.435,.65,-.09+i*.03],M.dark,.002);
 },{...o,parent:hvac,systems:['system:interior','system:hvac','system:electrical'],shift:[-.3,.9,0]});
 add('e92:hvac:seals-clips','HVAC case seals, spring clips and screws',g=>{for(const z of [-.22,.22]){tube(g,[[.55,.46,z],[.55,.78,z],[.68,.78,z]],.003,M.gasket,20);for(const y of [.48,.62,.76]){box(g,[.025,.013,.004],[.615,y,z],M.steel,.001);hardware(g,[.61,y,z],'z',.003,.02);}}},{...h,shift:[0,1.1,.8]});
 const console=assembly('e92:console','Carbon console and tall manual shifter',cabin,['system:interior','system:transmission']);
 add('e92:console:base','Tapered centre-console cheeks and front transition',g=>{
  loft(g,[[[-.57,.435,0],.13,.05],[[-.15,.47,0],.14,.055],[[.20,.48,0],.17,.055],[[.44,.60,0],.18,.08]],M.trim,{sides:24,roundness:.28,wall:.007});
  box(g,[.46,.010,.269],[-.08,.527,0],M.carbon,.017);
 },{...o,parent:console,shift:[0,.7,.25]});
 add('e92:console:shift-boot','Stitched leather manual shift gaiter',g=>{const p=lathe(g,[[.065,0],[.065,.008],[.051,.022],[.046,.04],[.023,.075],[.018,.085]],M.suede,'y',40);p.scale.z=1.14;p.position.set(.115,.535,0);for(const s of [-1,1])tube(g,[[.16,.54,s*.045],[.14,.575,s*.030],[.115,.615,s*.015]],.0009,M.leather,16);},{...o,parent:console,shift:[0,.9,0]});
 add('e92:console:shifter','Tall polished manual shift lever',g=>{pin(g,[.115,.59,0],[.12,.79,0],.0065,M.polished,20);cylinder(g,.014,.052,[.12,.796,0],M.polished,'y',28);cylinder(g,.012,.006,[.12,.825,0],M.dark,'y',24);},{...o,parent:console,systems:['system:interior','system:transmission'],shift:[0,1.1,0],description:'Tall polished manual shifter observed in the customer photo. Manufacturer, short-shift mechanism and gearbox model are unconfirmed.'});
 add('e92:console:handbrake','Carbon-pattern handbrake grip and stitched gaiter',g=>{pin(g,[-.38,.48,-.12],[-.09,.59,-.12],.012,M.dark,20);pin(g,[-.22,.54,-.12],[-.09,.59,-.12],.016,M.carbon,24);box(g,[.16,.035,.06],[-.35,.49,-.12],M.suede,.009);},{...o,parent:console,systems:['system:interior','system:brakes'],shift:[0,.85,-.2]});
 add('e92:console:armrest','Red leather armrest and rear console outlets',g=>{box(g,[.30,.065,.26],[-.39,.61,0],M.leather,.027);box(g,[.025,.12,.24],[-.57,.48,0],M.trim,.012);for(let i=0;i<5;i++)box(g,[.006,.003,.18],[-.585,.46+i*.01,0],M.dark,.001);},{...o,parent:console,shift:[-.25,.9,0]});
 add('e92:console:fasteners','Console mounting screws and trim clips',g=>{for(const x of [-.51,.30])for(const z of [-.12,.12])hardware(g,[x,.50,z],'y',.003,.025);},{...o,parent:console,behindTrim:true,shift:[0,1.1,.25]});
 const steering=assembly('e92:column','Steering wheel, column and pedal box',cabin,['system:interior','system:steering']);
 add('e92:column:shaft','Steering column and lower universal joints',g=>{pin(g,[.25,.82,-.35],[.62,.58,-.35],.015,M.steel,24);pin(g,[.62,.58,-.35],[1.49,.32,-.26],.009,M.steel,24);for(const p of [[.62,.58,-.35],[1.10,.40,-.29]])cylinder(g,.019,.025,p,M.steel,'z',20);},{...o,parent:steering,systems:['system:interior','system:steering'],behindTrim:true,shift:[.15,.8,-.3]});
 add('e92:column:shrouds','Upper and lower steering-column trim',g=>{loft(g,[[[.28,.81,-.35],.068,.037],[[.50,.71,-.35],.075,.049]],M.trim,{sides:24,roundness:.4});for(const s of [-1,1]){pin(g,[.37,.79,-.35+s*.06],[.32,.81,-.35+s*.16],.007,M.trim,16);box(g,[.05,.022,.042],[.32,.81,-.35+s*.17],M.trim,.008);}},{...o,parent:steering,shift:[0,1,-.4]});
 add('e92:steering-wheel','Suede three-spoke steering wheel with red top marker',g=>{
  const frame=new T.Group();frame.rotation.z=-.48;frame.position.set(.245,.835,-.35);ring(frame,.176,.151,.030,[0,0,0],M.suede,'x',64);
  const blade=points=>{const shape=new T.Shape();points.forEach(([z,y],i)=>i?shape.lineTo(z,y):shape.moveTo(z,y));shape.closePath();const geo=new T.ExtrudeGeometry(shape,{depth:.024,bevelEnabled:true,bevelSize:.005,bevelThickness:.004,bevelSegments:3});geo.rotateY(Math.PI/2);geo.translate(-.018,0,0);frame.add(new T.Mesh(geo,M.trim));};
  for(const s of [-1,1])blade([[s*.045,.042],[s*.153,.032],[s*.149,-.010],[s*.054,-.024]]);
  blade([[-.036,-.042],[.036,-.042],[.023,-.151],[-.023,-.151]]);
  const hub=new T.Shape();hub.moveTo(-.071,.040);hub.quadraticCurveTo(-.065,.077,0,.075);hub.quadraticCurveTo(.067,.076,.074,.037);hub.lineTo(.068,-.031);hub.quadraticCurveTo(.042,-.066,0,-.067);hub.quadraticCurveTo(-.047,-.064,-.069,-.030);hub.closePath();
  const geo=new T.ExtrudeGeometry(hub,{depth:.038,bevelEnabled:true,bevelSize:.008,bevelThickness:.006,bevelSegments:4,curveSegments:28});geo.rotateY(Math.PI/2);geo.translate(-.048,0,0);frame.add(new T.Mesh(geo,M.trim));roundel(frame,[-.058,.005,0],'x',.024);
  box(frame,[.034,.008,.017],[0,.169,0],M.red,.002);for(const z of [-.11,.11])for(let i=0;i<3;i++)box(frame,[.004,.008,.014],[-.025,.032-i*.017,z],M.dark,.001);g.add(frame);
 },{...o,parent:steering,systems:['system:interior','system:steering'],shift:[-.25,1.2,-.4]});
 add('e92:steering-wheel:badge','Steering-wheel centre badge',g=>{const frame=new T.Group();frame.rotation.z=-.48;frame.position.set(.245,.835,-.35);steeringBadge(frame,[-.081,0,0],.024);g.add(frame);},{...o,parent:'e92:steering-wheel',systems:['system:interior','system:steering'],shift:[-.3,1.2,-.4]});
 add('e92:pedals','Pedal carrier and mounting cross-shaft',g=>{pin(g,[.61,.57,-.50],[.61,.57,-.22],.010,M.dark,20);for(const z of [-.50,-.22])hardware(g,[.61,.57,z],'x',.005,.025);},{...o,parent:steering,systems:['system:interior','system:transmission','system:brakes'],behindTrim:true,shift:[-.3,.5,-.3]});
 for(const [i,z]of [-.46,-.36,-.24].entries())add('e92:pedals:'+['clutch','brake','accelerator'][i],['Clutch pedal','Brake pedal','Floor-mounted accelerator'][i],g=>{
  const y=i===2?.38:.41;
  if(i<2)tube(g,[[.61,.57,z],[.565,.52,z],[.48,.47,z],[.43,y,z]],.005,M.dark,24);
  else box(g,[.035,.018,.042],[.48,.326,z],M.trim,.004);
  const pad=box(g,[.015,i===2?.12:.067,i===2?.041:.064],[i===2?.46:.43,y,z],M.dark,.008);pad.rotation.z=-.24;
  for(let j=0;j<(i===2?6:4);j++)box(g,[.004,.005,i===2?.029:.047],[(i===2?.45:.42),y+(j-(i===2?2.5:1.5))*.014,z],M.rubber,.001);
 },{...o,parent:'e92:pedals',systems:['system:interior','system:transmission','system:brakes'],shift:[-.3,.55,z]});

 for(const s of [-1,1]){
  const side=s<0?'left':'right',seat=assembly('e92:seat:'+side,(s<0?'Driver':'Passenger')+' red leather sport seat',cabin,['system:interior']);
  const z=s*.40;
  add(seat+':rails','Seat runners, crossframe and mounting bolts',g=>{for(const dz of [-.17,.17]){box(g,[.49,.028,.025],[-.16,.353,z+dz],M.dark,.005);for(const x of [-.38,.06])hardware(g,[x,.37,z+dz],'y',.006,.033);}for(const x of [-.32,0])pin(g,[x,.38,z-.17],[x,.38,z+.17],.008,M.steel,16);},{...o,parent:seat,basis:'illustrative',shift:[0,.5,s*.2]});
  add(seat+':base','Seat cushion, adjustable thigh support and side bolsters',g=>{
   loft(g,[[[-.39,.441,z],.185,.038],[[-.23,.459,z],.215,.046],[[.05,.477,z],.21,.043],[[.16,.474,z],.181,.032]],M.leather,{sides:32,roundness:.4});
   for(const dz of [-.18,.18])loft(g,[[[-.35,.47,z+dz],.031,.040],[[-.12,.497,z+dz],.039,.047],[[.10,.49,z+dz],.029,.027]],M.leather,{sides:22});
   box(g,[.13,.025,.30],[.135,.478,z],M.leather,.012);for(let i=0;i<3;i++)tube(g,[[-.28+i*.13,.494,z-.13],[-.28+i*.13,.50,z],[-.28+i*.13,.494,z+.13]],.001,M.dark,18);
  },{...o,parent:seat,shift:[0,1.0,s*.25]});
  add(seat+':back','Sculpted seat backrest and shoulder bolsters',g=>{
   loft(g,[[[-.39,.52,z],.193,.042],[[-.43,.69,z],.215,.055],[[-.50,.89,z],.194,.049],[[-.54,1.00,z],.157,.030]],M.leather,{sides:32,roundness:.4,up:[1,0,0]});
   for(const dz of [-.17,.17])loft(g,[[[-.37,.55,z+dz],.036,.039],[[-.40,.73,z+dz],.046,.060],[[-.50,.94,z+dz*.86],.031,.034]],M.leather,{sides:24,up:[1,0,0]});
   for(const y of [.61,.77,.90])tube(g,[[-.407-(y-.61)*.32,y,z-.13],[-.395-(y-.61)*.32,y+.004,z],[-.407-(y-.61)*.32,y,z+.13]],.0012,M.dark,18);
  },{...o,parent:seat,shift:[-.2,1.4,s*.25]});
  add(seat+':headrest','Contoured head restraint and chrome posts',g=>{for(const dz of [-.073,.073])pin(g,[-.54,.98,z+dz],[-.57,1.086,z+dz],.006,M.polished,16);loft(g,[[[-.56,1.055,z],.13,.036],[[-.58,1.12,z],.151,.051],[[-.60,1.19,z],.133,.033]],M.leather,{sides:32,roundness:.55,up:[1,0,0]});},{...o,parent:seat,shift:[-.2,1.8,s*.25]});
  add(seat+':back-shell','Seat rear shell and map pocket',g=>{box(g,[.025,.39,.34],[-.52,.75,z],M.trim,.025);box(g,[.022,.12,.29],[-.541,.63,z],M.trim,.018);},{...o,parent:seat,basis:'illustrative',shift:[-.45,1.3,s*.2]});
  add(seat+':controls','Seat adjustment panel, motors and hinge covers',g=>{box(g,[.39,.065,.035],[-.13,.405,z+s*.224],M.trim,.013);for(const x of [-.24,-.10])box(g,[.060,.014,.009],[x,.419,z+s*.245],M.dark,.004);for(const x of [-.28,-.05])cylinder(g,.017,.13,[x,.39,z],M.dark,'z',20);},{...o,parent:seat,basis:'illustrative',shift:[0,.6,s*.5]});
  const door=s<0?panels.left:panels.right;
  const cardPoint=(x,y,inset=.037)=>{x=Math.max(-.59,Math.min(.68,x));return[x,y,sidePoint(x,y,s)-s*inset];};
  add(door+':card','Contoured red leather door card',g=>{
   facing(patch(g,M.trim,(u,v)=>{const x=-.61+u*1.31,y=.34+v*.54;return cardPoint(x,y,.027+.012*Math.sin(v*Math.PI));},42,20),[0,0,-s]);
   facing(patch(g,M.leather,(u,v)=>{const x=-.57+u*1.21,y=.44+v*.35-.024*Math.sin(u*Math.PI);return cardPoint(x,y,.052+.025*Math.sin(v*Math.PI));},36,18),[0,0,-s]);
   tube(g,Array.from({length:30},(_,i)=>cardPoint(-.67+i*1.22/29,.838,.046)),.012,M.trim,30);
  },{...o,parent:door,systems:['system:interior','system:body'],shift:[0,.1,-s*.5]});
  add(door+':pull','Red armrest, door pull and window switches',g=>{tube(g,[cardPoint(-.27,.57,.05),cardPoint(-.13,.64,.10),cardPoint(.10,.64,.09),cardPoint(.22,.58,.05)],.021,M.leather,28);box(g,[.31,.037,.07],cardPoint(-.09,.55,.08),M.leather,.015);box(g,[.11,.010,.04],cardPoint(.08,.636,.09),M.dark,.004);},{...o,parent:door,shift:[0,.25,-s*.7]});
  add(door+':inner-handle','Interior chrome handle and carbon trim strip',g=>{tube(g,[cardPoint(.28,.738,.06),cardPoint(.31,.758,.08),cardPoint(.43,.758,.08)],.006,M.polished,18);tube(g,Array.from({length:24},(_,i)=>cardPoint(-.64+i*1.16/23,.778,.054)),.014,M.carbon,24);},{...o,parent:door,shift:[0,.3,-s*.65]});
  add(door+':speaker','Door woofer, tweeter and grille',g=>{for(const [x,y,r]of [[.40,.46,.065],[.42,.83,.024]]){cylinder(g,r,.008,cardPoint(x,y,.049),M.dark,'z',32);for(let i=-4;i<=4;i++)pin(g,cardPoint(x-r*.7,y+i*r*.14,.056),cardPoint(x+r*.7,y+i*r*.14,.056),.001,M.trim,6);}},{...o,parent:door,systems:['system:interior','system:electrical'],shift:[0,.15,-s*.7]});
  add(door+':clips','Door-card clips, perimeter seal and fixing screws',g=>{for(const x of [-.56,-.20,.25,.63])for(const y of [.36,.80]){const p=cardPoint(x,y,.022);cylinder(g,.005,.017,p,M.reservoir,'z',12);hardware(g,p,'z',.003,.018);}tube(g,[cardPoint(-.70,.36,.018),cardPoint(.56,.36,.018),cardPoint(.57,.85,.018),cardPoint(-.70,.85,.018),cardPoint(-.70,.36,.018)],.004,M.rubber,64);},{...o,parent:door,behindTrim:true,shift:[0,.1,-s*.85]});
  add('e92:rear-trim-'+s,'Rear side trim, belt guide and speaker · '+side,g=>{box(g,[.47,.38,.025],[-.96,.60,s*.735],M.trim,.018);box(g,[.32,.19,.027],[-.98,.62,s*.717],M.leather,.012);},{...o,shift:[-.15,.9,-s*.4]});
  add('e92:front-belt-'+s,'Front seat belt, upper guide and lower anchor · '+side,g=>{const top=[-.64,1.10,s*.65],low=[-.64,.34,s*.70],buckle=[-.30,.47,s*.22];tube(g,[top,[-.64,.79,s*.66],low],.010,M.wire,35);tube(g,[top,[-.44,.70,s*.44],buckle],.010,M.wire,35);for(const p of [top,low])hardware(g,p,'z',.007,.030);box(g,[.04,.05,.025],buckle,M.red,.005);},{...o,shift:[0,.6,-s*.25],basis:'illustrative',description:'Representative three-point belt geometry anchored to body structure, not the glazing. The guide and lower anchor attach to the body pillar and floor.'});
 }
 const rear=assembly('e92:rear-seat','Red rear bench and head restraints',cabin,['system:interior']);
 add('e92:rear-seat:base','Contoured rear bench cushion',g=>loft(g,[[[-.77,.42,0],.62,.048],[[-.94,.43,0],.64,.055],[[-1.08,.46,0],.60,.048]],M.leather,{sides:40,roundness:.35}),{...o,parent:rear,shift:[0,1,0]});
 add('e92:rear-seat:back','Split rear backrests and centre bolster',g=>{for(const s of [-1,1])loft(g,[[[-1.08,.49,s*.31],.29,.04],[[-1.18,.72,s*.31],.29,.048],[[-1.28,.89,s*.31],.26,.035]],M.leather,{sides:28,up:[1,0,0],roundness:.4});},{...o,parent:rear,shift:[-.4,1.3,0]});
 for(const s of [-1,1])add('e92:rear-seat:headrest-'+s,'Rear head restraint '+(s<0?'left':'right'),g=>{for(const dz of [-.07,.07])pin(g,[-1.27,.87,s*.32+dz],[-1.30,.96,s*.32+dz],.005,M.polished,12);box(g,[.10,.13,.27],[-1.31,.992,s*.32],M.leather,.035);},{...o,parent:rear,shift:[-.4,1.65,s*.2]});
 add('e92:parcel-shelf','Rear parcel shelf, loudspeakers and brake lamp',g=>{box(g,[.43,.021,1.30],[-1.42,.814,0],M.carpet,.015);for(const s of [-1,1])box(g,[.17,.012,.20],[-1.43,.83,s*.40],M.trim,.024);box(g,[.09,.035,.21],[-1.54,.84,0],M.trim,.010);box(g,[.005,.018,.17],[-1.588,.85,0],M.red,.002);},{...o,shift:[-.3,1.1,0]});
 add('e92:headliner','Moulded dark headliner',g=>facing(patch(g,M.suede,(u,v)=>topPoint(-1.12+u*1.24,(v-.5)*1.02,.026),44,32),[0,-1,0]),{...o,shift:[0,1.8,0]});
 for(const s of [-1,1]){

  add('e92:roof-fittings-'+s,'Sun visor, grab handle and roof fasteners · '+(s<0?'left':'right'),g=>{
   const visor=topPoint(.035,s*.30,.048);box(g,[.15,.016,.29],visor,M.suede,.014);
   const a=topPoint(-.22,s*.50,.027),b=topPoint(-.40,s*.50,.027);tube(g,[a,[a[0],a[1]-.035,a[2]-s*.027],[b[0],b[1]-.035,b[2]-s*.027],b],.008,M.trim,28);for(const p of [a,b])hardware(g,p,'y',.003,.012);
  },{...o,shift:[0,1.65,-s*.25]});
 }
 add('e92:rearview','Interior mirror and overhead console',g=>{box(g,[.15,.016,.16],[.07,topPoint(.07,0,.027)[1],0],M.trim,.018);pin(g,[.16,topPoint(.16,0,.03)[1],0],[.30,1.17,0],.009,M.trim,18);box(g,[.038,.07,.23],[.30,1.16,0],M.trim,.019);box(g,[.002,.052,.209],[.278,1.16,0],M.polished,.012);},{...o,shift:[0,1.55,0]});
 return cabin;
}

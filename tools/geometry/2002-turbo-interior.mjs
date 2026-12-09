import {steeringBadge} from './steering-badge.mjs';
import {T,M,box,cylinder,ring,tube,pin,loft,patch,bead,hardware,roundel,outward} from './2002-turbo-common.mjs';
import {instrumentText} from './instrument-lettering.mjs';

function dial(g,{at,radius=.041,max=240,step=20,label='',redFrom}){
 const [x,y,z]=at;
 cylinder(g,radius+.004,.009,at,M.chrome,'x',40);
 cylinder(g,radius,.003,[x-.006,y,z],M.dark,'x',40);
 for(let i=0;i<=max/(step/4);i++){
  const value=i*step/4,a=(-.75+value/max*1.5)*Math.PI;
  const r=radius*.89,inner=radius*(i%4===0?.73:.82),mat=redFrom!==undefined&&value>=redFrom?M.stripeRed:M.white;
  pin(g,[x-.009,y+r*Math.cos(a),z+r*Math.sin(a)],[x-.009,y+inner*Math.cos(a),z+inner*Math.sin(a)],i%4===0?.00065:.0003,mat,5);
  if(i%4===0)instrumentText(g,String(value),[x-.010,y+radius*.60*Math.cos(a),z+radius*.60*Math.sin(a)],radius*.16,M.white);
 }
 pin(g,[x-.012,y,z],[x-.012,y-radius*.55,z-radius*.48],.0008,M.stripeRed,6);
 cylinder(g,radius*.085,.005,[x-.013,y,z],M.dark,'x',20);
 if(label)instrumentText(g,label,[x-.011,y-radius*.35,z],radius*.10,M.white);
}
function upholstery(g,{x,y,z,width,length,back=false}){
 const group=new T.Group();group.position.set(x,y,z);
 if(back)group.rotation.z=.19;
 outward(patch(group,M.cloth,(u,v)=>{
  const xx=back?.012*Math.sin(u*Math.PI):(-.5+u)*length;
  const yy=back?(-.5+u)*length:.018+.020*Math.sin(u*Math.PI)+.012*Math.cos((v-.5)*Math.PI);
  return[xx,yy,(v-.5)*width];
 },22,20),back?[1,0,0]:[0,1,0]);
 for(const s of [-1,1]){
  const stations=back?
   [[[.0,-length*.48,s*width*.54],.040,.048],[[.012,0,s*width*.58],.05,.065],[[.0,length*.48,s*width*.51],.038,.044]]:
   [[[-length*.49,.0,s*width*.54],.040,.024],[[-length*.08,.024,s*width*.59],.048,.04],[[length*.49,.018,s*width*.55],.037,.028]];
  loft(group,stations,M.trim,{sides:20,roundness:.8,up:back?[1,0,0]:[0,1,0]});
 }
 for(let i=0;i<6;i++){
  const u=.09+i*.16;
  bead(group,M.dark,v=>back?[.012*Math.sin(u*Math.PI)+.001,(-.5+u)*length,(v-.5)*width*.96]:[(-.5+u)*length,.020+.020*Math.sin(u*Math.PI)+.012*Math.cos((v-.5)*Math.PI),(v-.5)*width*.96],.0008,18);
 }
 g.add(group);
}

export function turboInterior({add,assembly,panels,bodyPoint,topPoint,sourcePart,sourceIslands,pillarPoint,windscreenBase}){
 const cabin=assembly('e20:interior','Cabin, trim and controls','vehicle',['system:interior'], 'Period left-hand-drive cockpit with a red main instrument panel, separate clock and boost gauges, manual gear lever, sports seats and hand-operated windows.');
 const dashboard=assembly('e20:dashboard','Dashboard and instruments',cabin,['system:interior']);
 add('e20:dashboard:pad','Moulded dashboard upper pad',g=>{
  loft(g,[[[.64,.849,-.63],.14,.029],[[.65,.872,-.22],.205,.036],[[.65,.87,.24],.205,.036],[[.64,.849,.63],.14,.029]],M.trim,{sides:24,roundness:.40,up:[0,1,0]});
  box(g,[.10,.074,1.21],[.60,.785,0],M.trim,.024);
 },{parent:dashboard,systems:['system:interior'],cabinVisible:true,shift:[0,1.15,0]});
 add('e20:dashboard:cluster-hood','Main instrument binnacle and red fascia',g=>{
  box(g,[.125,.175,.48],[.522,.895,-.32],M.trim,.032);
  box(g,[.008,.133,.414],[.451,.884,-.32],M.fascia,.016);
 },{parent:dashboard,systems:['system:interior'],cabinVisible:true,shift:[-.12,1.35,-.15]});
 add('e20:dashboard:cluster','Speedometer, tachometer and combined instruments',g=>{
  dial(g,{at:[.439,.886,-.32],radius:.047,max:240,step:40,label:'km/h'});
  dial(g,{at:[.439,.886,-.445],radius:.039,max:80,step:20,label:'100/min',redFrom:64});
  dial(g,{at:[.439,.886,-.195],radius:.039,max:100,step:25,label:'FUEL / TEMP'});
  for(const z of [-.54,-.10]){cylinder(g,.011,.018,[.433,.92,z],M.chrome,'x',24);cylinder(g,.008,.021,[.424,.92,z],M.dark,'x',20);}
 },{parent:dashboard,systems:['system:interior','system:electrical'],cabinVisible:true,shift:[-.28,1.55,-.15]});
 add('e20:dashboard:auxiliary-gauges','Clock and Turbo boost gauge',g=>{
  box(g,[.052,.091,.19],[.48,.913,.08],M.trim,.012);
  dial(g,{at:[.447,.916,.035],radius:.034,max:12,step:3,label:'CLOCK'});
  dial(g,{at:[.447,.916,.126],radius:.034,max:10,step:2,label:'bar x 0.1',redFrom:6});
 },{parent:dashboard,systems:['system:interior','system:electrical'],cabinVisible:true,shift:[-.1,1.45,.25]});
 add('e20:dashboard:auxiliary-dials','Clock and boost-gauge instruments',g=>{
  dial(g,{at:[.447,.916,.035],radius:.034,max:12,step:3,label:'CLOCK'});
  dial(g,{at:[.447,.916,.126],radius:.034,max:10,step:2,label:'bar x 0.1',redFrom:6});
 },{parent:'e20:dashboard:auxiliary-gauges',systems:['system:interior','system:electrical'],cabinVisible:true,shift:[-.2,1.55,.25]});
 add('e20:dashboard:glovebox','Passenger glove-box door, latch and hinges',g=>{
  box(g,[.026,.158,.56],[.533,.735,.32],M.trim,.012);box(g,[.018,.015,.071],[.512,.796,.30],M.chrome,.003);
  for(const z of [.10,.54]){cylinder(g,.006,.03,[.54,.662,z],M.steel,'z',12);hardware(g,[.54,.66,z],'x',.003,.01);}
 },{parent:dashboard,systems:['system:interior'],cabinVisible:true,shift:[-.1,.8,.55]});
 add('e20:dashboard:glovebox-bin','Glove-box storage bin',g=>{
  box(g,[.12,.008,.51],[.63,.664,.32],M.trim,.003);box(g,[.008,.12,.51],[.69,.72,.32],M.trim,.004);for(const z of [.068,.572])box(g,[.12,.12,.008],[.63,.72,z],M.trim,.003);
 },{parent:dashboard,systems:['system:interior'],cabinVisible:true,shift:[.1,1,.4]});
 add('e20:dashboard:grab-rail','Passenger dashboard grab rail',g=>{
  tube(g,[[.538,.795,.01],[.50,.795,.05],[.50,.795,.56],[.54,.795,.60]],.008,M.trim,28);
 },{parent:dashboard,systems:['system:interior'],cabinVisible:true,shift:[-.2,1.05,.35]});
 add('e20:dashboard:heater-controls','Heating and fresh-air control sliders',g=>{
  box(g,[.025,.15,.44],[.54,.714,0],M.trim,.008);box(g,[.015,.040,.24],[.48,.744,-.075],M.dark,.005);
  for(const y of [.734,.750]){box(g,[.003,.003,.20],[.469,y,-.075],M.chrome,.0007);box(g,[.009,.009,.025],[.461,y,-.10],M.trim,.002);}
 },{parent:dashboard,systems:['system:interior','system:hvac'],cabinVisible:true,shift:[-.25,.8,0]});
 add('e20:dashboard:lower-panels','Lower dashboard trim and knee panels',g=>{
  for(const s of [-1,1]){box(g,[.035,.12,.40],[.60,.645,s*.40],M.trim,.014);box(g,[.025,.09,.40],[.57,.731,s*.40],M.trim,.01);box(g,[.13,.17,.07],[.58,.772,s*.657],M.trim,.019);box(g,[.12,.38,.012],[.65,.51,s*.666],M.carpet,.01);}
 },{parent:dashboard,systems:['system:interior'],cabinVisible:true,shift:[0,.7,0]});
 add('e20:dashboard:top-return','Dashboard return beneath the windscreen seal',g=>{
  outward(patch(g,M.trim,(u,v)=>{const z=(v-.5)*1.24,back=windscreenBase(z),x=.50+u*(back[0]-.50),y=.875*(1-u)+back[1]*u;return[x,y,z];},20,36),[0,1,0]);
 },{parent:dashboard,systems:['system:interior'],cabinVisible:true,shift:[0,1.3,0]});
 add('e20:dashboard:demisters','Windscreen demister slots and dashboard outlets',g=>{
  for(const side of [-1,1]){
   box(g,[.038,.005,.23],[.79,.899,side*.39],M.dark,.004);
   for(let i=0;i<10;i++)box(g,[.032,.0015,.002],[.79,.903,side*.39+(i-4.5)*.020],M.trim,.0005);
   box(g,[.008,.040,.17],[.538,.760,side*.39],M.dark,.004);
   for(let i=0;i<4;i++)box(g,[.009,.002,.15],[.532,.746+i*.008,side*.39],M.chrome,.0005);
  }
 },{parent:dashboard,systems:['system:interior','system:hvac'],cabinVisible:true,shift:[0,1.2,.2]});
 add('e20:interior:rearview-mirror','Interior rear-view mirror, stem and header mounting',g=>{
  const mount=topPoint(.35,0,-.021);box(g,[.033,.012,.040],mount,M.trim,.006);
  const end=[.365,mount[1]-.097,0];pin(g,mount,end,.005,M.dark,16);box(g,[.025,.065,.19],end,M.trim,.016);
  box(g,[.002,.052,.172],[end[0]-.014,end[1],0],M.chrome,.009);
 },{parent:cabin,systems:['system:interior'],cabinVisible:true,shift:[0,1.5,0]});
 const console=assembly('e20:console','Center console, gear lever and handbrake',cabin,['system:interior']);
 add('e20:console:sides','Formed center-console side cheeks and radio surround',g=>{
  const outline=new T.Shape();outline.moveTo(-.04,.50);outline.lineTo(.45,.52);outline.quadraticCurveTo(.50,.53,.50,.58);outline.lineTo(.50,.75);outline.lineTo(.40,.75);outline.lineTo(.29,.61);outline.lineTo(.08,.58);outline.lineTo(-.04,.56);outline.closePath();
  for(const side of [-1,1]){const geo=new T.ExtrudeGeometry(outline,{depth:.007,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:2});geo.translate(0,0,side*.112-.0035);g.add(new T.Mesh(geo,M.trim));}
  box(g,[.025,.139,.224],[.45,.675,0],M.trim,.009);box(g,[.008,.057,.20],[.434,.696,0],M.dark,.004);
  for(const z of [-.083,.083])cylinder(g,.008,.009,[.427,.696,z],M.chrome,'x',20);
  box(g,[.006,.015,.12],[.426,.698,0],M.chrome,.002);
  box(g,[.34,.009,.215],[.13,.563,0],M.trim,.005);
 },{parent:console,systems:['system:interior'],cabinVisible:true,shift:[0,.8,.15]});
 add('e20:console:shift-boot','Rubber concertina gear-lever gaiter',g=>{
  const profile=[[.047,-.006],[.050,0],[.038,.008],[.045,.014],[.030,.022],[.037,.028],[.023,.036],[.030,.042],[.015,.050],[.018,.057]];
  const geometry=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48);geometry.scale(1.05,1,1.12);const mesh=new T.Mesh(geometry,M.rubber);mesh.position.set(.15,.569,0);g.add(mesh);
 },{parent:console,systems:['system:interior'],cabinVisible:true,shift:[0,.9,0]});
 add('e20:console:gear-lever','Four-speed manual gear lever and rounded knob',g=>{
  pin(g,[.15,.605,0],[.17,.652,0],.006,M.chrome,18);
  const geo=new T.LatheGeometry([[0,-.018],[.014,-.017],[.021,-.006],[.022,.010],[.017,.020],[0,.024]].map(p=>new T.Vector2(...p)),40);
  const knob=new T.Mesh(geo,M.dark);knob.position.set(.17,.658,0);g.add(knob);
 },{parent:console,systems:['system:interior','system:transmission'],cabinVisible:true,shift:[0,1.15,0]});
 add('e20:console:handbrake','Handbrake lever, button and gaiter',g=>{
  pin(g,[-.33,.48,-.085],[-.03,.55,-.085],.009,M.steel,20);pin(g,[-.14,.526,-.085],[-.025,.553,-.085],.014,M.trim,24);box(g,[.16,.026,.055],[-.29,.475,-.085],M.rubber,.008);
 },{parent:console,systems:['system:interior','system:brakes'],cabinVisible:true,shift:[-.15,.8,-.15]});
 add('e20:console:shift-linkage','Shift lever carrier and selector rod',g=>{
  pin(g,[.15,.51,0],[.15,.47,0],.007,M.steel,16);pin(g,[.15,.47,0],[.32,.47,0],.005,M.steel,14);box(g,[.18,.008,.07],[.17,.507,0],M.steel,.004);
 },{parent:console,systems:['system:transmission','system:interior'],behindTrim:true,shift:[0,-.4,.25]});
 add('e20:interior:carpet','Formed cabin carpet and footwells',g=>{
  for(const s of [-1,1]){
   box(g,[1.45,.013,.55],[-.08,.297,s*.407],M.carpet,.012);
   loft(g,[[[.42,.30,s*.38],.27,.008],[[.58,.38,s*.38],.27,.009],[[.705,.57,s*.38],.27,.011],[[.705,.68,s*.38],.27,.009]],M.carpet,{sides:12,roundness:.20});
   box(g,[.51,.012,.40],[-.81,.31,s*.37],M.carpet,.01);
  }
  outward(patch(g,M.carpet,(u,v)=>{const z=(v-.5)*1.26,low=Math.abs(z)<.19?.54:.32;return[.712,low+u*(.70-low),z];},16,36),[-1,0,0]);
  loft(g,[[[-.84,.36,0],.106,.06],[[-.30,.40,0],.13,.08],[[.20,.46,0],.156,.10],[[.65,.48,0],.185,.12]],M.carpet,{sides:20,roundness:.45,wall:.005});
 },{parent:cabin,systems:['system:interior'],cabinVisible:true,shift:[0,.75,0]});
 for(const s of [-1,1]){
  const side=s<0?'left':'right',seat=assembly(`e20:seat:${side}`,`${s<0?'Driver':'Passenger'} sports seat`,cabin,['system:interior']);
  add(seat+':rails','Seat runner pair and release bar',g=>{
   for(const z of [s*.32-.15,s*.32+.15]){box(g,[.43,.028,.022],[-.12,.343,z],M.dark,.004);for(const x of [-.30,.07])hardware(g,[x,.35,z],'y',.005,.019);}
   pin(g,[.07,.365,s*.32-.14],[.07,.365,s*.32+.14],.004,M.chrome,12);
  },{parent:seat,systems:['system:interior'],cabinVisible:true,shift:[0,.55,s*.2]});
  add(seat+':cushion','Contoured sports-seat cushion and bolsters',g=>{
   loft(g,[[[-.32,.411,s*.32],.171,.034],[[-.24,.413,s*.32],.202,.043],[[-.02,.419,s*.32],.207,.042],[[.13,.428,s*.32],.183,.036]],M.trim,{sides:28,roundness:.42});upholstery(g,{x:-.08,y:.443,z:s*.32,width:.31,length:.44});
  },{parent:seat,systems:['system:interior'],cabinVisible:true,shift:[0,1.0,s*.25]});
  add(seat+':backrest','Sports-seat backrest and side bolsters',g=>{
   loft(g,[[[-.305,.495,s*.32],.190,.037],[[-.33,.60,s*.32],.207,.043],[[-.373,.82,s*.32],.187,.038],[[-.397,.935,s*.32],.156,.029]],M.trim,{sides:28,roundness:.43,up:[1,0,0]});
   upholstery(g,{x:-.303,y:.735,z:s*.32,width:.30,length:.41,back:true});
   for(const z of [s*.32-.20,s*.32+.20])cylinder(g,.024,.012,[-.30,.49,z],M.chrome,'z',24);
  },{parent:seat,systems:['system:interior'],cabinVisible:true,shift:[-.15,1.45,s*.25]});
  add(seat+':headrest','Head restraint and two chromed supports',g=>{
   for(const dz of [-.10,.10])pin(g,[-.40,.91,s*.32+dz],[-.43,1.02,s*.32+dz],.005,M.chrome,16);
   loft(g,[[[-.43,.985,s*.32],.112,.031],[[-.438,1.006,s*.32],.150,.047],[[-.444,1.086,s*.32],.146,.042],[[-.447,1.116,s*.32],.113,.024]],M.trim,{sides:32,roundness:.53,up:[1,0,0]});
  },{parent:seat,systems:['system:interior'],cabinVisible:true,shift:[-.15,1.8,s*.25]});
  const door=s<0?panels.doorLeft:panels.doorRight;
  add(door+':card','Door trim card with period horizontal pleats',g=>{
   const geometry=new T.BoxGeometry(1.058,.475,.009,30,20,1),a=geometry.attributes.position;
   for(let i=0;i<a.count;i++){
    const x=.13+a.getX(i),y=.571+a.getY(i),z=bodyPoint(x,y,s)[2]-s*.045+a.getZ(i);
    a.setXYZ(i,x,y,z);
   }
   geometry.computeVertexNormals();g.add(new T.Mesh(geometry,M.trim));
   const rail=new T.BoxGeometry(1.06,.062,.024,28,4,1),rv=rail.attributes.position;for(let i=0;i<rv.count;i++){const x=.13+rv.getX(i),y=Math.min(.848+rv.getY(i),.878-Math.max(0,x-.50)*.25);const support=bodyPoint(x,y,s,0,false),z=bodyPoint(x,.845,s)[2]-s*.039+rv.getZ(i);rv.setXYZ(i,x,y,support&&support[2]*s>0?s*Math.min(z*s,support[2]*s-.012):z);}rail.computeVertexNormals();g.add(new T.Mesh(rail,M.trim));
   for(let i=0;i<7;i++)tube(g,Array.from({length:20},(_,j)=>bodyPoint(-.38+j*1.02/19,.40+i*.049,s,-.052)),.0017,M.dark,24);
   tube(g,Array.from({length:20},(_,j)=>bodyPoint(-.37+j*1.0/19,.823,s,-.046)),.012,M.trim,24);
  },{parent:door,systems:['system:interior','system:body'],cabinVisible:true,shift:[0,.05,-s*.45]});
  const fitted=(x,y,inset)=>bodyPoint(x,y,s,-inset);
  add(door+':armrest','Door pull and armrest',g=>{
   tube(g,[[-.08,.63,s*.713],[.02,.66,s*.68],[.23,.66,s*.68],[.33,.61,s*.713]],.014,M.trim,24);box(g,[.36,.035,.048],[.12,.60,s*.695],M.trim,.013);
  },{parent:door,systems:['system:interior'],cabinVisible:true,shift:[0,.1,-s*.60]});
  add(door+':window-crank','Manual window crank and knob',g=>{
   cylinder(g,.015,.020,fitted(.43,.57,.052),M.chrome,'z',24);pin(g,fitted(.43,.57,.065),fitted(.36,.52,.082),.007,M.chrome,12);cylinder(g,.013,.023,fitted(.36,.52,.090),M.dark,'z',20);
  },{parent:door,systems:['system:interior'],cabinVisible:true,shift:[0,.1,-s*.7]});
  add(door+':inside-release','Interior door release and locking pin',g=>{
   ring(g,.018,.011,.008,fitted(.54,.738,.051),M.chrome,'z',24);pin(g,fitted(.54,.738,.059),fitted(.49,.736,.067),.006,M.chrome,12);cylinder(g,.004,.035,fitted(-.33,.850,.048),M.dark,'y',12);
  },{parent:door,systems:['system:interior'],cabinVisible:true,shift:[0,.1,-s*.7]});
  add(door+':card-fixings','Door trim retaining clips and handle screws',g=>{
   for(const x of [-.36,-.1,.24,.61])for(const y of [.35,.79]){cylinder(g,.004,.014,fitted(x,y,.030),M.trim,'z',12);hardware(g,fitted(x,y,.043),'z',.002,.007);}
  },{parent:door,systems:['system:interior'],behindTrim:true,shift:[0,.15,-s*.8]});
  add('e20:interior:rear-quarter-trim-'+side,'Rear interior quarter trim and armrest',g=>{
   box(g,[.55,.46,.018],[-.71,.62,s*.640],M.trim,.015);outward(patch(g,M.trim,(u,v)=>{const x=-.98+u*.54,p=bodyPoint(x,.865,s,-.025);return[x,.855+.010*v,s*.640*(1-v)+p[2]*v];},24,4),[0,1,0]);box(g,[.28,.035,.05],[-.76,.61,s*.613],M.trim,.01);
  },{parent:cabin,systems:['system:interior'],cabinVisible:true,shift:[-.1,.6,s*.5]});
  add('e20:interior:sill-'+side,'Interior sill cover and scuff strip',g=>{
   box(g,[1.10,.023,.062],[.12,.32,s*.684],M.trim,.006);box(g,[1.04,.004,.025],[.12,.334,s*.684],M.chrome,.001);
  },{parent:cabin,systems:['system:interior'],cabinVisible:true,shift:[0,.35,s*.4]});
  add('e20:interior:belt-'+side,'Retracted front seat belt, upper guide and buckle',g=>{
   const upper=pillarPoint(s,1.08,.018),lower=bodyPoint(-.46,.35,s,-.034);
   const ribbon=patch(g,M.trim,(u,v)=>{const p=new T.Vector3(...lower).lerp(new T.Vector3(...upper),u);return[p.x+(v-.5)*.043,p.y,p.z];},16,2);ribbon.material=M.trim.clone();ribbon.material.side=T.DoubleSide;
   cylinder(g,.022,.012,upper,M.dark,'z',24);hardware(g,upper,'z',.006,.014);hardware(g,lower,'z',.006,.020);
   pin(g,[-.28,.34,s*.115],[-.25,.47,s*.12],.009,M.trim,14);box(g,[.042,.024,.030],[-.25,.48,s*.12],M.dark,.006);box(g,[.027,.004,.018],[-.25,.494,s*.12],M.stripeRed,.002);
  },{parent:cabin,systems:['system:interior'],cabinVisible:true,shift:[0,1.2,s*.3]});
 }
 add('e20:interior:rear-cushion','Rear bench seat cushion',g=>{
  box(g,[.39,.075,1.20],[-.83,.445,0],M.trim,.035);for(const s of [-1,1])upholstery(g,{x:-.83,y:.49,z:s*.29,width:.43,length:.35});
 },{parent:cabin,systems:['system:interior'],cabinVisible:true,shift:[-.2,1,0]});
 add('e20:interior:rear-backrest','Rear bench backrest',g=>{
  const o=box(g,[.077,.35,1.20],[-1.016,.677,0],M.trim,.034);o.rotation.z=-.13;
  for(const s of [-1,1])upholstery(g,{x:-.968,y:.687,z:s*.29,width:.43,length:.31,back:true});
 },{parent:cabin,systems:['system:interior'],cabinVisible:true,shift:[-.3,1.35,0]});
 add('e20:interior:parcel-trim','Rear parcel shelf trim and ventilation outlets',g=>{
  box(g,[.33,.012,1.10],[-1.19,.875,0],M.carpet,.013);for(const s of [-1,1])for(let i=0;i<8;i++)box(g,[.12,.003,.004],[-1.19,.884,s*.34+(i-3.5)*.011],M.trim,.001);
 },{parent:cabin,systems:['system:interior'],cabinVisible:true,shift:[-.2,1.55,0]});
 const normal=new T.Vector3(-.92,.39,0).normalize(),up=new T.Vector3(.39,.92,0).normalize();
 const wheelFrame=new T.Matrix4().compose(new T.Vector3(.30,.895,-.32),new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(normal,up,new T.Vector3(0,0,-1))),new T.Vector3(1,1,1));
 add('e20:interior:steering-wheel','Three-spoke sports steering wheel',g=>{
  const local=new T.Group();const rim=new T.Mesh(new T.TorusGeometry(.175,.0135,14,80),M.trim);rim.rotation.y=Math.PI/2;local.add(rim);cylinder(local,.053,.037,[0,0,0],M.trim,'x',40);
  for(const a of [Math.PI,Math.PI*.46,-Math.PI*.46]){const spoke=box(local,[.006,.122,.036],[0,Math.cos(a)*.109,Math.sin(a)*.109],M.dark,.002);spoke.rotation.x=a;}
  const logo=new T.Group();roundel(logo,[0,0,0],'x',.021);logo.position.x=.025;local.add(logo);local.applyMatrix4(wheelFrame);g.add(local);
 },{parent:cabin,systems:['system:interior','system:steering'],cabinVisible:true,shift:[-.45,.8,-.25]});
 add('e20:interior:steering-wheel:badge','Steering-wheel centre badge',g=>{const frame=new T.Group();frame.rotation.z=-Math.atan2(.39,.92);frame.position.set(.30,.895,-.32);steeringBadge(frame,[-.055,0,0],.021);g.add(frame);},{parent:'e20:interior:steering-wheel',systems:['system:interior','system:steering'],cabinVisible:true,shift:[-.45,.8,-.25]});
 add('e20:interior:steering-column','Steering column, shrouds and column stalk',g=>{
  pin(g,[.30,.895,-.32],[.62,.73,-.32],.020,M.dark,24);pin(g,[.62,.73,-.32],[.74,.62,-.36],.012,M.steel,20);tube(g,[[.41,.90,-.35],[.40,.91,-.46],[.37,.93,-.48]],.004,M.dark,20);cylinder(g,.009,.023,[.37,.93,-.48],M.dark,'z',16);
 },{parent:cabin,systems:['system:interior','system:steering'],cabinVisible:true,shift:[-.25,.55,-.25]});
 const pedals=assembly('e20:pedals','Pedal box, pedals and linkages',cabin,['system:interior']);
 add('e20:pedals:box','Pedal box and pivot shaft',g=>{
  box(g,[.12,.14,.23],[.60,.43,-.33],M.dark,.01);pin(g,[.61,.47,-.45],[.61,.47,-.22],.009,M.steel,20);
 },{parent:pedals,systems:['system:interior'],behindTrim:true,shift:[.1,.6,-.3]});
 for(const [id,z]of [['clutch',-.45],['brake',-.34],['accelerator',-.23]])add('e20:pedals:'+id,id[0].toUpperCase()+id.slice(1)+' pedal',g=>{
  if(id==='accelerator'){
   const o=box(g,[.015,.15,.043],[.55,.388,z],M.rubber,.006);o.rotation.z=-.22;pin(g,[.56,.32,z],[.62,.47,z],.005,M.steel,12);
  }else{
   pin(g,[.61,.48,z],[.53,.37,z],.007,M.steel,14);const o=box(g,[.017,.060,.054],[.52,.365,z],M.rubber,.007);o.rotation.z=-.18;
   for(let i=0;i<5;i++)box(g,[.002,.002,.045],[.51,.344+i*.010,z],M.dark,.0004);
  }
 },{parent:pedals,systems:['system:interior'],cabinVisible:true,shift:[-.1,.45,z]});
 add('e20:interior:headliner','Body-fitted headliner',g=>outward(patch(g,M.reservoir,(u,v)=>topPoint(-.87+u*1.20,(v-.5)*1.00,-.018),38,30),[0,-1,0]),{parent:cabin,systems:['system:interior'],cabinVisible:true,shift:[0,1.5,0],basis:'photo-matched'});
 const bodySource=sourceIslands('rear_hood__CP_Body_Orange_0').find(part=>part.triangles===3406);
 for(const s of [-1,1]){
  const side=s<0?'left':'right';
  for(const [pillar,low,high,minY]of [['a',.32,.86,.88],['c',-1.46,-.82,.85]])sourcePart(`e20:interior:pillar-${pillar}-${side}`,`${pillar.toUpperCase()}-pillar inner trim`,bodySource,{parent:cabin,systems:['system:interior'],include:[p=>s*p.z-.40,p=>p.x-low,p=>high-p.x,p=>p.y-minY],material:M.trim,inset:[0,-.005,-s*.008],inward:true,cabinVisible:true,exterior:false,shift:[0,1.15,s*.4]});
  add(`e20:interior:pillar-b-${side}`,'B-pillar inner trim and belt mounting cover',g=>{
   const mesh=patch(g,M.trim,(u,v)=>{const y=.86+u*.53,p=pillarPoint(s,y,.012);return[p[0]+(v-.5)*.047,y,p[2]];},24,3);mesh.material=M.trim.clone();mesh.material.side=T.DoubleSide;
  },{parent:cabin,systems:['system:interior'],cabinVisible:true,shift:[0,1.15,s*.4]});
  add('e20:interior:visor-'+side,'Stowed sun visor and retained hinge',g=>{
   const x=.30,z=s*.31,roof=topPoint(x,z,-.038);
   const visor=box(g,[.18,.018,.29],roof,M.reservoir,.015),vertices=visor.geometry.attributes.position;
   for(let i=0;i<vertices.count;i++){const x=vertices.getX(i)+roof[0],z=vertices.getZ(i)+roof[2],y=vertices.getY(i)+roof[1];vertices.setXYZ(i,x,Math.min(y,topPoint(x,z,-.023)[1]),z);}visor.position.set(0,0,0);visor.geometry.computeVertexNormals();
   for(const zz of [s*.19,s*.43]){const p=topPoint(.36,zz,-.023);box(g,[.024,.012,.022],p,M.trim,.003);pin(g,p,[.33,roof[1]+.006,zz],.003,M.chrome,12);}
  },{parent:cabin,systems:['system:interior'],cabinVisible:true,shift:[.1,1.35,s*.25]});
  add('e20:interior:grab-handle-'+side,'Roof grab handle and attached mounting pads',g=>{
   const a=topPoint(-.31,s*.50,-.025),b=topPoint(-.09,s*.50,-.025);
   tube(g,[a,[a[0]+.025,a[1]-.025,a[2]-s*.015],[b[0]-.025,b[1]-.025,b[2]-s*.015],b],.007,M.reservoir,24);
   for(const p of [a,b])box(g,[.026,.013,.026],p,M.reservoir,.004);
  },{parent:cabin,systems:['system:interior'],cabinVisible:true,shift:[0,1.4,s*.3]});
 }
 const hvac=assembly('e20:heater','Heater, blower and fresh-air ducts',cabin,['system:interior','system:hvac']);
 for(const s of [-1,1])add('e20:heater:case-'+s,'Heater box '+(s<0?'left':'right')+' case half',g=>{
  box(g,[.14,.19,.006],[.64,.65,s*.145],M.trim,.015);for(const y of [.56,.74])box(g,[.14,.010,.14],[.64,y,s*.073],M.trim,.005);
 },{parent:hvac,systems:['system:interior','system:hvac'],behindTrim:true,shift:[0,.65,s*.65]});
 add('e20:heater:core','Heater matrix, fins and hose stubs',g=>{
  box(g,[.040,.12,.23],[.64,.65,0],M.copper,.005);for(let i=0;i<24;i++)box(g,[.043,.0015,.22],[.64,.596+i*.0045,0],M.steel,.0003);for(const z of [-.07,.07])pin(g,[.65,.69,z],[.735,.69,z],.009,M.copper,16);
 },{parent:hvac,systems:['system:interior','system:hvac'],behindTrim:true,shift:[0,1.0,0]});
 add('e20:heater:blower','Heater blower motor and centrifugal wheel',g=>{
  cylinder(g,.032,.11,[.66,.777,0],M.dark,'z',28);for(const s of [-1,1]){
   ring(g,.052,.031,.026,[.66,.777,s*.079],M.trim,'z',32);for(let i=0;i<20;i++){const a=i*Math.PI/10;pin(g,[.66+.048*Math.cos(a),.777+.048*Math.sin(a),s*.066],[.66+.048*Math.cos(a),.777+.048*Math.sin(a),s*.091],.002,M.trim,5);}
  }
 },{parent:hvac,systems:['system:interior','system:hvac'],behindTrim:true,shift:[0,1.25,0]});
 add('e20:heater:ducts','Demister ducts, footwell outlets and seals',g=>{
  for(const s of [-1,1]){tube(g,[[.64,.74,s*.10],[.63,.80,s*.24],[.66,.84,s*.45]],.017,M.trim,24);tube(g,[[.64,.59,s*.10],[.58,.57,s*.18],[.53,.53,s*.24]],.025,M.trim,20);ring(g,.025,.017,.004,[.64,.74,s*.10],M.rubber,'z',24);}
 },{parent:hvac,systems:['system:interior','system:hvac'],behindTrim:true,shift:[0,1.45,.4]});
 add('e20:heater:clips','Heater case spring clips and perimeter foam',g=>{
  for(const y of [.57,.73])for(const z of [-.14,.14])box(g,[.018,.009,.009],[.64,y,z],M.steel,.002);
  for(const z of [-.135,.135])tube(g,[[.58,.56,z],[.71,.56,z],[.71,.74,z],[.58,.74,z]],.003,M.rubber,22);
 },{parent:hvac,systems:['system:interior','system:hvac'],behindTrim:true,shift:[0,1.6,.3]});
 const luggage=assembly('e20:luggage','Trunk lining, spare wheel and tools','vehicle',['system:luggage']);
 add('e20:luggage:floor','Trunk floor and fuel-tank mounting ledge',g=>{
  const floor=new T.Shape();floor.moveTo(-2.09,-.58);floor.lineTo(-1.12,-.58);floor.lineTo(-1.12,.58);floor.lineTo(-2.09,.58);floor.closePath();
  const hole=new T.Path();hole.absarc(-1.70,-.26,.302,0,Math.PI*2,true);floor.holes.push(hole);
  const geo=new T.ExtrudeGeometry(floor,{depth:.012,bevelEnabled:false,curveSegments:64});geo.rotateX(Math.PI/2);geo.translate(0,.486,0);g.add(new T.Mesh(geo,M.paint));
  loft(g,[[[-1.70,.291,-.26],.298,.298],[[-1.70,.477,-.26],.302,.302]],M.paint,{sides:64,roundness:1,up:[1,0,0],wall:.006});
  cylinder(g,.298,.010,[-1.70,.287,-.26],M.paint,'y',64);
  for(const z of [-.59,.59])box(g,[.96,.23,.015],[-1.61,.585,z],M.paint,.012);
  loft(g,[[[-1.49,.492,0],.57,.008],[[-1.38,.65,0],.57,.009],[[-1.10,.65,0],.57,.009]],M.paint,{sides:16,roundness:.12});
 },{parent:luggage,systems:['system:luggage','system:structure'],shift:[-.2,-.5,0]});
 add('e20:luggage:spare','Spare steel wheel and 185/70 R13 tire',g=>{
  const frame=new T.Group();frame.position.set(-1.70,.386,-.26);ring(frame,.2946,.166,.17,[0,0,0],M.rubber,'y',56);ring(frame,.166,.045,.12,[0,0,0],M.steel,'y',48);cylinder(frame,.04,.13,[0,0,0],M.dark,'y',24);g.add(frame);
 },{parent:luggage,systems:['system:luggage'],shift:[-.3,.75,-.4]});
 add('e20:luggage:carpet','Removable trunk floor board and covering',g=>{
  box(g,[.94,.014,1.12],[-1.61,.49,0],M.carpet,.013);box(g,[.10,.005,.032],[-1.43,.501,-.31],M.dark,.005);
 },{parent:luggage,systems:['system:luggage'],shift:[-.2,1.05,0]});
 add('e20:luggage:forward-lining','Raised forward trunk lining over spring supports',g=>{
  loft(g,[[[-1.49,.508,0],.56,.008],[[-1.38,.665,0],.56,.008],[[-1.10,.665,0],.56,.008]],M.carpet,{sides:18,roundness:.12});
  for(const side of [-1,1]){
   loft(g,[[[-1.40,.63,side*.47],.080,.080],[[-1.40,.73,side*.47],.067,.067],[[-1.40,.80,side*.47],.041,.041]],M.carpet,{sides:32,roundness:1,up:[1,0,0]});
   cylinder(g,.039,.008,[-1.40,.814,side*.47],M.trim,'y',28);
  }
 },{parent:luggage,systems:['system:luggage'],shift:[-.2,1.25,0]});
 add('e20:luggage:trim','Trunk side lining and rear lamp covers',g=>{
  for(const s of [-1,1])box(g,[.88,.24,.012],[-1.61,.625,s*.58],M.carpet,.014);box(g,[.016,.25,1.10],[-2.095,.625,0],M.trim,.012);
 },{parent:luggage,systems:['system:luggage'],shift:[-.2,.6,.4]});
 add('e20:luggage:jack','Period jack and wheel brace',g=>{
  pin(g,[-1.32,.52,.34],[-1.91,.52,.34],.010,M.dark,16);box(g,[.07,.06,.06],[-1.64,.54,.34],M.dark,.008);tube(g,[[-1.35,.52,.39],[-1.80,.52,.39],[-1.80,.59,.39]],.006,M.steel,18);
 },{parent:luggage,systems:['system:luggage'],shift:[-.3,1.3,.3]});
 return {cabin,dashboard,hvac,luggage};
}

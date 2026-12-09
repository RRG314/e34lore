import {T,M,box,cylinder,ring,tube,lathe,pin,loft,hardware,spring,gear,enginePart,enginePoint,cylinderStations as stations} from './e92-build-common.mjs';

/** Factory N54 architecture beneath the documented single-turbo conversion.
 * Bore, stroke and cylinder pitch are dimensional references. Castings are
 * reconstructed surfaces; no undocumented internal upgrades are represented. */
export function e92Engine(api){
 const {assembly,add}=api;
 const engine=assembly('n54:engine','N54 inline-six engine','vehicle',['system:engine'],'Factory-reference N54 direct-injection architecture. The customer’s internal modifications are not documented.');
 const bottom=assembly('n54:bottom-end','Short block and rotating assembly',engine,['system:engine']);
 const head=assembly('n54:head','Cylinder head and 24-valve train',engine,['system:engine']);
 const timing=assembly('n54:timing','Chain drive and double VANOS',engine,['system:engine']);
 const oil=assembly('n54:oil','Lubrication and crankcase ventilation',engine,['system:engine','system:lubrication']);
 const injection=assembly('n54:injection','Direct injection and ignition',engine,['system:engine','system:fuel','system:electrical']);
 const part=(id,name,draw,opts={})=>enginePart(api,id,name,draw,opts);
 part('block','N54 aluminium crankcase and iron cylinder liners',g=>{
  const s=new T.Shape();s.moveTo(-.319,-.123);s.lineTo(.319,-.123);s.quadraticCurveTo(.34,-.08,.33,.08);s.lineTo(.306,.126);s.lineTo(-.306,.126);s.quadraticCurveTo(-.34,.08,-.319,-.123);
  for(const x of stations){const h=new T.Path();h.absarc(x,0,.042,0,Math.PI*2,true);s.holes.push(h);}
  const geo=new T.ExtrudeGeometry(s,{depth:.235,bevelEnabled:false,curveSegments:24});geo.rotateX(-Math.PI/2);geo.translate(0,.018,0);g.add(new T.Mesh(geo,M.alloy));
  for(const x of stations)ring(g,.044,.042,.226,[x,.136,0],M.iron,'y',32);
  for(let i=0;i<7;i++){const x=.273-i*.091;for(const z of [-.125,.125])box(g,[.014,.19,.019],[x,.12,z],M.alloy,.004);}
  for(const x of [-.24,-.08,.08,.24])cylinder(g,.017,.006,[x,.115,.132],M.steel,'z',20);
  for(const x of [-.33,.33])ring(g,.049,.033,.014,[x,0,0],M.alloy,'x',32);
 },{parent:bottom,basis:'published-dimensions',shift:[0,.1,0],description:'84 mm bore and 91 mm cylinder pitch. Deck and outer casting are reconstructed; this is not machining CAD.'});
 for(const [i,x]of stations.entries())part('cylinder-liner-'+(i+1),'Iron cylinder liner '+(i+1),g=>ring(g,.044,.042,.226,[x,.136,0],M.iron,'y',48),{parent:bottom,basis:'published-dimensions',internal:true,shift:[0,.32,0]});
 for(const [i,x]of [-.24,-.08,.08,.24].entries())part('gallery-cap-'+(i+1),'Crankcase gallery plug '+(i+1),g=>cylinder(g,.017,.006,[x,.115,.132],M.steel,'z',28),{parent:bottom,shift:[0,.20,.4]});
 part('crankshaft','Seven-main-bearing crankshaft, 89.6 mm stroke',g=>{
  cylinder(g,.025,.752,[0,0,0],M.machined,'x',28);
  for(let i=0;i<7;i++)cylinder(g,.0325,.026,[.273-i*.091,0,0],M.machined,'x',28);
  for(const [i,x]of stations.entries()){
   const a=[0,Math.PI*2/3,-Math.PI*2/3,-Math.PI*2/3,Math.PI*2/3,0][i],y=Math.cos(a)*.0448,z=Math.sin(a)*.0448;
   cylinder(g,.025,.038,[x,y,z],M.machined,'x',24);
   for(const dx of [-.028,.028]){const web=box(g,[.015,.108,.057],[x+dx,0,0],M.iron,.016);web.rotation.x=a;const weight=cylinder(g,.044,.018,[x+dx,-y*.65,-z*.65],M.iron,'x',24);weight.scale.y=1.12;}
  }
  flangeCrank(g,-.383);
 },{parent:bottom,internal:true,basis:'published-dimensions',shift:[0,-.45,0],description:'89.6 mm stroke, seven main journals and six crankpins. Counterweight contours are representative factory architecture.'});
 for(let i=0;i<7;i++){
  const x=.273-i*.091;
  part('main-bearing-'+i,'Main bearing shell pair '+(i+1),g=>ring(g,.034,.0325,.023,[x,0,0],M.machined,'x',24),{parent:bottom,internal:true,shift:[0,-.58,.15]});
  part('main-cap-'+i,'Main bearing cap '+(i+1),g=>{box(g,[.033,.032,.14],[x,-.046,0],M.alloy,.006);ring(g,.048,.034,.031,[x,-.011,0],M.alloy,'x',24);},{parent:bottom,internal:true,shift:[0,-.70,0]});
  part('main-hardware-'+i,'Main cap '+(i+1)+' bolts',g=>{for(const z of [-.054,.054])hardware(g,[x,-.064,z],'y',.006,.055);},{parent:bottom,internal:true,shift:[0,-.95,0]});
 }
 for(const [i,x]of stations.entries()){
  const a=[0,Math.PI*2/3,-Math.PI*2/3,-Math.PI*2/3,Math.PI*2/3,0][i],cy=Math.cos(a)*.0448,cz=Math.sin(a)*.0448,py=cy+Math.sqrt(.145**2-cz**2);
  const piston=assembly('n54:piston-stack-'+(i+1),'Piston and connecting rod '+(i+1),bottom,['system:engine']);
  part('piston-'+i,'Piston '+(i+1)+' with direct-injection crown recess',g=>{
   const p=lathe(g,[[.033,-.031],[.0417,-.025],[.0419,.012],[.039,.016],[.029,.016],[.021,.011],[.013,.008],[0,.010]],M.machined,'y',32);p.position.set(x,py,0);
   for(const z of [-.028,.028])box(g,[.045,.019,.006],[x,py-.019,z],M.machined,.005);
  },{parent:piston,internal:true,basis:'published-dimensions',shift:[0,.82,0],description:'Nominal 84 mm cylinder reference. The crown bowl, ring lands and skirt reproduce factory layout, not the customer’s undocumented piston specification.'});
  for(let j=0;j<3;j++)part(`piston-ring-${i}-${j}`,'Piston '+(i+1)+' ring '+(j+1),g=>ring(g,.042,.0403,.0017,[x,py+.007-j*.004,0],M.steel,'y',32),{parent:piston,internal:true,shift:[0,1.02+j*.07,0]});
  part('wrist-pin-'+i,'Piston '+(i+1)+' pin and retaining clips',g=>{ring(g,.011,.006,.058,[x,py-.012,0],M.machined,'z',20);for(const z of [-.030,.030])ring(g,.012,.009,.001,[x,py-.012,z],M.steel,'z',16);},{parent:piston,internal:true,shift:[0,.52,.24]});
  part('rod-'+i,'Connecting rod '+(i+1),g=>{
   ring(g,.032,.025,.029,[x,cy,cz],M.steel,'x',24);ring(g,.016,.011,.023,[x,py-.012,0],M.steel,'z',20);
   loft(g,[[[x,cy+.02,cz],.020,.012],[[x,(cy+py)/2,cz*.5],.010,.009],[[x,py-.023,0],.015,.011]],M.steel,{sides:12,up:[1,0,0]});
  },{parent:piston,internal:true,shift:[0,.32,.15]});
  part('rod-cap-'+i,'Connecting rod '+(i+1)+' cap and bolts',g=>{box(g,[.040,.017,.075],[x,cy-.025,cz],M.steel,.006);for(const z of [-.029,.029])hardware(g,[x,cy-.037,cz+z],'y',.005,.030);},{parent:piston,internal:true,shift:[0,-.25,.1]});
 }
 part('bedplate','Crankcase lower girdle and perimeter flange',g=>{
  for(const z of [-.133,.133])box(g,[.66,.047,.023],[0,-.056,z],M.alloy,.006);
  for(const x of [-.323,.323])box(g,[.019,.048,.25],[x,-.056,0],M.alloy,.005);
 },{parent:bottom,internal:true,shift:[0,-.37,0]});
 part('sump','Cast oil pan with rear sump and drain boss',g=>{
  loft(g,[[[-.33,-.14,0],.137,.071],[[.04,-.145,0],.139,.077],[[.16,-.105,0],.131,.034],[[.32,-.10,0],.125,.032]],M.alloy,{sides:24,roundness:.37,wall:.006});
  for(let i=0;i<8;i++)box(g,[.55,.011,.006],[0,-.203,-.10+i*.028],M.alloy,.002);
  cylinder(g,.013,.016,[-.21,-.213,0],M.alloy,'y',20);hardware(g,[-.21,-.224,0],'y',.008,.012);
 },{parent:oil,shift:[0,-.83,0]});
 part('sump-gasket','Oil pan perimeter gasket',g=>{for(const z of [-.14,.14])box(g,[.65,.002,.007],[0,-.078,z],M.gasket,.001);for(const x of [-.326,.326])box(g,[.007,.002,.28],[x,-.078,0],M.gasket,.001);},{parent:oil,internal:true,shift:[0,-.61,0]});
 part('sump-fasteners','Oil pan fasteners',g=>{for(const s of [-1,1])for(let i=0;i<13;i++)hardware(g,[-.31+i*.052,-.085,s*.14],'y',.004,.024);},{parent:oil,internal:true,shift:[0,-1.06,0]});
 part('oil-pump','Chain-driven oil pump, pickup and screened strainer',g=>{box(g,[.095,.052,.11],[.20,-.07,0],M.alloy,.015);gear(g,.025,.013,[.258,-.06,0]);tube(g,[[.20,-.10,0],[.10,-.16,0],[-.16,-.17,0]],.013,M.alloy,24);cylinder(g,.043,.015,[-.17,-.18,0],M.steel,'y',24);for(let i=0;i<12;i++)pin(g,[-.20+i*.0055,-.189,-.028],[-.20+i*.0055,-.189,.028],.0006,M.dark,5);},{parent:oil,internal:true,shift:[.3,-.45,0]});
 part('head-gasket','Six-cylinder multi-layer head gasket',g=>{
  for(const x of stations)ring(g,.0455,.042,.002,[x,.255,0],M.gasket,'y',32);
  for(const z of [-.070,.070])box(g,[.635,.002,.050],[0,.255,z],M.gasket,.001);
 },{parent:head,internal:true,shift:[0,.48,0]});
 part('cylinder-head','N54 crossflow cylinder head and camshaft supports',g=>{
  loft(g,[[[-.327,.303,0],.137,.046],[[0,.303,0],.143,.046],[[.327,.303,0],.137,.046]],M.alloy,{sides:24,roundness:.25,wall:.014});
  for(const x of stations)for(const s of [-1,1]){ring(g,.023,.018,.027,[x,.298,s*.132],M.alloy,'z',24);for(const dx of [-.017,.017])pin(g,[x+dx,.28,s*.046],[x+dx,.35,s*.081],.012,M.alloy,12);}
  for(let i=0;i<7;i++)for(const z of [-.067,.067])box(g,[.024,.026,.032],[.273-i*.091,.362,z],M.alloy,.005);
 },{parent:head,shift:[0,1.05,0],description:'Six inlet and six exhaust ports, two overhead camshafts, 24 valves and centrally positioned direct injectors. Outer casting surfaces are reconstructed.'});
 for(const side of [-1,1]){
  const label=side<0?'Intake':'Exhaust';
  part('camshaft-'+side,label+' camshaft',g=>{
   cylinder(g,.012,.68,[0,.386,side*.067],M.machined,'x',24);
   for(const x of stations)for(const dx of [-.020,.020]){const l=cylinder(g,.019,.012,[x+dx,.390,side*.067],M.steel,'x',20);l.scale.y=1.22;}
   for(let i=0;i<7;i++)cylinder(g,.016,.021,[.273-i*.091,.386,side*.067],M.machined,'x',20);
  },{parent:head,internal:true,shift:[0,1.42,side*.18]});
  for(let i=0;i<7;i++)part(`cam-cap-${side}-${i}`,label+' camshaft bearing cap '+(i+1),g=>{box(g,[.024,.012,.048],[.273-i*.091,.402,side*.067],M.alloy,.004);for(const z of [side*.067-.019,side*.067+.019])hardware(g,[.273-i*.091,.412,z],'y',.003,.024);},{parent:head,internal:true,shift:[0,1.68,side*.18]});
  for(const [i,x]of stations.entries())for(let j=0;j<2;j++){
   const xx=x+(j-.5)*.035,v=assembly(`n54:valves-${side}-${i}-${j}`,`${label} valve ${i*2+j+1}`,head,['system:engine']);
   part(`valve-${side}-${i}-${j}`,`${label} valve ${i*2+j+1}`,g=>{pin(g,[xx,.279,side*.045],[xx,.375,side*.079],.003,M.machined,10);const d=cylinder(g,side<0?.0155:.014,.003,[xx,.279,side*.045],M.steel,'y',20);d.rotation.x=side*.34;},{parent:v,internal:true,shift:[0,.9,side*.24]});
   part(`spring-${side}-${i}-${j}`,'Valve spring and retainer',g=>{spring(g,[xx,.322,side*.061],[xx,.364,side*.075],.009,.0015,6);ring(g,.012,.003,.003,[xx,.367,side*.076],M.steel,'y',16);},{parent:v,internal:true,shift:[0,1.2,side*.24]});
   part(`follower-${side}-${i}-${j}`,'Roller finger follower and hydraulic lash adjuster',g=>{box(g,[.014,.009,.040],[xx,.374,side*.067],M.steel,.004);cylinder(g,.007,.011,[xx,.379,side*.067],M.machined,'x',16);cylinder(g,.006,.024,[xx,.355,side*.092],M.machined,'y',16);},{parent:v,internal:true,shift:[0,1.53,side*.24]});
  }
  part('vanos-'+side,label+' VANOS phaser and cam sprocket',g=>{gear(g,.043,.015,[.345,.386,side*.067],'x',36);cylinder(g,.038,.028,[.364,.386,side*.067],M.alloy,'x',32);for(let i=0;i<6;i++){const a=i*Math.PI/3;hardware(g,[.383,.386+.029*Math.cos(a),side*.067+.029*Math.sin(a)],'x',.003,.015);}},{parent:timing,internal:true,shift:[.55,1.25,side*.13]});
  part('vanos-solenoid-'+side,label+' VANOS oil-control solenoid',g=>{cylinder(g,.014,.080,[.365,.303,side*.071],M.steel,'x',20);box(g,[.026,.030,.030],[.410,.303,side*.071],M.trim,.005);},{parent:timing,shift:[.7,.9,side*.16]});
 }
 part('timing-chain','Crank-to-cam timing chain',g=>{
  const path=[[.342,.0,0],[.342,.05,-.06],[.342,.38,-.11],[.342,.43,-.067],[.342,.43,.067],[.342,.38,.11],[.342,.05,.06],[.342,0,0]];
  tube(g,path,.006,M.steel,90);tube(g,path.map(p=>[p[0]+.008,p[1],p[2]]),.006,M.steel,90);gear(g,.026,.015,[.344,0,0],'x',24);
 },{parent:timing,internal:true,shift:[.38,.6,0]});
 part('timing-guides','Timing guide rails and hydraulic tensioner',g=>{for(const s of [-1,1])tube(g,[[.345,.06,s*.06],[.345,.2,s*.09],[.345,.34,s*.11]],.011,M.trim,28);cylinder(g,.013,.050,[.36,.20,.12],M.steel,'z',20);},{parent:timing,internal:true,shift:[.65,.58,.1]});
 part('timing-cover','Front timing cover with crank seal',g=>{loft(g,[[[.37,.02,0],.077,.025],[[.37,.20,0],.12,.024],[[.37,.34,0],.14,.024]],M.alloy,{sides:20,up:[1,0,0],roundness:.4,wall:.005});ring(g,.045,.033,.014,[.395,0,0],M.rubber,'x',28);for(const z of [-.12,.12])for(const y of [.12,.29])hardware(g,[.398,y,z],'x',.004,.03);},{parent:timing,shift:[.88,.4,0]});
 part('valve-cover','Black ribbed valve cover',g=>{
  loft(g,[[[-.345,.429,0],.123,.034],[[0,.441,0],.132,.042],[[.333,.433,0],.125,.035]],M.dark,{sides:28,roundness:.28,wall:.005});
  for(const x of stations)box(g,[.014,.012,.234],[x,.476,0],M.dark,.004);
  for(const z of [-.125,.125])for(let i=0;i<8;i++)hardware(g,[-.31+i*.087,.443,z],'y',.004,.025);
  cylinder(g,.028,.018,[-.16,.488,-.05],M.polished,'y',32);
 },{parent:head,shift:[0,1.92,0],sources:['fim-build','bmw-n54'],basis:'photo-matched',description:'Black ribbed cover and polished filler cap observed in the shop photographs. Cover manufacturer and exact revision are not established.'});
 part('oil-filler','Polished oil filler cap and sealing ring',g=>{ring(g,.028,.022,.004,[-.16,.480,-.05],M.rubber,'y',36);cylinder(g,.028,.018,[-.16,.488,-.05],M.polished,'y',48);for(let i=0;i<24;i++){const a=i*Math.PI/12;pin(g,[-.16+.028*Math.cos(a),.482,-.05+.028*Math.sin(a)],[-.16+.028*Math.cos(a),.494,-.05+.028*Math.sin(a)],.0009,M.polished,6);}},{parent:head,shift:[0,2.05,0],sources:['fim-build'],basis:'photo-matched'});
 part('cover-gasket','Valve-cover perimeter and spark-well seals',g=>{for(const z of [-.124,.124])box(g,[.655,.003,.006],[0,.397,z],M.gasket,.001);for(const x of stations)ring(g,.019,.016,.004,[x,.400,0],M.gasket,'y',20);},{parent:head,internal:true,shift:[0,1.75,0]});
 for(const [i,x]of stations.entries()){
  part('injector-'+i,'Piezo direct injector '+(i+1),g=>{pin(g,[x,.274,-.010],[x,.428,-.018],.006,M.steel,14);cylinder(g,.010,.025,[x,.407,-.018],M.dark,'y',16);},{parent:injection,internal:true,shift:[0,1.45,-.12]});
  part('injector-line-'+i,'High-pressure steel injector line '+(i+1),g=>{tube(g,[[x,.432,-.018],[x,.492,-.025],[x,.502,-.125],[x,.458,-.164]],.0026,M.steel,20);for(const z of [-.018,-.164])cylinder(g,.006,.011,[x,.446,z],M.steel,'y',6);},{parent:injection,shift:[0,1.05,-.24],sources:['fim-build','bmw-n54'],basis:'photo-matched'});
  part('spark-plug-'+i,'Spark plug '+(i+1),g=>{cylinder(g,.006,.043,[x,.335,.018],M.steel,'y',6);cylinder(g,.004,.029,[x,.370,.018],M.reservoir,'y',16);},{parent:injection,internal:true,shift:[0,1.66,0]});
  part('ignition-coil-'+i,'Ignition coil '+(i+1),g=>{cylinder(g,.010,.070,[x,.417,.018],M.trim,'y',18);box(g,[.045,.023,.025],[x,.464,.018],M.trim,.006);},{parent:injection,internal:true,shift:[0,1.85,.1]});
 }
 part('fuel-rail','High-pressure fuel rail and pressure sensor',g=>{cylinder(g,.012,.57,[0,.454,-.164],M.steel,'x',24);box(g,[.035,.025,.025],[-.30,.454,-.164],M.trim,.004);},{parent:injection,shift:[0,.8,-.30]});
 part('high-pressure-pump','Mechanically driven high-pressure fuel pump',g=>{cylinder(g,.038,.075,[.20,.19,-.16],M.alloy,'z',32);cylinder(g,.025,.050,[.20,.19,-.22],M.steel,'z',24);for(const x of [.17,.23])hardware(g,[x,.19,-.186],'z',.004,.025);tube(g,[[.20,.22,-.23],[.23,.38,-.20],[.22,.454,-.164]],.003,M.steel,24);},{parent:injection,shift:[0,.35,-.6]});
 part('crank-damper','Crankshaft vibration damper and belt pulley',g=>{cylinder(g,.080,.042,[.419,0,0],M.dark,'x',48);ring(g,.083,.073,.012,[.435,0,0],M.rubber,'x',48);for(let i=0;i<6;i++){const a=i*Math.PI/3;hardware(g,[.446,.047*Math.cos(a),.047*Math.sin(a)],'x',.004,.025);}},{parent:timing,shift:[1.1,.15,0]});
 part('oil-filter-housing','Oil filter housing, heat exchanger and polished cap',g=>{
  box(g,[.13,.12,.11],[.31,.24,-.14],M.alloy,.016);cylinder(g,.041,.11,[.31,.327,-.14],M.alloy,'y',36);cylinder(g,.043,.023,[.31,.394,-.14],M.polished,'y',32);cylinder(g,.012,.013,[.31,.412,-.14],M.polished,'y',6);
  for(let i=0;i<7;i++)box(g,[.105,.006,.12],[.31,.19+i*.014,-.16],M.alloy,.002);
 },{parent:oil,shift:[.6,.9,-.35],basis:'photo-matched',sources:['fim-build','bmw-n54'],description:'Photographed polished cap on the N54 oil-filter housing. Cap branding is visible, but the exact product specification is not verified.'});
 for(const [id,name,p]of [['crank-sensor','Crankshaft position sensor',[-.26,-.02,-.14]],['oil-level','Oil-level sensor',[-.1,-.18,0]],['knock-sensors','Block knock sensors',[0,.13,-.14]]])part(id,name,g=>{cylinder(g,.014,.018,p,M.trim,'z',20);box(g,[.022,.012,.020],[p[0],p[1]+.015,p[2]],M.trim,.003);},{parent:engine,internal:true,shift:[0,.2,-.5]});
 for(const s of [-1,1])part('engine-mount-'+s,(s<0?'Left':'Right')+' engine support arm and hydraulic mount',g=>{loft(g,[[[.04,.08,s*.13],.040,.018],[[.04,.01,s*.24],.036,.020],[[.02,-.06,s*.28],.05,.022]],M.alloy,{sides:18});cylinder(g,.045,.067,[.02,-.105,s*.28],M.rubber,'y',28);hardware(g,[.02,-.15,s*.28],'y',.008,.044);},{shift:[0,-.2,s*.6]});
 add('e92:engine-loom','Engine wiring loom and ignition branches',g=>{
  tube(g,stations.map(x=>enginePoint([x,.47,.12])),.011,M.wire,30);for(const x of stations)tube(g,[enginePoint([x,.47,.12]),enginePoint([x,.48,.03])],.004,M.wire,8);
  tube(g,[enginePoint([-.3,.47,.12]),[.73,.75,.43],[.65,.76,.60]],.014,M.wire,24);
 },{parent:engine,mount:'engine-bay',systems:['system:engine','system:electrical'],shift:[0,.8,.4],sources:['fim-build','bmw-n54']});
 return engine;
}
function flangeCrank(g,x){ring(g,.047,.017,.017,[x,0,0],M.machined,'x',32);}

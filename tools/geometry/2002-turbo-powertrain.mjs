import {engineFrame,enginePoint,ports,propellerAxis} from './2002-turbo-datums.mjs';
import {T,M,box,cylinder,ring,tube,lathe,pin,loft,along,patch,hardware,spring,gear,volute,impeller} from './2002-turbo-common.mjs';

/** Period M10/Kugelfischer/KKK arrangement. Functional dimensions are passed
 * explicitly; the cast housings and installed coordinates are reconstructed. */
export function turboPowertrain({add,assembly}){
 const engine=assembly('m10:engine','M10 turbo engine','vehicle',['system:engine'], 'Four-cylinder iron block, single overhead camshaft and eight valves. Kugelfischer mechanical fuel injection with KKK exhaust turbocharging.');
 const bottom=assembly('m10:bottom-end','Crankshaft, pistons and crankcase',engine,['system:engine']);
 const top=assembly('m10:top-end','Cylinder head and valvetrain',engine,['system:engine']);
 const oil=assembly('m10:lubrication','Sump, oil pump and oil cooler',engine,['system:engine','system:lubrication']);
 const timing=assembly('m10:timing','Timing chain and front covers',engine,['system:engine']);
 const injection=assembly('m10:injection','Kugelfischer mechanical injection',engine,['system:engine','system:fuel']);
 const turbo=assembly('m10:turbo','KKK turbocharger',engine,['system:engine','system:turbo'], 'Separate compressor and turbine housings, rotating wheels, shaft and bearing housing. Original pressure-limiting intake arrangement; no modern intercooler.');
 const frame=engineFrame;
 const enginePart=(id,name,draw,options={})=>add('m10:'+id,name,g=>{const local=new T.Group();draw(local);local.applyMatrix4(frame);g.add(local);},{parent:options.parent??engine,systems:['system:engine',...(options.systems??[])],sources:['bmw-m10','bmw-m-turbo'],...options});
 const stations=[-.15,-.05,.05,.15];
 enginePart('block','Four-cylinder M10 iron block',g=>{
  const s=new T.Shape();s.moveTo(-.265,-.105);s.lineTo(.265,-.105);s.lineTo(.275,.07);s.quadraticCurveTo(.27,.115,.225,.12);s.lineTo(-.23,.12);s.quadraticCurveTo(-.275,.11,-.265,-.105);
  for(const x of stations){const bore=new T.Path();bore.absarc(x,0,.0445,0,Math.PI*2,true);s.holes.push(bore);}
  const geo=new T.ExtrudeGeometry(s,{depth:.245,bevelEnabled:false,curveSegments:32});geo.rotateX(-Math.PI/2);geo.translate(0,.015,0);g.add(new T.Mesh(geo,M.iron));
  loft(g,[[[-.265,-.035,0],.12,.045],[[0,-.060,0],.125,.048],[[.27,-.035,0],.12,.045]],M.iron,{sides:18,wall:.012});
  for(const x of [-.23,-.10,.03,.16,.25])for(const s of [-1,1])box(g,[.015,.18,.018],[x,.11,s*.116],M.iron,.005);
  for(const x of [-.17,0,.17])cylinder(g,.024,.006,[x,.125,.124],M.steel,'z',28);
  for(const x of [-.25,.25])ring(g,.052,.027,.018,[x,0,0],M.iron,'x',32);
 },{parent:bottom,shift:[0,0,0],basis:'published-dimensions',description:'Four 89 mm cylinder bores. The outer casting, bore pitch and galleries are reconstructed rather than factory CAD.'});
 enginePart('crankshaft','Five-bearing crankshaft with eight counterweights',g=>{
  cylinder(g,.025,.61,[0,0,0],M.machined,'x',32);
  for(let i=0;i<5;i++)cylinder(g,.030,.031,[-.21+i*.105,0,0],M.machined,'x',32);
  for(const [i,x]of stations.entries()){
   const sign=i===0||i===3?1:-1;
   cylinder(g,.024,.044,[x,sign*.04,0],M.machined,'x',28);
   for(const dx of [-.032,.032]){
    const web=box(g,[.018,.102,.055],[x+dx,sign*.005,0],M.iron,.019);web.rotation.x=sign*.22;
    cylinder(g,.045,.017,[x+dx,-sign*.026,0],M.iron,'x',28);
   }
  }
  ring(g,.044,.025,.012,[.32,0,0],M.steel,'x',32);
 },{parent:bottom,internal:true,shift:[0,-.40,0],basis:'published-dimensions',description:'80 mm stroke represented by 40 mm crank throws. Five main journals and eight counterweights; journal profiles remain illustrative.'});
 for(let i=0;i<5;i++){
  const x=-.21+i*.105;
  enginePart(`main-cap-${i+1}`,`Main bearing cap ${i+1}`,g=>{
   ring(g,.045,.030,.033,[x,-.012,0],M.iron,'x',24);box(g,[.038,.025,.13],[x,-.035,0],M.iron,.007);
  },{parent:bottom,internal:true,shift:[0,-.67,0]});
  enginePart(`main-bolts-${i+1}`,`Main cap ${i+1} fasteners`,g=>{for(const z of [-.048,.048])hardware(g,[x,-.051,z],'y',.006,.039);},{parent:bottom,internal:true,shift:[0,-.90,0]});
  enginePart(`main-shell-${i+1}`,`Main bearing shell pair ${i+1}`,g=>ring(g,.031,.028,.028,[x,0,0],M.machined,'x',24),{parent:bottom,internal:true,shift:[0,-.52,.15]});
 }
 for(const [i,x]of stations.entries()){
  const sign=i===0||i===3?1:-1,crankY=sign*.04,pistonY=crankY+.135;
  const piston=assembly(`m10:piston-assembly-${i+1}`,`Piston and connecting rod ${i+1}`,bottom,['system:engine']);
  enginePart(`piston-${i+1}`,`Piston ${i+1}, low-compression crown`,g=>{
   const o=new T.Group();o.position.set(x,pistonY,0);
   lathe(o,[[.037,-.026],[.0438,-.024],[.0442,.009],[.041,.014],[.032,.014],[.027,.006],[.016,.004],[0,.004]],M.machined,'y',36);g.add(o);
   for(const z of [-.032,.032])box(g,[.046,.022,.007],[x,pistonY-.012,z],M.machined,.006);
  },{parent:piston,internal:true,shift:[0,.80,0],basis:'published-dimensions',description:'Nominal 89 mm bore reference. Crown dish, skirt, ring lands and running clearances are illustrative.'});
  for(let j=0;j<3;j++)enginePart(`piston-ring-${i+1}-${j+1}`,`Piston ${i+1} ring ${j+1}`,g=>ring(g,.0445,.0427,.0018,[x,pistonY+.003-j*.004,0],M.steel,'y',36),{parent:piston,internal:true,shift:[0,.96-j*.07,0]});
  enginePart(`gudgeon-pin-${i+1}`,`Piston ${i+1} wrist pin and circlips`,g=>{
   ring(g,.009,.0055,.054,[x,pistonY-.012,0],M.machined,'z',20);for(const z of [-.03,.03])ring(g,.011,.0085,.001,[x,pistonY-.012,z],M.steel,'z',20);
  },{parent:piston,internal:true,shift:[0,.55,.23]});
  enginePart(`connecting-rod-${i+1}`,`Forged connecting rod ${i+1}`,g=>{
   ring(g,.030,.024,.029,[x,crankY,0],M.steel,'x',24);ring(g,.015,.009,.022,[x,pistonY-.012,0],M.steel,'z',24);
   loft(g,[[[x,crankY+.02,0],.018,.012],[[x,crankY+.066,0],.009,.010],[[x,pistonY-.021,0],.015,.010]],M.steel,{sides:10,roundness:.55});
  },{parent:piston,internal:true,shift:[0,.27,0]});
  enginePart(`rod-cap-${i+1}`,`Connecting rod ${i+1} cap and bolts`,g=>{
   box(g,[.04,.015,.069],[x,crankY-.026,0],M.steel,.006);for(const z of [-.025,.025])hardware(g,[x,crankY-.036,z],'y',.005,.026);
  },{parent:piston,internal:true,shift:[0,-.20,0]});
 }
 enginePart('head-gasket','Cylinder-head gasket',g=>{
  for(const x of stations)ring(g,.049,.0445,.0015,[x,.263,0],M.gasket,'y',32);
  for(const z of [-.075,.075])box(g,[.52,.0015,.025],[0,.263,z],M.gasket,0);
 },{parent:top,internal:true,shift:[0,.45,0]});
 enginePart('cylinder-head','Aluminium cylinder head',g=>{
  loft(g,[[[-.265,.311,0],.12,.046],[[0,.311,0],.126,.046],[[.265,.311,0],.12,.046]],M.alloy,{sides:20,roundness:.28,wall:.015});
  for(const x of stations)for(const s of [-1,1]){
   ring(g,.020,.015,.036,[x,.294,s*.106],M.alloy,'z',24);
   pin(g,[x,.303,s*.07],[x,.352,s*.035],.011,M.alloy,16);
  }
  for(const x of [-.21,-.105,0,.105,.21])box(g,[.021,.030,.16],[x,.365,0],M.alloy,.004);
 },{parent:top,shift:[0,1.12,0],description:'SOHC eight-valve crossflow head. Chambers, ports and rocker-bearing supports are mechanically representative; not a casting scan.'});
 enginePart('camshaft','Single overhead camshaft',g=>{
  cylinder(g,.011,.58,[0,.398,0],M.machined,'x',24);
  for(const x of stations)for(const side of [-1,1]){
   const o=cylinder(g,.019,.014,[x+side*.023,.402,0],M.steel,'x',24);o.scale.y=1.22;
  }
  for(const x of [-.22,-.11,0,.11,.22])cylinder(g,.015,.019,[x,.398,0],M.machined,'x',24);
 },{parent:top,internal:true,shift:[0,1.55,0]});
 for(const s of [-1,1]){
  enginePart('rocker-shaft-'+s,'Rocker shaft '+(s<0?'intake':'exhaust'),g=>cylinder(g,.009,.52,[0,.377,s*.052],M.machined,'x',24),{parent:top,internal:true,shift:[0,1.36,s*.2]});
  for(const [i,x]of stations.entries()){
   const valve=assembly(`m10:valve-stack-${s}-${i+1}`,`${s<0?'Intake':'Exhaust'} valve ${i+1}`,top,['system:engine']);
   enginePart(`valve-${s}-${i+1}`,`${s<0?'Intake':'Exhaust'} valve ${i+1}`,g=>{
    const low=[x,.285,s*.048],high=[x,.377,s*.073];pin(g,low,high,.0035,M.machined,12);cylinder(g,s<0?.021:.018,.003,low,M.steel,'y',28);
   },{parent:valve,internal:true,shift:[0,1.02,s*.18]});
   enginePart(`valve-spring-${s}-${i+1}`,'Valve spring and upper retainer',g=>{
    spring(g,[x,.323,s*.058],[x,.366,s*.07],.010,.0016,7);ring(g,.014,.004,.002,[x,.369,s*.071],M.steel,'y',20);
   },{parent:valve,internal:true,shift:[0,1.25,s*.18]});
   enginePart(`rocker-${s}-${i+1}`,'Rocker arm and eccentric adjuster',g=>{
    ring(g,.014,.009,.022,[x,.377,s*.052],M.steel,'x',24);pin(g,[x,.382,0],[x,.378,s*.088],.007,M.steel,12);hardware(g,[x,.381,s*.082],'y',.004,.017);
   },{parent:valve,internal:true,shift:[0,1.73,s*.18]});
  }
 }
 enginePart('valve-cover','Ribbed M10 cam cover',g=>{
  loft(g,[[[-.29,.449,0],.099,.026],[[-.22,.459,0],.105,.033],[[.23,.459,0],.105,.033],[[.28,.447,0],.095,.026]],M.alloy,{sides:24,roundness:.36});
  for(const z of [-.072,-.048,-.024,0,.024,.048,.072])box(g,[.45,.006,.003],[0,.493,z],M.machined,.001);
 },{parent:top,shift:[0,2.15,0]});
 enginePart('cover-gasket','Cam-cover perimeter gasket',g=>tube(g,[[-.27,.425,-.095],[.25,.425,-.095],[.275,.425,.082],[-.27,.425,.095],[-.27,.425,-.095]],.003,M.gasket,32),{parent:top,internal:true,shift:[0,1.94,0]});
 enginePart('oil-filler','Oil filler cap',g=>{cylinder(g,.026,.018,[-.20,.497,0],M.dark,'y',32);box(g,[.037,.009,.011],[-.20,.511,0],M.dark,.003);},{parent:top,shift:[0,2.42,0]});
 enginePart('head-fasteners','Cylinder-head bolts and washers',g=>{for(const x of [-.22,-.11,0,.11,.22])for(const z of [-.093,.093])hardware(g,[x,.369,z],'y',.006,.07);},{parent:top,internal:true,shift:[0,1.85,0]});
 enginePart('cover-fasteners','Cam-cover nuts and sealing washers',g=>{for(const x of [-.25,0,.25])for(const z of [-.098,.098])hardware(g,[x,.441,z],'y',.005,.016);},{parent:top,shift:[0,2.55,0]});
 enginePart('timing-cover','Upper and lower timing cover',g=>{
  loft(g,[[[.286,.01,0],.072,.052],[[.286,.23,0],.047,.037],[[.286,.40,0],.064,.035]],M.alloy,{sides:20,roundness:.4,up:[1,0,0]});
  for(const y of [.03,.12,.23,.36])for(const z of [-.058,.058])hardware(g,[.326,y,z],'x',.004,.018);
 },{parent:timing,shift:[.65,0,0]});
 enginePart('timing-chain','Duplex timing chain',g=>{
  const points=[];for(let i=0;i<=20;i++){const a=i*Math.PI/20;points.push([.287,.398+Math.sin(a)*.061,Math.cos(a)*.061]);}for(let i=0;i<=20;i++){const a=Math.PI+i*Math.PI/20;points.push([.287,Math.sin(a)*.030,Math.cos(a)*.030]);}points.push(points[0]);
  for(const dx of [-.005,.005])tube(g,points.map(p=>[p[0]+dx,p[1],p[2]]),.003,M.steel,80);
 },{parent:timing,internal:true,shift:[.93,0,0]});
 for(const [id,y,r]of [['crank-sprocket',0,.031],['cam-sprocket',.398,.062]])enginePart(id,id==='cam-sprocket'?'Camshaft chain sprocket':'Crankshaft chain sprocket',g=>gear(g,r,.010,[.285,y,0],'x',id==='cam-sprocket'?38:19),{parent:timing,internal:true,shift:[1.08,0,0]});
 enginePart('chain-guide','Timing chain guide and tensioner',g=>{
  box(g,[.016,.22,.012],[.287,.20,.042],M.trim,.005);cylinder(g,.009,.04,[.29,.10,.10],M.steel,'z',16);
 },{parent:timing,internal:true,shift:[.76,.1,.16]});
 enginePart('oil-pan','Pressed-steel oil pan and sump',g=>{
  loft(g,[[[-.28,-.085,0],.11,.012],[[-.16,-.11,0],.13,.05],[[.10,-.15,0],.135,.076],[[.25,-.12,0],.11,.054]],M.dark,{sides:24,roundness:.3,wall:.003});
  for(const x of [-.23,-.12,0,.12,.23])for(const z of [-.119,.119])hardware(g,[x,-.073,z],'y',.004,.014);
 },{parent:oil,systems:['system:lubrication'],shift:[0,-1.12,0]});
 enginePart('sump-gasket','Oil-pan flange gasket',g=>tube(g,[[-.27,-.073,-.115],[.26,-.073,-.115],[.26,-.073,.115],[-.27,-.073,.115],[-.27,-.073,-.115]],.002,M.gasket,32),{parent:oil,internal:true,shift:[0,-.93,0]});
 enginePart('oil-pump','Eaton oil-pump body and pickup',g=>{
  box(g,[.063,.045,.063],[.17,-.04,0],M.alloy,.013);gear(g,.020,.014,[.17,-.04,0],'y',10);tube(g,[[.17,-.06,0],[.07,-.14,.01],[-.02,-.15,.01]],.009,M.steel,18);cylinder(g,.035,.012,[-.02,-.158,.01],M.steel,'y',24);
 },{parent:oil,internal:true,systems:['system:lubrication'],shift:[0,-.72,.15]});
 enginePart('oil-pump-chain','Oil-pump chain and sprocket',g=>{
  gear(g,.023,.010,[.23,-.042,0],'x',16);tube(g,[[.24,0,-.018],[.24,-.065,-.018],[.24,-.065,.018],[.24,0,.018],[.24,0,-.018]],.002,M.steel,30);
 },{parent:oil,internal:true,shift:[.65,-.30,0]});
 enginePart('drain-plug','Sump drain plug and sealing ring',g=>hardware(g,[.15,-.227,0],'y',.009,.016),{parent:oil,shift:[0,-1.4,0]});
 enginePart('oil-filter','Spin-on oil-filter canister and head',g=>{
  cylinder(g,.040,.10,[.16,.05,-.17],M.dark,'y',32);box(g,[.075,.032,.065],[.16,.11,-.17],M.alloy,.012);ring(g,.04,.033,.004,[.16,.10,-.17],M.rubber,'y',28);
 },{parent:oil,systems:['system:lubrication'],shift:[.1,0,-.75]});
 enginePart('starter','Starter motor and solenoid',g=>{
  cylinder(g,.037,.15,[-.28,.06,-.14],M.dark,'x',28);cylinder(g,.019,.093,[-.27,.11,-.14],M.steel,'x',24);box(g,[.035,.085,.075],[-.35,.06,-.14],M.alloy,.01);
 },{systems:['system:electrical'],shift:[-.3,-.1,-.55]});
 enginePart('alternator','Alternator with cooling slots and bracket',g=>{
  cylinder(g,.060,.10,[.29,.035,-.19],M.alloy,'x',32);ring(g,.052,.018,.010,[.35,.035,-.19],M.steel,'x',28);
  for(let i=0;i<12;i++){const a=i*Math.PI/6;pin(g,[.245,.035+.057*Math.cos(a),-.19+.057*Math.sin(a)],[.33,.035+.057*Math.cos(a),-.19+.057*Math.sin(a)],.003,M.dark,6);}
  pin(g,[.22,.02,-.12],[.26,.015,-.19],.012,M.alloy,12);
 },{systems:['system:electrical'],shift:[.3,-.1,-.65]});
 enginePart('distributor','Distributor body, cap and rotor',g=>{
  cylinder(g,.028,.065,[-.19,.40,-.115],M.steel,'y',28);cylinder(g,.035,.036,[-.19,.451,-.115],M.hot,'y',28);
  for(let i=0;i<4;i++){const a=i*Math.PI/2;cylinder(g,.006,.020,[-.19+.025*Math.cos(a),.479,-.115+.025*Math.sin(a)],M.dark,'y',12);}
 },{systems:['system:electrical'],shift:[-.2,.8,-.35]});
 for(const [i,x]of stations.entries()){
  enginePart(`spark-plug-${i+1}`,`Spark plug ${i+1}`,g=>{
   cylinder(g,.0065,.032,[x,.335,-.105],M.white,'z',16);cylinder(g,.009,.012,[x,.335,-.10],M.steel,'z',6);
  },{parent:top,systems:['system:electrical'],shift:[0,.75,-.40]});
  enginePart(`ignition-lead-${i+1}`,`Ignition lead ${i+1}`,g=>tube(g,[[-.19,.479,-.12],[x-.05,.44,-.10],[x,.42,-.15],[x,.335,-.125]],.003,M.dark,24),{systems:['system:electrical'],shift:[0,.8,-.5]});
 }
 enginePart('water-pump','Water-pump casting and shaft',g=>{
  box(g,[.05,.08,.09],[.31,.22,0],M.alloy,.022);cylinder(g,.013,.08,[.355,.22,0],M.steel,'x',24);pin(g,[.29,.24,.04],[.31,.27,.10],.016,M.alloy,20);
 },{systems:['system:cooling'],shift:[.75,.05,0]});
 enginePart('water-pump-impeller','Water-pump impeller',g=>{
  cylinder(g,.031,.008,[.28,.22,0],M.alloy,'x',24);for(let i=0;i<6;i++){const a=i*Math.PI/3;pin(g,[.28,.22,0],[.28,.22+.028*Math.cos(a),.028*Math.sin(a)],.004,M.alloy,8);}
 },{internal:true,systems:['system:cooling'],shift:[.52,.05,0]});
 enginePart('pulleys','Crankshaft and water-pump V-belt pulleys',g=>{
  for(const [y,r]of [[0,.065],[.22,.052]]){ring(g,r,.012,.016,[.39,y,0],M.dark,'x',40);ring(g,r+.002,r-.005,.003,[.398,y,0],M.steel,'x',40);}
 },{shift:[1.15,0,0]});
 enginePart('alternator-pulley','Alternator pulley, shaft and fan',g=>{
  cylinder(g,.009,.075,[.365,.035,-.19],M.steel,'x',20);ring(g,.053,.009,.016,[.39,.035,-.19],M.dark,'x',40);
  for(let i=0;i<10;i++){const a=i*Math.PI/5;pin(g,[.375,.035+.02*Math.cos(a),-.19+.02*Math.sin(a)],[.375,.035+.047*Math.cos(a),-.19+.047*Math.sin(a)],.002,M.steel,6);}
 },{shift:[1.2,.1,-.3]});
 enginePart('accessory-belt','Alternator and water-pump V-belt',g=>{
  const points=[];for(const [y,z,r]of [[0,0,.065],[.22,0,.052],[.035,-.19,.053]])for(let i=0;i<64;i++){const a=i*Math.PI/32;points.push([y+r*Math.cos(a),z+r*Math.sin(a)]);}
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const half=arr=>{const hull=[];for(const p of arr){while(hull.length>1&&cross(hull.at(-2),hull.at(-1),p)<=0)hull.pop();hull.push(p);}return hull;};
  const hull=[...half(points).slice(0,-1),...half([...points].reverse()).slice(0,-1)].map(([y,z])=>new T.Vector3(.40,y,z));hull.push(hull[0]);
  const curve=new T.CurvePath();for(let i=1;i<hull.length;i++)curve.add(new T.LineCurve3(hull[i-1],hull[i]));g.add(new T.Mesh(new T.TubeGeometry(curve,160,.0036,8,false),M.rubber));
 },{shift:[1.33,0,0]});
 enginePart('rear-main-seal','Rear main-seal carrier and crankshaft flange',g=>{ring(g,.056,.026,.018,[-.281,0,0],M.alloy,'x',32);ring(g,.042,.012,.020,[-.308,0,0],M.steel,'x',32);},{parent:bottom,shift:[-.3,0,0]});
 enginePart('coolant-neck','Cylinder-head coolant outlet and heater union',g=>{pin(g,[.25,.31,.05],[.29,.34,.05],.017,M.alloy,24);pin(g,[-.25,.31,0],[-.31,.31,0],.011,M.alloy,20);pin(g,[.23,.22,-.06],[.23,.22,-.10],.011,M.alloy,20);},{systems:['system:cooling'],shift:[.3,.35,0]});
 enginePart('mechanical-injection-pump','Kugelfischer PL04 injection pump',g=>{
  box(g,[.15,.080,.075],[.105,.14,-.235],M.alloy,.012);cylinder(g,.039,.085,[.06,.18,-.235],M.alloy,'y',28);
  cylinder(g,.040,.012,[.21,.14,-.235],M.dark,'x',32);for(const x of [-.005,.055,.115,.175])cylinder(g,.006,.023,[x,.19,-.235],M.steel,'y',12);
  box(g,[.045,.04,.06],[.15,.20,-.235],M.alloy,.009);
 },{parent:injection,systems:['system:fuel'],shift:[.15,.1,-.8],description:'Mechanically driven four-plunger injection pump, with boost-dependent enrichment. The housing and control linkage are reconstructed.'});
 enginePart('pump-drive','Injection-pump toothed drive belt and guard',g=>{
  const points=[[.25,.12,-.24],[.25,.24,-.24],[.25,.30,-.04],[.25,.18,-.04],[.25,.12,-.24]];tube(g,points,.005,M.rubber,36);box(g,[.017,.16,.19],[.27,.21,-.14],M.dark,.02);
 },{parent:injection,shift:[.9,0,-.2]});
 enginePart('throttle-linkage','Mechanical throttle and injection-pump linkage',g=>{
  pin(g,[-.23,.30,-.24],[.18,.30,-.24],.0035,M.steel,12);pin(g,[.14,.23,-.24],[.14,.30,-.24],.0035,M.steel,12);spring(g,[.18,.30,-.24],[.20,.22,-.26],.004,.0008,10);
 },{parent:injection,shift:[0,.4,-.8]});
 for(const [i,x]of stations.entries()){
  enginePart(`injector-${i+1}`,`Mechanical injection valve ${i+1}`,g=>{cylinder(g,.006,.029,[x,.295,-.14],M.steel,'z',12);cylinder(g,.009,.008,[x,.295,-.15],M.steel,'z',6);},{parent:injection,systems:['system:fuel'],shift:[0,.4,-.65]});
  enginePart(`pressure-line-${i+1}`,`High-pressure steel injection line ${i+1}`,g=>tube(g,[[.005+i*.045,.20,-.24],[.005+i*.045,.25,-.30],[x,.31,-.30],[x,.295,-.16]],.0018,M.steel,24),{parent:injection,systems:['system:fuel'],shift:[0,.65,-.7]});
  enginePart(`intake-runner-${i+1}`,`Intake runner ${i+1}`,g=>tube(g,[[x,.30,-.112],[x,.31,-.19],[x,.308,-.24]],.023,M.alloy,20),{parent:injection,shift:[0,.2,-.52]});
 }
 enginePart('intake-plenum','Mechanical-injection intake plenum',g=>{
  cylinder(g,.052,.48,[0,.308,-.27],M.alloy,'x',36);for(const x of [-.23,.23])ring(g,.053,.041,.007,[x,.308,-.27],M.steel,'x',28);
 },{parent:injection,shift:[0,.2,-1.10]});
 enginePart('throttle','Throttle butterfly and housing',g=>{
  ring(g,.041,.032,.055,[-.28,.308,-.27],M.alloy,'x',28);cylinder(g,.031,.002,[-.28,.308,-.27],M.steel,'x',24);pin(g,[-.28,.263,-.27],[-.28,.353,-.27],.003,M.steel,12);
 },{parent:injection,shift:[-.25,.2,-1.2]});

 const compressor=[1.46,.51,.34],turbine=[1.32,.51,.34];
 const turboPart=(id,name,draw,options={})=>add('m10:turbo:'+id,name,draw,{parent:turbo,systems:['system:engine','system:turbo'],sources:['bmw-m-turbo','turbo-supplement'],...options});
 turboPart('compressor-housing','KKK compressor volute and inlet',g=>{
  volute(g,compressor,1,M.alloy);ring(g,.038,.028,.050,[1.50,.51,.34],M.alloy,'x',36);pin(g,[1.47,.575,.40],[1.47,.615,.40],.027,M.alloy,28);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;hardware(g,[1.44,.51+.081*Math.cos(a),.34+.081*Math.sin(a)],'x',.0035,.014);}
 },{shift:[.46,0,.38]});
 turboPart('turbine-housing','KKK cast-iron turbine scroll',g=>{
  volute(g,turbine,-1,M.hot);ring(g,.043,.029,.035,[1.285,.51,.34],M.hot,'x',32);box(g,[.066,.015,.078],[1.32,.43,.37],M.hot,.008);
 },{shift:[-.35,0,.48]});
 turboPart('bearing-housing','Turbocharger centre bearing housing',g=>{
  cylinder(g,.032,.093,[1.39,.51,.34],M.hot,'x',32);for(const x of [1.36,1.42])ring(g,.041,.017,.009,[x,.51,.34],M.steel,'x',28);
 },{shift:[0,.08,.42]});
 turboPart('compressor-wheel','Compressor wheel with curved blades',g=>impeller(g,[1.469,.51,.34],.043),{internal:true,shift:[.72,.1,.42]});
 turboPart('shaft','Turbocharger shaft and thrust collar',g=>{
  cylinder(g,.005,.185,[1.39,.51,.34],M.machined,'x',20);ring(g,.012,.005,.003,[1.422,.51,.34],M.machined,'x',20);
 },{internal:true,shift:[0,.38,.42]});
 turboPart('turbine-wheel','Turbine wheel and blade ring',g=>impeller(g,[1.30,.51,.34],.041,-1),{internal:true,shift:[-.69,.1,.42]});
 turboPart('bearing-bushes','Turbocharger journal bushes and thrust bearing',g=>{
  for(const x of [1.37,1.408])ring(g,.009,.0052,.016,[x,.51,.34],M.copper,'x',20);ring(g,.017,.0055,.003,[1.42,.51,.34],M.copper,'x',24);
 },{internal:true,shift:[0,.58,.42]});
 turboPart('clamping-hardware','Turbocharger housing clamps and studs',g=>{
  for(const x of [1.345,1.435])ring(g,.052,.048,.006,[x,.51,.34],M.steel,'x',40);
  for(const y of [.465,.56])hardware(g,[1.39,y,.383],'z',.004,.024);
 },{shift:[0,.78,.42]});
 turboPart('exhaust-manifold','Turbo exhaust manifold and four port flanges',g=>{
  for(const [i,x]of stations.entries()){
   const p=new T.Vector3(x,.285,.122).applyMatrix4(frame).toArray();
   tube(g,[p,[p[0],p[1]-.025,.29],[1.32,.43,.37]],.019,M.hot,24);
   for(const dx of [-.024,.024])hardware(g,[p[0]+dx,p[1],p[2]+.005],'z',.005,.022);
  }
 },{shift:[0,.15,.85]});
 const throttleInlet=new T.Vector3(-.311,.308,-.27).applyMatrix4(frame).toArray();
 turboPart('charge-pipe','Period compressor-to-plenum charge pipe',g=>tube(g,[[1.47,.575,.40],[1.48,.65,.39],[1.42,.735,.34],[1.28,.765,.13],[1.04,.76,-.08],throttleInlet],.027,M.dark,48),{shift:[0,.6,.4],description:'Direct charge pipe without an intercooler. Bend radii and exact routing follow the factory illustration but are not measured.'});
 turboPart('pressure-limiter','Inlet pressure-limiting valve',g=>{
  cylinder(g,.025,.065,[1.43,.70,.39],M.alloy,'y',28);cylinder(g,.021,.025,[1.43,.746,.39],M.dark,'y',24);pin(g,[1.43,.70,.41],[1.43,.70,.46],.012,M.alloy,20);
 },{shift:[.25,.5,.6]});
 turboPart('oil-supply','Turbo oil supply line and banjo fittings',g=>{
  tube(g,[ports.turboOilFeed,[1.31,.40,.04],[1.39,.43,.34],[1.39,.538,.34]],.0035,M.steel,28);ring(g,.009,.004,.006,[1.39,.541,.34],M.steel,'y',20);ring(g,.009,.004,.006,ports.turboOilFeed,M.steel,'z',20);
 },{systems:['system:engine','system:turbo','system:lubrication'],shift:[0,-.2,.8]});
 turboPart('oil-return','Gravity oil-return pipe to sump',g=>tube(g,[[1.39,.48,.34],[1.34,.36,.32],ports.turboOilReturn],.009,M.dark,24),{systems:['system:engine','system:turbo','system:lubrication'],shift:[0,-.4,.8]});
 turboPart('air-inlet','Air-filter to compressor inlet hose',g=>tube(g,[[1.75,.57,.45],[1.65,.58,.45],[1.57,.52,.34],[1.52,.51,.34]],.033,M.rubber,28),{shift:[.55,.2,.6]});
 turboPart('hose-clamps','Charge-pipe and inlet hose clamps',g=>{
  for(const at of [[1.47,.62,.40],[.89,.77,-.09],[1.55,.52,.34]])ring(g,.031,.027,.008,at,M.steel,'y',32);
 },{shift:[.15,.7,.65]});
 turboPart('pressure-signals','Boost gauge and injection pressure signal hoses',g=>{
  tube(g,[[.92,.75,-.10],[.81,.76,-.25],[.77,.66,-.42],[.66,.72,-.40]],.0025,M.rubber,26);
  tube(g,[[.97,.76,-.1],[1.02,.65,-.27],[1.25,.59,-.24]],.0025,M.rubber,24);
 },{shift:[-.2,.3,-.7]});
 add('m10:air-cleaner','Cylindrical air-filter housing',g=>{
  cylinder(g,.072,.16,[1.74,.57,.46],M.dark,'y',36);for(const y of [.49,.65])ring(g,.073,.066,.005,[1.74,y,.46],M.steel,'y',36);
 },{parent:engine,systems:['system:engine'],shift:[.6,.6,.7]});
 add('m10:air-filter','Pleated air-filter element',g=>{
  ring(g,.065,.040,.13,[1.74,.57,.46],M.paper,'y',40);for(let i=0;i<42;i++){const a=i*Math.PI/21;pin(g,[1.74+.064*Math.cos(a),.509,.46+.064*Math.sin(a)],[1.74+.064*Math.cos(a),.631,.46+.064*Math.sin(a)],.0013,M.paper,5);}
 },{parent:'m10:air-cleaner',systems:['system:engine'],internal:true,shift:[.6,1,.7]});
 for(const s of [-1,1])add('m10:mount-'+s,'Engine mounting arm and rubber isolator',g=>{
  pin(g,[1.18,.37,s*.12],[1.17,.30,s*.35],.018,M.alloy,16);cylinder(g,.035,.050,[1.17,.28,s*.35],M.rubber,'y',24);hardware(g,[1.17,.31,s*.35],'y',.007,.035);
 },{parent:engine,systems:['system:engine','system:structure'],shift:[0,-.4,s*.5]});
 return {engine,turbo,frame};
}

export function turboDrivetrain({add,assembly}){
 const gearbox=assembly('getrag-242:assembly','Four-speed manual transmission','vehicle',['system:transmission'], 'Period four-speed manual layout. Split bellhousing, case, gears, shafts, selectors and rear mount; housing and tooth forms are illustrative.');
 const clutch=assembly('e20:clutch','Flywheel and dry clutch',gearbox,['system:transmission']);
 for(const [id,name,x,r,w,mat] of [
  ['flywheel','Flywheel and ring gear',.845,.129,.025,M.steel],['disc','228 mm sprung clutch disc',.818,.114,.009,M.dark],['pressure-plate','Clutch pressure plate',.792,.119,.024,M.steel],
 ])add('e20:clutch:'+id,name,g=>{
  if(id==='flywheel'){ring(g,r,.023,w,[x,.40,0],mat,'x',56);gear(g,r+.006,.011,[x+.009,.40,0],'x',86,M.steel);}
  else if(id==='disc'){
   ring(g,r,.065,w,[x,.40,0],mat,'x',48);ring(g,.065,.018,.007,[x,.40,0],M.steel,'x',32);
   for(let i=0;i<4;i++){const a=i*Math.PI/2;const p=[x,.40+.044*Math.cos(a),.044*Math.sin(a)];cylinder(g,.007,.033,p,M.steel,i%2?'y':'z',12);}
  }else{
   ring(g,r,.043,w,[x,.40,0],mat,'x',48);for(let i=0;i<18;i++){const a=i*Math.PI/9;pin(g,[x-.014,.40+.045*Math.cos(a),.045*Math.sin(a)],[x-.006,.40+.09*Math.cos(a),.09*Math.sin(a)],.003,M.steel,6);}
  }
 },{parent:clutch,systems:['system:transmission'],internal:true,shift:[-(.5+(id==='flywheel'?0:id==='disc'?.25:.5)),0,0],...(id==='disc'?{basis:'published-dimensions',sources:['turbo-supplement']}:{})});
 add('getrag-242:bellhousing','Ribbed clutch bellhousing',g=>{
  loft(g,[[[.88,.4,0],.145,.145],[[.70,.4,0],.13,.13],[[.56,.4,0],.095,.09],[[.51,.4,0],.085,.08]],M.alloy,{sides:36,wall:.008,roundness:1});
  for(let i=0;i<8;i++){const a=i*Math.PI/4;pin(g,[.87,.4+.145*Math.cos(a),.145*Math.sin(a)],[.55,.4+.084*Math.cos(a),.084*Math.sin(a)],.004,M.alloy,8);hardware(g,[.888,.4+.141*Math.cos(a),.141*Math.sin(a)],'x',.006,.025);}
 },{parent:gearbox,systems:['system:transmission'],shift:[-.35,.1,.5]});
 for(const s of [-1,1])add('getrag-242:case-'+s,s<0?'Gearbox case, left half':'Gearbox case, right half',g=>{
  const shell=new T.Group();
  for(const z of [s*.075,s*.085])box(shell,[.46,.145,.006],[.26,.40,z],M.alloy,.018);
  for(const y of [.33,.47])box(shell,[.46,.008,.085],[.26,y,s*.041],M.alloy,.006);
  for(let i=0;i<8;i++)box(shell,[.009,.15,.012],[.06+i*.055,.40,s*.087],M.alloy,.003);g.add(shell);
 },{parent:gearbox,systems:['system:transmission'],shift:[-.45,.05,s*.6]});
 add('getrag-242:tail','Gearbox rear housing and output flange',g=>{
  loft(g,[[[.03,.4,0],.081,.076],[[-.15,.4,0],.052,.052],[[-.24,.4,0],.045,.041]],M.alloy,{sides:24,wall:.006});
  ring(g,.053,.018,.016,[-.25,.4,0],M.steel,'x',32);
 },{parent:gearbox,systems:['system:transmission'],shift:[-.75,0,0]});
 add('getrag-242:input-shaft','Input shaft and clutch splines',g=>{
  cylinder(g,.013,.35,[.68,.4,0],M.steel,'x',20);for(let i=0;i<12;i++){const a=i*Math.PI/6;pin(g,[.70,.4+.013*Math.cos(a),.013*Math.sin(a)],[.78,.4+.013*Math.cos(a),.013*Math.sin(a)],.0012,M.steel,5);}
 },{parent:gearbox,systems:['system:transmission'],internal:true,shift:[.25,.35,0]});
 add('getrag-242:output-shaft','Mainshaft and rear bearing',g=>{cylinder(g,.014,.78,[.15,.40,0],M.steel,'x',24);for(const x of [.05,.46])ring(g,.031,.014,.017,[x,.4,0],M.machined,'x',24);},{parent:gearbox,systems:['system:transmission'],internal:true,shift:[0,.65,0]});
 add('getrag-242:layshaft','Countershaft',g=>cylinder(g,.012,.43,[.28,.338,.041],M.steel,'x',20),{parent:gearbox,systems:['system:transmission'],internal:true,shift:[0,-.5,.2]});
 for(let i=0;i<4;i++){
  const x=.10+i*.09;
  for(const lower of [false,true])add(`getrag-242:gear-${i+1}-${lower?'counter':'main'}`,`Gear ${i+1}, ${lower?'countershaft':'mainshaft'}`,g=>gear(g,(lower?.028:.042)+(lower?i:-i)*.003,.022,[x,lower?.338:.4,lower?.041:0],'x',22+i*4),{parent:gearbox,systems:['system:transmission'],internal:true,shift:[(i-1.5)*.14,lower?-.65:.95,lower?.22:0]});
  add(`getrag-242:synchro-${i+1}`,`Synchronizer sleeve ${i+1}`,g=>ring(g,.033,.018,.014,[x-.023,.4,0],M.copper,'x',28),{parent:gearbox,systems:['system:transmission'],internal:true,shift:[(i-1.5)*.14,1.2,0]});
 }
 add('getrag-242:reverse-idler','Reverse idler gear and spindle',g=>{gear(g,.023,.019,[.075,.373,-.045],'x',19);cylinder(g,.006,.050,[.075,.373,-.045],M.steel,'x',12);},{parent:gearbox,systems:['system:transmission'],internal:true,shift:[-.3,.5,-.4]});
 add('getrag-242:selectors','Selector rails and shift forks',g=>{
  for(const z of [-.032,0,.032])cylinder(g,.004,.38,[.28,.46,z],M.steel,'x',12);
  for(const x of [.15,.33]){ring(g,.040,.034,.008,[x,.41,0],M.copper,'x',24);pin(g,[x,.442,0],[x,.46,.016],.005,M.steel,10);}
 },{parent:gearbox,systems:['system:transmission'],internal:true,shift:[0,1.42,0]});
 add('getrag-242:top-cover','Gearbox top cover and fasteners',g=>{
  box(g,[.41,.010,.13],[.26,.487,0],M.alloy,.011);for(const x of [.08,.26,.44])for(const z of [-.052,.052])hardware(g,[x,.498,z],'y',.0045,.018);
 },{parent:gearbox,systems:['system:transmission'],shift:[0,1.65,0]});
 add('getrag-242:release','Clutch release bearing, fork and slave cylinder',g=>{
  ring(g,.037,.020,.023,[.70,.40,0],M.steel,'x',28);pin(g,[.70,.40,.025],[.69,.44,.13],.007,M.steel,12);cylinder(g,.020,.095,[.62,.445,.135],M.dark,'x',24);
 },{parent:clutch,systems:['system:transmission'],internal:true,shift:[-.3,.3,.6]});
 add('getrag-242:mount','Transmission crossmember and rubber mounts',g=>{
  box(g,[.065,.022,.45],[-.04,.25,0],M.dark,.007);for(const s of [-1,1]){cylinder(g,.024,.040,[-.04,.28,s*.14],M.rubber,'y',20);hardware(g,[-.04,.30,s*.14],'y',.005,.033);}
 },{parent:gearbox,systems:['system:transmission','system:structure'],shift:[0,-.75,0]});
 const shaft=assembly('e20:propeller','Two-piece driveshaft','vehicle',['system:driveline']);
 for(const [i,from,to]of [[0,propellerAxis.front,propellerAxis.frontBearing],[1,propellerAxis.rearBearing,propellerAxis.rear]])add(`e20:propeller:tube-${i}`,'Driveshaft tube '+(i+1),g=>{
  pin(g,from,to,.024,M.dark,28);for(const p of [from,to])ring(g,.034,.015,.012,p,M.steel,'x',28);
  if(i===0)pin(g,propellerAxis.frontBearing,propellerAxis.rearBearing,.015,M.steel,24);
  else{pin(g,to,[-1.015,.35,0],.016,M.steel,20);ring(g,.041,.018,.016,[-1.015,.35,0],M.steel,'x',28);}
 },{parent:shaft,systems:['system:driveline'],shift:[0,-.6-i*.12,0]});
 add('e20:propeller:flex-disc','Flexible coupling, six sleeves and alternating bolts',g=>{
  ring(g,.054,.021,.025,[-.280,.4,0],M.rubber,'x',36);
  for(let i=0;i<6;i++){const a=i*Math.PI/3,p=[-.280,.4+.040*Math.cos(a),.040*Math.sin(a)];ring(g,.009,.005,.026,p,M.steel,'x',16);hardware(g,p,'x',.007,.037);}
 },{parent:shaft,systems:['system:driveline'],shift:[.25,-.7,0]});
 add('e20:propeller:center-support','Driveshaft center bearing and rubber mount',g=>{
  ring(g,.050,.028,.023,propellerAxis.bearing,M.rubber,'x',32);ring(g,.0275,.015,.020,propellerAxis.bearing,M.steel,'x',28);box(g,[.035,.017,.20],[-.67,.427,0],M.dark,.006);
  for(const z of [-.085,.085])hardware(g,[-.67,.434,z],'y',.005,.022);
 },{parent:shaft,systems:['system:driveline'],shift:[0,-.95,0]});
 const diff=assembly('e20:differential','Limited-slip final drive','vehicle',['system:driveline']);
 add('e20:differential:case','Differential housing',g=>{
  loft(g,[[[-1.03,.35,0],.052,.052],[[-1.17,.35,0],.13,.11],[[-1.38,.35,0],.11,.105]],M.iron,{sides:28,wall:.009,roundness:.6});
  for(const s of [-1,1]){ring(g,.053,.023,.025,[-1.25,.35,s*.14],M.steel,'z',24);cylinder(g,.041,.035,[-1.25,.35,s*.165],M.steel,'z',28);}
 },{parent:diff,systems:['system:driveline'],shift:[-.5,-.5,0]});
 add('e20:differential:cover','Rear cover and mounting bush',g=>{
  box(g,[.016,.20,.22],[-1.405,.35,0],M.alloy,.04);for(const z of [-.085,.085])for(const y of [.29,.42])hardware(g,[-1.42,y,z],'x',.005,.019);ring(g,.034,.014,.050,[-1.43,.47,0],M.rubber,'x',24);
 },{parent:diff,systems:['system:driveline'],shift:[-.9,-.5,0]});
 add('e20:differential:crown','37-tooth crown wheel and differential carrier',g=>{
  gear(g,.086,.020,[-1.25,.35,-.04],'z',37);cylinder(g,.053,.10,[-1.25,.35,.01],M.steel,'z',28);for(const s of [-1,1])ring(g,.044,.023,.014,[-1.25,.35,s*.063],M.steel,'z',24);
 },{parent:diff,systems:['system:driveline'],internal:true,shift:[-.5,.5,-.35]});
 add('e20:differential:pinion','11-tooth input pinion and bearing pair',g=>{
  cylinder(g,.018,.17,[-1.12,.35,0],M.steel,'x',24);gear(g,.028,.025,[-1.19,.35,0],'x',11);for(const x of [-1.06,-1.13])ring(g,.034,.018,.016,[x,.35,0],M.steel,'x',24);
 },{parent:diff,systems:['system:driveline'],internal:true,shift:[.35,.4,0]});
 add('e20:differential:lsd','Limited-slip clutch packs and side gears',g=>{
  for(const s of [-1,1]){gear(g,.040,.015,[-1.25,.35,s*.036],'z',14);for(let i=0;i<5;i++)ring(g,.044,.025,.0025,[-1.25,.35,s*(.048+i*.003)],i%2?M.steel:M.dark,'z',28);}
 },{parent:diff,systems:['system:driveline'],internal:true,shift:[-.5,.8,.4]});
 for(const s of [-1,1])add('e20:halfshaft:'+s,'Rear half shaft and two CV joints',g=>{
  pin(g,[-1.25,.35,s*.16],[-1.25,.2946,s*.59],.014,M.steel,20);
  for(const [y,z]of [[.35,s*.19],[.305,s*.56]]){cylinder(g,.041,.045,[-1.25,y,z],M.steel,'z',28);for(let i=0;i<5;i++)ring(g,.030-i*.001,.014,.005,[-1.25,y,z-s*(.03+i*.006)],M.rubber,'z',24);}
 },{parent:diff,systems:['system:driveline'],shift:[-.35,-.2,s*.8]});
}

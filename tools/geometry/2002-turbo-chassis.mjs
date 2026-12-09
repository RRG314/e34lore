import {enginePoint,ports} from './2002-turbo-datums.mjs';
import {T,M,box,cylinder,ring,tube,pin,loft,patch,hardware,spring} from './2002-turbo-common.mjs';

export function turboChassis({add,assembly}){
 const structure=assembly('e20:structure','Floor, bulkheads and mounting structure','vehicle',['system:structure']);
 add('e20:structure:floor','Floor pan and crossmembers',g=>{
  for(const s of [-1,1]){
   box(g,[1.90,.018,.49],[-.10,.267,s*.377],M.paint,.012);
   box(g,[2.3,.078,.075],[-.12,.245,s*.64],M.dark,.014);
   for(const x of [-.45,.13])box(g,[.085,.052,.48],[x,.285,s*.375],M.paint,.012);
  }
 },{parent:structure,systems:['system:structure'],shift:[0,-.45,0]});
 add('e20:structure:tunnel','Raised transmission tunnel',g=>{
  loft(g,[[[-1.04,.306,0],.11,.055],[[-.52,.348,0],.12,.08],[[.05,.421,0],.145,.12],[[.68,.424,0],.19,.14]],M.paint,{sides:20,roundness:.45,wall:.006});
 },{parent:structure,systems:['system:structure'],shift:[0,-.55,0]});
 add('e20:structure:bulkhead','Engine-bay bulkhead and transmission aperture',g=>{
  for(const s of [-1,1])box(g,[.018,.50,.40],[.724,.573,s*.411],M.paint,.015);
  box(g,[.018,.20,.32],[.724,.74,0],M.paint,.01);
 },{parent:structure,systems:['system:structure'],shift:[.2,.15,0]});
 add('e20:structure:rear-bulkhead','Rear-seat bulkhead and parcel shelf',g=>{
  box(g,[.026,.45,1.15],[-1.03,.63,0],M.paint,.012);box(g,[.43,.017,1.14],[-1.19,.852,0],M.paint,.015);
 },{parent:structure,systems:['system:structure'],shift:[-.25,.25,0]});
 for(const s of [-1,1]){
  add('e20:structure:front-rail-'+s,'Front chassis rail',g=>loft(g,[[[.66,.27,s*.37],.037,.041],[[1.23,.27,s*.37],.039,.043],[[1.84,.39,s*.37],.032,.035]],M.paint,{sides:12,roundness:.3}),{parent:structure,systems:['system:structure'],shift:[.25,-.3,s*.4]});
  add('e20:structure:strut-tower-'+s,'Front inner fender and strut tower',g=>{
   loft(g,[[[1.25,.45,s*.49],.125,.055],[[1.25,.61,s*.51],.10,.07],[[1.25,.79,s*.52],.085,.03]],M.paint,{sides:28,roundness:.95,up:[1,0,0],wall:.006});
   ring(g,.086,.038,.010,[1.25,.82,s*.52],M.paint,'y',32);
   patch(g,M.paint,(u,v)=>[.76+u*.96,.46+v*.26,s*(.66-.13*Math.sin(v*Math.PI/2))],24,8);
  },{parent:structure,systems:['system:structure'],shift:[.15,.3,s*.55]});
  add('e20:structure:rear-wheelhouse-'+s,'Rear wheelhouse and shock support',g=>{
   patch(g,M.paint,(u,v)=>{const a=u*Math.PI;return[-1.25+.335*Math.cos(a),.295+.335*Math.sin(a),s*(.41+v*.23)];},40,6);
   box(g,[.18,.020,.19],[-1.40,.79,s*.48],M.paint,.018);
  },{parent:structure,systems:['system:structure'],shift:[-.15,.3,s*.55]});
 }
 const front=assembly('e20:front-axle','Front suspension and steering','vehicle',['system:suspension','system:front-suspension'], 'MacPherson struts, lower control arms and radius rods with a steering box, centre link and tie rods.');
 add('e20:front-axle:crossmember','Front axle carrier',g=>{
  loft(g,[[[1.15,.275,-.48],.04,.04],[[1.15,.235,-.20],.055,.045],[[1.15,.235,.20],.055,.045],[[1.15,.275,.48],.04,.04]],M.dark,{sides:14,roundness:.4,up:[1,0,0]});
  for(const s of [-1,1]){box(g,[.13,.022,.095],[1.15,.30,s*.37],M.dark,.007);hardware(g,[1.15,.315,s*.37],'y',.007,.035);}
 },{parent:front,systems:['system:suspension','system:front-suspension'],shift:[.25,-.65,0]});
 for(const s of [-1,1]){
  const side=s<0?'left':'right',strut=assembly(`e20:front-${side}:strut`,`Front ${side} strut`,front,['system:suspension','system:front-suspension']);
  const low=[1.25,.285,s*.60],top=[1.25,.81,s*.52];
  add(`${strut}:tube`,'Strut housing and steering knuckle',g=>{
   pin(g,low,[1.25,.62,s*.55],.022,M.dark,28);box(g,[.075,.105,.035],[1.25,.30,s*.60],M.iron,.015);pin(g,low,[1.25,.295,s*.66],.020,M.steel,24);
  },{parent:strut,systems:['system:suspension','system:front-suspension'],shift:[.15,-.25,s*.6]});
  add(`${strut}:insert`,'Damper insert and piston rod',g=>{
   pin(g,[1.25,.32,s*.595],[1.25,.58,s*.555],.017,M.steel,24);pin(g,[1.25,.58,s*.555],top,.009,M.chrome,20);
  },{parent:strut,systems:['system:suspension','system:front-suspension'],internal:true,shift:[.15,.9,s*.6]});
  add(`${strut}:spring`,'Front coil spring',g=>spring(g,[1.25,.49,s*.56],[1.25,.76,s*.527],.065,.006,6),{parent:strut,systems:['system:suspension','system:front-suspension'],shift:[.15,.5,s*.6]});
  add(`${strut}:seats`,'Spring seats and isolators',g=>{for(const [y,z]of [[.48,s*.561],[.77,s*.526]]){ring(g,.078,.025,.008,[1.25,y,z],M.dark,'y',32);ring(g,.068,.052,.006,[1.25,y+.006,z],M.rubber,'y',32);}},{parent:strut,systems:['system:suspension','system:front-suspension'],shift:[.15,.78,s*.6]});
  add(`${strut}:mount`,'Upper strut mount, bearing and three studs',g=>{
   ring(g,.065,.012,.025,top,M.rubber,'y',28);ring(g,.030,.009,.012,[1.25,.825,s*.52],M.steel,'y',24);
   for(let i=0;i<3;i++){const a=i*Math.PI*2/3;hardware(g,[1.25+.055*Math.cos(a),.833,s*.52+.055*Math.sin(a)],'y',.005,.025);}
  },{parent:strut,systems:['system:suspension','system:front-suspension'],shift:[.15,1.15,s*.6]});
  add(`e20:front-${side}:control-arm`,'Lower control arm and ball joint',g=>{
   loft(g,[[[1.12,.26,s*.23],.035,.018],[[1.20,.25,s*.42],.028,.016],[[1.25,.26,s*.61],.031,.020]],M.dark,{sides:14,roundness:.35});
   cylinder(g,.027,.032,[1.12,.26,s*.23],M.rubber,'x',24);cylinder(g,.020,.035,[1.25,.26,s*.61],M.steel,'y',20);
  },{parent:front,systems:['system:suspension','system:front-suspension'],shift:[.20,-.55,s*.4]});
  add(`e20:front-${side}:radius-rod`,'Front tension/radius rod and bushes',g=>{
   pin(g,[1.22,.25,s*.59],[1.74,.29,s*.48],.012,M.dark,20);cylinder(g,.031,.06,[1.74,.29,s*.48],M.rubber,'x',24);hardware(g,[1.78,.29,s*.48],'x',.007,.03);loft(g,[[[1.74,.38,s*.37],.037,.008],[[1.74,.31,s*.46],.041,.008],[[1.74,.29,s*.48],.041,.009]],M.paint,{sides:12,roundness:.25,up:[1,0,0]});
  },{parent:front,systems:['system:suspension','system:front-suspension'],shift:[.55,-.55,s*.4]});
 }
 add('e20:steering:box','ZF-Gemmer steering box and pitman arm',g=>{
  box(g,[.12,.10,.09],[.92,.46,-.40],M.iron,.025);cylinder(g,.032,.07,[.92,.40,-.40],M.iron,'y',24);pin(g,[.92,.36,-.40],[1.06,.31,-.39],.016,M.steel,16);pin(g,[.92,.50,-.40],[.76,.64,-.36],.013,M.steel,16);
 },{parent:front,systems:['system:suspension','system:front-suspension','system:steering'],shift:[.05,.25,-.8]});
 add('e20:steering:center-link','Steering centre link and idler arm',g=>{
  pin(g,[1.06,.31,-.39],[1.06,.31,.40],.009,M.steel,20);pin(g,[1.06,.31,.40],[.93,.39,.41],.012,M.steel,16);cylinder(g,.023,.04,[.93,.41,.41],M.rubber,'y',20);
 },{parent:front,systems:['system:suspension','system:steering'],shift:[.1,-.7,0]});
 for(const s of [-1,1])add('e20:steering:tie-rod-'+s,'Tie rod, adjuster sleeve and ball joints',g=>{
  pin(g,[1.06,.31,s*.39],[1.21,.32,s*.60],.008,M.steel,16);for(const p of [[1.06,.31,s*.39],[1.21,.32,s*.60]])cylinder(g,.015,.03,p,M.dark,'y',20);
  ring(g,.012,.008,.055,[1.14,.315,s*.495],M.steel,'z',20);
 },{parent:front,systems:['system:suspension','system:steering'],shift:[.2,-.5,s*.6]});
 add('e20:front-axle:antiroll','Front anti-roll bar and mounting clamps',g=>{
  tube(g,[[1.24,.28,-.56],[1.54,.22,-.49],[1.57,.20,-.30],[1.57,.20,.30],[1.54,.22,.49],[1.24,.28,.56]],.010,M.dark,40);
  for(const s of [-1,1]){ring(g,.017,.010,.035,[1.57,.20,s*.30],M.rubber,'z',24);box(g,[.052,.008,.04],[1.57,.184,s*.30],M.steel,.003);}
 },{parent:front,systems:['system:suspension','system:front-suspension'],shift:[.4,-.85,0]});
 const rear=assembly('e20:rear-axle','Rear semi-trailing-arm suspension','vehicle',['system:suspension','system:rear-suspension'], 'Rubber-mounted rear axle carrier, independent semi-trailing arms, separate coil springs and dampers.');
 add('e20:rear-axle:carrier','Rubber-mounted rear axle carrier',g=>{
  tube(g,[[-.90,.31,-.55],[-.87,.29,-.32],[-.92,.27,0],[-.87,.29,.32],[-.90,.31,.55]],.036,M.dark,40);
  for(const s of [-1,1]){cylinder(g,.048,.068,[-.90,.33,s*.55],M.rubber,'y',28);hardware(g,[-.90,.37,s*.55],'y',.008,.045);}
 },{parent:rear,systems:['system:suspension','system:rear-suspension'],shift:[-.3,-.65,0]});
 for(const s of [-1,1]){
  const side=s<0?'left':'right',arm=assembly(`e20:rear-${side}:arm`,`Rear ${side} semi-trailing arm`,rear,['system:suspension','system:rear-suspension']);
  add(arm+':casting','Semi-trailing arm weldment and bushes',g=>{
   const a=[-.89,.30,s*.28],b=[-.99,.30,s*.49],hub=[-1.25,.2946,s*.60];
   for(const p of [a,b]){loft(g,[[p,.025,.023],[[(-1.25+p[0])/2,.26,s*.54],.042,.029],[hub,.055,.035]],M.dark,{sides:16,roundness:.45});cylinder(g,.023,.052,p,M.rubber,'z',24);}
   ring(g,.050,.025,.075,hub,M.dark,'z',28);ring(g,.090,.025,.009,[-1.19,.31,s*.40],M.dark,'y',28);
  },{parent:arm,systems:['system:suspension','system:rear-suspension'],shift:[-.3,-.65,s*.5]});
  add(arm+':spring','Rear coil spring',g=>spring(g,[-1.19,.34,s*.40],[-1.17,.61,s*.40],.065,.0065,6),{parent:rear,systems:['system:suspension','system:rear-suspension'],shift:[-.3,.55,s*.5]});
  add(arm+':spring-pads','Rear spring pads',g=>{for(const y of [.33,.62])ring(g,.075,.040,.012,[-1.18,y,s*.40],M.rubber,'y',28);},{parent:rear,systems:['system:suspension','system:rear-suspension'],shift:[-.3,.77,s*.5]});
  add(arm+':damper','Rear damper, rod and dust cover',g=>{
   pin(g,[-1.31,.29,s*.55],[-1.36,.59,s*.49],.021,M.dark,28);pin(g,[-1.36,.59,s*.49],[-1.40,.78,s*.47],.008,M.chrome,20);cylinder(g,.028,.13,[-1.385,.70,s*.478],M.rubber,'y',24);
  },{parent:rear,systems:['system:suspension','system:rear-suspension'],shift:[-.55,.2,s*.7]});
  add(arm+':shock-mount','Rear damper upper mount and fixings',g=>{
   ring(g,.035,.008,.028,[-1.40,.79,s*.47],M.rubber,'y',24);for(const dx of [-.026,.026])hardware(g,[-1.40+dx,.81,s*.47],'y',.005,.025);
  },{parent:rear,systems:['system:suspension','system:rear-suspension'],shift:[-.55,.6,s*.7]});
 }
 add('e20:rear-axle:antiroll','Rear anti-roll bar and drop links',g=>{
  tube(g,[[-1.25,.29,-.45],[-1.05,.24,-.41],[-1.04,.23,.41],[-1.25,.29,.45]],.008,M.dark,34);
  for(const s of [-1,1])pin(g,[-1.25,.29,s*.45],[-1.25,.36,s*.46],.006,M.steel,16);
 },{parent:rear,systems:['system:suspension','system:rear-suspension'],shift:[-.2,-.9,0]});

 const brakes=assembly('e20:brakes','Front discs and rear drum brakes','vehicle',['system:brakes'], 'Dual-circuit hydraulic system. Ventilated 256 mm front discs and fixed four-piston calipers; 250 mm rear drums with mechanical parking-brake shoes.');
 for(const [axle,x,track]of [['front',1.25,1.375],['rear',-1.25,1.362]])for(const s of [-1,1]){
  const side=s<0?'left':'right',z=s*track/2,id=assembly(`e20:brake:${axle}-${side}`,`${axle==='front'?'Front':'Rear'} ${side} brake and hub`,brakes,['system:brakes']);
  add(id+':hub','Wheel hub and bearing set',g=>{
   ring(g,.065,.022,.014,[x,.2946,z-s*.056],M.steel,'z',32);cylinder(g,.027,.070,[x,.2946,z-s*.076],M.steel,'z',28);
   for(const dz of [.052,.09])ring(g,.036,.022,.014,[x,.2946,z-s*dz],M.machined,'z',28);
  },{parent:id,systems:['system:brakes','system:suspension'],shift:[0,-.15,s*.45]});
  if(axle==='front'){
   add(id+':disc','256 mm ventilated front brake disc',g=>{
    for(const dz of [-.006,.006])ring(g,.128,.057,.006,[x,.2946,z-s*.061+dz],M.rotor,'z',56);
    for(let i=0;i<30;i++){const a=i*Math.PI/15;pin(g,[x+.063*Math.cos(a),.2946+.063*Math.sin(a),z-s*.061],[x+.123*Math.cos(a+.08),.2946+.123*Math.sin(a+.08),z-s*.061],.003,M.iron,5);}
    ring(g,.060,.025,.026,[x,.2946,z-s*.045],M.iron,'z',36);
   },{parent:id,systems:['system:brakes'],shift:[0,0,s*.75],basis:'published-dimensions',sources:['bmw-brochure']});
   for(const half of [-1,1])add(id+':caliper-'+half,'Fixed four-piston caliper half',g=>{
    const zz=z-s*.063+half*.025;box(g,[.065,.13,.028],[x-.105,.2946,zz],M.iron,.022);
    for(const y of [.265,.325])cylinder(g,.026,.027,[x-.105,y,zz],M.iron,'z',28);
    for(const y of [.24,.35])hardware(g,[x-.105,y,zz],'z',.006,.035);
   },{parent:id,systems:['system:brakes'],shift:[-.2,0,s*(1+half*.2)]});
   for(const q of [-1,1])add(id+':pad-'+q,'Front brake pad and backing plate',g=>{
    box(g,[.049,.092,.004],[x-.103,.2946,z-s*.061+q*.013],M.steel,.008);box(g,[.044,.085,.008],[x-.103,.2946,z-s*.061+q*.008],M.dark,.008);
   },{parent:id,systems:['system:brakes'],shift:[-.14,.22,s*(.85+q*.16)]});
   add(id+':pins','Pad retaining pins, spring and bleed screws',g=>{
    for(const y of [.263,.326])pin(g,[x-.105,y,z-s*.10],[x-.105,y,z-s*.02],.003,M.steel,12);
    box(g,[.025,.043,.003],[x-.14,.2946,z-s*.059],M.steel,.002);hardware(g,[x-.105,.362,z-s*.05],'y',.0035,.014);
   },{parent:id,systems:['system:brakes'],shift:[-.28,.45,s*1.25]});
  }else{
   add(id+':drum','250 mm rear brake drum',g=>{
    ring(g,.132,.125,.052,[x,.2946,z-s*.066],M.iron,'z',56);ring(g,.132,.032,.008,[x,.2946,z-s*.035],M.iron,'z',56);
    ring(g,.069,.025,.019,[x,.2946,z-s*.033],M.iron,'z',32);
   },{parent:id,systems:['system:brakes'],shift:[0,0,s*.95],basis:'published-dimensions',sources:['bmw-brochure']});
   add(id+':backplate','Rear drum brake backing plate',g=>ring(g,.128,.030,.003,[x,.2946,z-s*.103],M.dark,'z',48),{parent:id,systems:['system:brakes'],shift:[0,0,s*.42]});
   for(const q of [-1,1])add(id+':shoe-'+q,'Rear brake shoe and friction lining',g=>{
    const frame=new T.Group();frame.position.set(x,.2946,z-s*.075);
    for(const [r,w,mat]of [[.120,.040,M.dark],[.113,.005,M.steel]]){
     patch(frame,mat,(u,v)=>{const a=(q<0?.15:1.15)*Math.PI+u*.70*Math.PI;return[r*Math.cos(a),r*Math.sin(a),(v-.5)*w];},36,3);
    }g.add(frame);
   },{parent:id,systems:['system:brakes'],internal:true,shift:[q*.23,0,s*.68]});
   add(id+':wheel-cylinder','Rear wheel cylinder and dust boots',g=>{
    cylinder(g,.013,.075,[x,.385,z-s*.075],M.iron,'x',24);for(const dx of [-.044,.044])cylinder(g,.015,.016,[x+dx,.385,z-s*.075],M.rubber,'x',20);
   },{parent:id,systems:['system:brakes'],internal:true,shift:[0,.4,s*.7]});
   add(id+':springs','Shoe return springs, hold-down pins and adjusters',g=>{
    for(const y of [.20,.36])spring(g,[x-.075,y,z-s*.072],[x+.075,y,z-s*.072],.005,.0012,18);
    for(const dx of [-.09,.09]){pin(g,[x+dx,.2946,z-s*.11],[x+dx,.2946,z-s*.06],.002,M.steel,10);cylinder(g,.009,.005,[x+dx,.2946,z-s*.056],M.steel,'z',16);}
    pin(g,[x-.07,.205,z-s*.075],[x+.07,.205,z-s*.075],.005,M.steel,12);
   },{parent:id,systems:['system:brakes'],internal:true,shift:[0,.65,s*.72]});
   add(id+':parking-lever','Mechanical parking-brake lever and cable end',g=>{
    pin(g,[x+.065,.22,z-s*.077],[x+.09,.35,z-s*.077],.005,M.steel,12);pin(g,[x+.065,.22,z-s*.077],[x+.15,.23,z-s*.10],.003,M.steel,12);
   },{parent:id,systems:['system:brakes'],internal:true,shift:[.3,-.2,s*.75]});
  }
 }
 add('e20:brakes:servo','Brake vacuum servo, master cylinder and reservoir',g=>{
  cylinder(g,.086,.067,[.84,.68,-.49],M.dark,'x',36);cylinder(g,.019,.17,[.97,.68,-.49],M.steel,'x',24);box(g,[.12,.06,.065],[.97,.738,-.49],M.reservoir,.017);cylinder(g,.018,.010,[.97,.775,-.49],M.dark,'y',20);
 },{parent:brakes,systems:['system:brakes'],shift:[.25,.4,-.8]});
 const lines=[
  [[1.00,.67,-.50],[1.07,.57,-.48],[1.22,.42,-.55],[1.145,.36,-.61]],
  [[1.02,.67,-.50],[1.13,.61,0],[1.20,.44,.49],[1.145,.36,.61]],
  [[1.00,.66,-.50],[.74,.37,-.45],[-.7,.29,-.45],[-1.03,.32,-.30],[-1.12,.35,-.60]],
  [[-1.03,.32,-.30],[-.94,.32,.30],[-1.12,.35,.60]],
 ];
 for(const [i,points]of lines.entries())add('e20:brakes:line-'+i,'Brake hydraulic pipe '+(i+1),g=>tube(g,points,.0025,M.steel,40),{parent:brakes,systems:['system:brakes'],shift:[0,-.5,i%2?.5:-.5]});
 for(const [axle,x]of [['front',1.25],['rear',-1.25]])for(const s of [-1,1])add(`e20:brakes:hose-${axle}-${s}`,'Flexible brake hose and retaining bracket',g=>{
  tube(g,[[x+.10,.44,s*.50],[x+.02,.41,s*.56],[x-.10,.35,s*.62]],.005,M.rubber,26);box(g,[.025,.028,.003],[x+.10,.44,s*.50],M.steel,.003);
 },{parent:brakes,systems:['system:brakes'],shift:[0,.3,s*.9]});
 add('e20:brakes:parking-cables','Parking-brake cables and equalizer',g=>{
  for(const s of [-1,1])tube(g,[[.00,.33,0],[-.65,.27,s*.17],[-1.0,.27,s*.37],[-1.10,.23,s*.57]],.004,M.rubber,40);
  box(g,[.04,.009,.095],[.0,.33,0],M.steel,.004);
 },{parent:brakes,systems:['system:brakes'],shift:[0,-.75,0]});
}

export function turboAncillaries({add,assembly}){
 const cooling=assembly('e20:cooling','Cooling circuit and oil cooler','vehicle',['system:cooling']);
 add('e20:cooling:radiator','Radiator, tanks and finned core',g=>{
  box(g,[.042,.40,.48],[1.77,.53,0],M.dark,.012);for(let i=0;i<42;i++)box(g,[.045,.003,.47],[1.77,.34+i*.009,0],M.steel,.0004);
  for(const y of [.38,.81])box(g,[.065,.044,.54],[1.77,y-.06,0],M.dark,.01);
  cylinder(g,.023,.010,[1.77,.783,.15],M.steel,'y',24);
 },{parent:cooling,systems:['system:cooling'],shift:[.8,.5,0]});
 add('e20:cooling:fan','Mechanically driven cooling fan',g=>{
  cylinder(g,.027,.022,[1.59,.59,.11],M.reservoir,'x',28);cylinder(g,.015,.033,[1.57,.59,.11],M.steel,'x',24);
  for(let i=0;i<5;i++)patch(g,M.reservoir,(u,v)=>{const a=i*Math.PI*2/5+u*.24+(v-.5)*.20,r=.025+u*.135;return[1.59+(v-.5)*.027,.59+r*Math.cos(a),.11+r*Math.sin(a)];},12,4);
 },{parent:cooling,systems:['system:cooling'],shift:[.65,.5,0]});
 add('e20:cooling:thermostat','External thermostat and three hose connections',g=>{
  cylinder(g,.030,.075,[1.56,.40,-.19],M.alloy,'y',28);pin(g,[1.56,.41,-.19],[1.63,.41,-.19],.016,M.alloy,20);pin(g,[1.56,.43,-.19],[1.56,.46,-.24],.014,M.alloy,20);
 },{parent:cooling,systems:['system:cooling'],shift:[.5,0,-.6]});
 const hoses=[
  [[1.76,.735,.20],[1.61,.74,.22],ports.upperCoolant],
  [[1.77,.34,-.20],[1.70,.35,-.22],[1.63,.41,-.19]],
  [[1.56,.46,-.24],[1.52,.52,-.10],ports.pumpFeed],
  [ports.heaterFeed,[.81,.69,.14],[.735,.69,.07]],
  [[.735,.69,-.07],[.91,.63,-.10],ports.heaterReturn],
 ];
 for(const [i,points]of hoses.entries())add('e20:cooling:hose-'+i,'Coolant hose '+(i+1),g=>{
  tube(g,points,i>2?.010:.016,M.rubber,26);for(const p of [points[0],points.at(-1)])ring(g,(i>2?.010:.016)+.002,i>2?.010:.016,.008,p,M.steel,'y',24);
 },{parent:cooling,systems:['system:cooling'],shift:[.4,.3,i%2?-.4:.4]});
 add('e20:cooling:oil-cooler','Front-mounted engine oil cooler and pipes',g=>{
  box(g,[.045,.095,.34],[1.84,.275,.04],M.dark,.008);for(let i=0;i<10;i++)box(g,[.048,.003,.33],[1.84,.235+i*.009,.04],M.steel,.0004);
  for(const s of [-1,1])tube(g,[[1.84,.29,.04+s*.16],[1.65,.30,s*.21],[1.34,.44,s*.17]],.006,M.rubber,26);
 },{parent:cooling,systems:['system:cooling','system:lubrication'],shift:[1,-.15,0]});
 const fuel=assembly('e20:fuel','Fuel tank, delivery and return','vehicle',['system:fuel']);
 add('e20:fuel:tank','70-litre fuel tank and mounting flange',g=>{
  loft(g,[[[-1.36,.375,.30],.29,.07],[[-1.72,.36,.30],.29,.10],[[-2.08,.38,.30],.28,.07]],M.dark,{sides:24,roundness:.25});
  for(const x of [-1.43,-1.99])for(const z of [.04,.57])hardware(g,[x,.45,z],'y',.005,.02);
 },{parent:fuel,systems:['system:fuel'],shift:[-.3,-.65,.3],description:'Nominal 70-litre Turbo tank. External shape, wall thickness and exact internal capacity are not dimensionally verified.'});
 add('e20:fuel:sender','Tank pickup and fuel-level sender',g=>{
  ring(g,.040,.010,.006,[-1.72,.465,.31],M.steel,'y',28);pin(g,[-1.72,.46,.31],[-1.72,.30,.31],.004,M.steel,12);box(g,[.055,.024,.025],[-1.68,.30,.31],M.reservoir,.008);
 },{parent:fuel,systems:['system:fuel','system:electrical'],internal:true,shift:[-.25,.65,.3]});
 add('e20:fuel:filler','Fuel filler neck, hose and cap',g=>{
  tube(g,[[-1.72,.43,.31],[-1.88,.52,.45],[-1.99,.64,.61],[-2.00,.69,.73]],.023,M.dark,26);cylinder(g,.030,.014,[-2.00,.69,.745],M.chrome,'z',28);
 },{parent:fuel,systems:['system:fuel'],shift:[-.4,.3,.7]});
 add('e20:fuel:pump','Electric delivery pump, filter and bracket',g=>{
  cylinder(g,.025,.13,[-1.12,.24,.26],M.steel,'x',24);cylinder(g,.022,.07,[-.98,.24,.26],M.alloy,'x',24);ring(g,.027,.025,.015,[-1.12,.24,.26],M.rubber,'x',24);box(g,[.09,.005,.08],[-1.12,.21,.26],M.dark,.004);
 },{parent:fuel,systems:['system:fuel','system:electrical'],shift:[0,-.5,.5]});
 for(const [i,z]of [.24,.265].entries())add('e20:fuel:line-'+i,i?'Fuel return line':'Fuel supply line',g=>tube(g,[[-1.72,.45,.31],[-1.12,.25,z],[.65,.30,z],[.85,.52,-.25],i?ports.fuelReturn:ports.fuelSupply],.003,M.steel,50),{parent:fuel,systems:['system:fuel'],shift:[0,-.5,.4+i*.15]});
 const exhaust=assembly('e20:exhaust','Turbo outlet and exhaust system','vehicle',['system:exhaust']);
 add('e20:exhaust:downpipe','Turbo turbine outlet and front exhaust pipe',g=>{
  tube(g,[[1.27,.51,.34],[1.16,.43,.35],[.91,.22,.25],[.40,.18,.22]],.028,M.hot,42);ring(g,.043,.029,.009,[1.27,.51,.34],M.steel,'x',28);
 },{parent:exhaust,systems:['system:exhaust'],shift:[.2,-.65,.3]});
 add('e20:exhaust:centre','Centre silencer and pipe',g=>{
  tube(g,[[.40,.18,.22],[-.35,.17,.20],[-.97,.20,.20]],.026,M.steel,32);loft(g,[[[-.28,.18,.20],.073,.048],[[-.54,.18,.20],.078,.05],[[-.78,.18,.20],.073,.048]],M.steel,{sides:24,roundness:.85});
 },{parent:exhaust,systems:['system:exhaust'],shift:[0,-.9,.25]});
 add('e20:exhaust:rear','Rear silencer and tailpipe',g=>{
  tube(g,[[-.97,.20,.20],[-1.25,.24,.15],[-1.57,.22,.05],[-1.83,.20,-.20]],.026,M.steel,32);loft(g,[[[-1.64,.22,-.06],.12,.064],[[-1.92,.22,-.06],.13,.064],[[-2.02,.22,-.06],.12,.064]],M.steel,{sides:24,roundness:.8});tube(g,[[-2.02,.22,-.15],[-2.17,.22,-.22]],.027,M.steel,16);ring(g,.028,.024,.040,[-2.17,.22,-.22],M.chrome,'x',28);
 },{parent:exhaust,systems:['system:exhaust'],shift:[-.4,-1.05,-.2]});
 add('e20:exhaust:mounts','Exhaust clamps and rubber hangers',g=>{
  for(const [x,y,z]of [[.45,.18,.22],[-.82,.20,.20],[-1.97,.22,-.06]]){
   ring(g,.033,.027,.009,[x,y,z],M.steel,'x',24);ring(g,.025,.012,.013,[x,y+.045,z],M.rubber,'z',24);
   pin(g,[x,y+.025,z],[x,y+.045,z],.004,M.steel,12);if(x< -1.5)pin(g,[x,y+.065,z],[x,.478,z],.004,M.steel,14);
  }
 },{parent:exhaust,systems:['system:exhaust'],shift:[0,-1.25,0]});
 const electrics=assembly('e20:electrical','Battery, lighting and representative harnesses','vehicle',['system:electrical']);
 add('e20:electrical:battery','12 V battery, clamp and cables',g=>{
  box(g,[.23,.18,.145],[1.56,.56,-.48],M.dark,.009);box(g,[.24,.022,.15],[1.56,.66,-.48],M.trim,.004);for(const x of [1.49,1.64])cylinder(g,.007,.015,[x,.68,-.48],M.steel,'y',16);
  box(g,[.026,.012,.17],[1.56,.68,-.48],M.steel,.003);tube(g,[[1.49,.68,-.48],[1.39,.55,-.43],[1.32,.44,-.31]],.005,M.rubber,22);
 },{parent:electrics,systems:['system:electrical'],shift:[.5,.4,-.8]});
 add('e20:electrical:fuse-box','Fuse box and ignition relay housing',g=>{
  box(g,[.14,.045,.074],[.86,.77,-.49],M.dark,.007);box(g,[.13,.01,.065],[.86,.798,-.49],M.trim,.004);for(let i=0;i<12;i++)cylinder(g,.003,.023,[.80+i*.010,.784,-.49],M.white,'z',10);
 },{parent:electrics,systems:['system:electrical'],shift:[0,.6,-.6]});
 add('e20:electrical:washer','Washer reservoir, pump and supply hose',g=>{
  cylinder(g,.060,.16,[1.35,.58,.49],M.reservoir,'y',32);cylinder(g,.023,.012,[1.35,.67,.49],M.reservoir,'y',24);tube(g,[[1.35,.52,.53],[1.26,.72,.60],[.82,.82,.59]],.0025,M.rubber,30);
 },{parent:electrics,systems:['system:electrical'],shift:[.2,.35,.75]});
 const routes=[
  ['bay','Engine-bay main loom',[[.75,.72,-.49],[1.00,.73,-.55],[1.55,.49,-.55],[1.82,.57,-.52],[1.83,.57,.52]]],
  ['engine','Starter, alternator and ignition loom',[[.76,.71,-.47],[.89,.51,-.28],[1.00,.44,-.15],ports.alternator]],
  ['cabin','Dashboard and instrument loom',[[.75,.72,-.49],[.63,.72,-.38],[.60,.75,0],[.59,.75,.49]]],
  ['rear','Rear body and lighting loom',[[.63,.72,-.38],[.53,.31,-.56],[-.65,.31,-.56],[-1.18,.56,-.56],[-2.10,.62,-.48],[-2.10,.62,.48]]],
 ];
 for(const [id,name,points]of routes)add('e20:electrical:loom-'+id,name,g=>{
  tube(g,points,.006,M.wire,48);for(const p of [points[0],points.at(-1)])box(g,[.018,.014,.025],p,M.trim,.003);
 },{parent:electrics,systems:['system:electrical'],behindTrim:id==='cabin'||id==='rear',shift:[0,.55,id==='rear'?-.7:.7],description:'Representative harness routing and connectors. Individual circuits, pinouts and factory wire positions have not been verified.'});
}

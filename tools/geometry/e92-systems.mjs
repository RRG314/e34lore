import {M,box,cylinder,ring,tube,lathe,pin,loft,patch,hardware} from './e92-build-common.mjs';

export function e92Systems({add,assembly,hoodHeight}){
 const structure=assembly('e92:structure','Floor, bulkheads and mounting structure','vehicle',['system:structure']);
 const o={parent:structure,systems:['system:structure'],sources:['bmw-e92-dimensions']};
 for(const s of [-1,1]){
  add('e92:floor-'+s,(s<0?'Left':'Right')+' pressed floor pan',g=>{
   patch(g,M.paint,(u,v)=>{const x=-1.05+u*1.77,z=s*(.18+v*.57);return[x,.278+.016*Math.cos(x*24)*Math.sin(v*Math.PI)**2+.02*v**6,z];},56,12);
   for(const x of [-.80,-.22,.25])box(g,[.055,.04,.49],[x,.265,s*.45],M.dark,.009);
  },{...o,behindTrim:true,shift:[0,-.5,s*.5]});
  add('e92:rail-'+s,(s<0?'Left':'Right')+' longitudinal rail and sill reinforcement',g=>{loft(g,[[[-2.04,.37,s*.58],.052,.040],[[-1.5,.29,s*.56],.055,.044],[[.65,.25,s*.46],.055,.045],[[1.92,.44,s*.49],.052,.048]],M.dark,{sides:16,roundness:.3,wall:.006});box(g,[1.76,.075,.060],[-.17,.30,s*.75],M.dark,.01);},{...o,shift:[0,-.55,s*.55]});
  add('e92:front-tower-'+s,(s<0?'Left':'Right')+' front strut tower',g=>{
   const p=lathe(g,[[.115,0],[.118,.028],[.095,.067],[.082,.10],[.038,.10],[.038,.106],[.085,.106],[.10,.072],[.125,.031],[.125,0]],M.paint,'y',48);p.position.set(1.29,.665,s*.59);
   for(let i=0;i<3;i++){const a=i*Math.PI*2/3;hardware(g,[1.29+.063*Math.cos(a),.778,s*.59+.063*Math.sin(a)],'y',.005,.028);}
  },{...o,shift:[0,.55,s*.65]});
  add('e92:inner-wing-'+s,(s<0?'Left':'Right')+' engine-bay inner apron',g=>{
   patch(g,M.paint,(u,v)=>{const x=.72+u*1.04,z=s*(.62+.08*v+.025*Math.sin(u*Math.PI)),top=hoodHeight(x,z)-.014;return[x,.39+v*(top-.39),z];},40,16);
   for(let i=0;i<9;i++)hardware(g,[.75+i*.124,hoodHeight(.75+i*.124,s*.71)-.018,s*.71],'y',.004,.016);
  },{...o,shift:[0,.35,s*.6]});
  add('e92:rear-wheelhouse-'+s,(s<0?'Left':'Right')+' rear inner wheelhouse',g=>{
   patch(g,M.paint,(u,v)=>{const a=u*Math.PI;return[-1.38+.39*Math.cos(a),.323+.40*Math.sin(a),s*(.54+v*.27)];},48,12);
  },{...o,shift:[0,.4,s*.5]});
 }
 add('e92:transmission-tunnel','Transmission and propshaft tunnel',g=>{
  loft(g,[[[-1.08,.32,0],.11,.07],[[-.3,.33,0],.15,.10],[[.35,.40,0],.20,.15],[[.73,.46,0],.21,.18]],M.dark,{sides:24,wall:.006,roundness:.55});
 },{...o,behindTrim:true,shift:[0,-.4,0]});
 add('e92:bulkhead','Engine bulkhead and dashboard carrier wall',g=>{
  for(const s of [-1,1])patch(g,M.paint,(u,v)=>[.66+.07*u,.31+u*.55,s*(.18+v*.53)],18,18);
  box(g,[.035,.23,1.40],[.69,.77,0],M.paint,.01);
 },{...o,behindTrim:true,shift:[.3,.5,0]});
 add('e92:rear-bulkhead','Rear seat bulkhead and parcel shelf structure',g=>{box(g,[.035,.42,1.31],[-1.09,.55,0],M.paint,.015);box(g,[.52,.016,1.34],[-1.33,.79,0],M.paint,.012);},{...o,behindTrim:true,shift:[-.2,.6,0]});
 add('e92:radiator-carrier','Front radiator carrier and crossmember',g=>{for(const y of [.39,.83])box(g,[.055,.045,1.10],[1.81,y-.17,0],M.dark,.012);for(const z of [-.51,.51])box(g,[.06,.44,.04],[1.81,.45,z],M.dark,.008);},{...o,shift:[.65,.1,0]});
 const cooling=assembly('e92:cooling','Radiator, electric pump and charge-air cooler','vehicle',['system:cooling']);
 const c={mount:'front-cooling',parent:cooling,systems:['system:cooling'],sources:['bmw-n54']};
 for(const [id,name,x,y,h,w]of [['radiator','Engine radiator',1.91,.62,.40,1.05],['condenser','Air-conditioning condenser',1.96,.62,.39,1.01],['intercooler','Front-mounted charge-air intercooler',1.94,.31,.20,.88]])add('e92:'+id,name,g=>{
  box(g,[.045,h,w],[x,y,0],M.iron,.006);for(let i=0;i<Math.floor(h/.012);i++)box(g,[.050,.002,w-.04],[x,y-h*.46+i*.012,0],id==='intercooler'?M.alloy:M.dark,.0005);
  for(const z of [-w*.5,w*.5])box(g,[.070,h,.045],[x,y,z],id==='intercooler'?M.alloy:M.trim,.012);
  if(id==='intercooler')for(const s of [-1,1])tube(g,[[x,y,s*.44],[1.88,.30,s*.52]],.037,M.polished,14);
 },{...c,systems:id==='intercooler'?['system:cooling','system:turbo']:c.systems,shift:[id==='condenser'?1.1:.85,0,0],description:id==='intercooler'?'Representative intercooler and connections for the single-turbo conversion. Manufacturer and core dimensions are not documented.':undefined});
 add('e92:cooling-fan','Electric cooling fan, shroud and motor',g=>{
  ring(g,.230,.217,.05,[1.84,.62,0],M.trim,'x',56);cylinder(g,.058,.073,[1.84,.62,0],M.trim,'x',32);
  for(let i=0;i<9;i++){const a=i*Math.PI*2/9;patch(g,M.trim,(u,v)=>{const r=.055+u*.16,aa=a+u*.45+(v-.5)*(.41-.12*u);return[1.83+.035*(v-.5),.62+r*Math.cos(aa),r*Math.sin(aa)];},16,5);}
  for(const y of [.41,.83])box(g,[.035,.022,.97],[1.84,y,0],M.trim,.004);
 },{...c,shift:[.45,.7,0]});
 add('n54:electric-water-pump','N54 electric coolant pump and electrical connector',g=>{
  cylinder(g,.057,.12,[1.40,.34,-.23],M.alloy,'x',36);cylinder(g,.038,.065,[1.49,.34,-.23],M.trim,'x',28);tube(g,[[1.40,.34,-.23],[1.40,.40,-.24],[1.40,.42,-.30]],.023,M.alloy,16);box(g,[.04,.03,.03],[1.50,.30,-.23],M.trim,.004);
 },{...c,shift:[.3,-.2,-.75],description:'N54 electric coolant pump, rather than a belt-driven pump. Installed outer contours are representative.'});
 add('n54:thermostat','Thermostat housing and hose junctions',g=>{cylinder(g,.040,.083,[1.45,.39,-.37],M.trim,'z',28);for(const p of [[1.45,.39,-.43],[1.45,.39,-.32]])ring(g,.030,.023,.015,p,M.trim,'z',24);},{...c,shift:[.4,.1,-.8]});
 for(const [i,points]of [
  [[1.91,.79,-.40],[1.70,.80,-.45],[1.50,.62,-.30],[1.40,.42,-.30]],
  [[1.91,.44,.40],[1.74,.35,.37],[1.54,.31,-.05],[1.45,.39,-.32]],
  [[1.45,.39,-.43],[1.25,.48,-.42],[.98,.53,-.27]],
  [[.76,.61,-.28],[.68,.62,-.26],[.66,.68,-.21]],
 ].entries())add('e92:coolant-hose-'+i,'Coolant hose and quick couplings '+(i+1),g=>{tube(g,points,i===3?.014:.022,M.rubber,32);},{...c,shift:[.3,.4,i%2?.7:-.7]});
 add('e92:expansion-tank','Coolant expansion tank, cap and level sensor',g=>{loft(g,[[[1.00,.64,-.61],.07,.075],[[1.00,.78,-.61],.074,.075]],M.trim,{sides:24,up:[1,0,0],roundness:.45});cylinder(g,.027,.020,[1.00,.87,-.61],M.dark,'y',28);tube(g,[[1.04,.69,-.62],[1.28,.64,-.60],[1.45,.39,-.43]],.011,M.rubber,26);},{...c,shift:[0,.65,-.5]});
 const accessories=assembly('n54:accessories','Accessory drive, starter and oil cooler','n54:engine',['system:engine','system:electrical','system:lubrication']);
 const a={mount:'engine-bay',parent:accessories,systems:['system:engine','system:electrical'],sources:['bmw-n54']};
 for(const [id,name,p,r,length]of [['alternator','Alternator',[1.49,.54,-.25],.067,.12],['starter','Starter motor and solenoid',[.77,.45,-.16],.043,.17],['ac-compressor','Air-conditioning compressor',[1.40,.30,.18],.056,.12]])add('n54:'+id,name,g=>{
  cylinder(g,r,length,p,M.alloy,'x',36);for(let i=0;i<10;i++){const ang=i*Math.PI/5;pin(g,[p[0]-length*.46,p[1]+r*Math.cos(ang),p[2]+r*Math.sin(ang)],[p[0]+length*.46,p[1]+r*Math.cos(ang),p[2]+r*Math.sin(ang)],.003,M.alloy,8);}
  cylinder(g,r*.7,.019,[p[0]+length*.6,p[1],p[2]],M.dark,'x',28);
  if(id==='starter')cylinder(g,.022,.08,[p[0],p[1]+.053,p[2]],M.iron,'x',24);
 },{...a,shift:[.35,.25,id==='ac-compressor'?.7:-.7]});
 add('n54:serpentine-belt','Accessory belt, idler and tensioner',g=>{tube(g,[[1.555,.39,0],[1.555,.54,-.30],[1.555,.60,-.25],[1.555,.47,-.12],[1.555,.33,.21],[1.555,.26,.18],[1.555,.33,0],[1.555,.39,0]],.005,M.rubber,60);for(const p of [[1.555,.47,-.12],[1.555,.39,0]])cylinder(g,.032,.024,p,M.dark,'x',28);},{...a,shift:[.9,.2,0]});
 add('e92:oil-cooler','Representative auxiliary oil cooler and braided lines',g=>{box(g,[.05,.23,.20],[1.82,.48,.62],M.dark,.008);for(let i=0;i<16;i++)box(g,[.055,.002,.19],[1.82,.376+i*.014,.62],M.alloy,.0006);for(const z of [.57,.66])tube(g,[[1.82,.60,z],[1.65,.54,z],[1.44,.62,-.03]],.008,M.steel,36);},{...a,systems:['system:engine','system:lubrication'],shift:[.65,.25,.65]});
 for(const s of [-1,1])add('e92:bay-brace-'+s,'Black cowl-to-strut brace · '+(s<0?'left':'right'),g=>{pin(g,[.68,.96,s*.27],[1.29,.94,s*.59],.016,M.dark,24);for(const p of [[.68,.96,s*.27],[1.29,.94,s*.59]]){box(g,[.07,.007,.055],p,M.dark,.008);hardware(g,p,'y',.006,.025);}},{...o,mount:'bay-structure',systems:['system:structure','system:engine'],basis:'photo-matched',sources:['fim-build'],shift:[0,1.0,s*.35]});
 add('e92:bay-front-brace','Black transverse front engine-bay brace',g=>tube(g,[-.64,-.35,.35,.64].map(z=>[1.70,hoodHeight(1.70,z)+.11-.033,z]),.016,M.dark,40),{...o,mount:'bay-structure',systems:['system:structure','system:engine'],basis:'photo-matched',sources:['fim-build'],shift:[.3,.9,0]});
 add('e92:bay-carbon-trim','Carbon-pattern radiator and bay trim',g=>{for(const s of [-1,1])patch(g,M.carbon,(u,v)=>[1.68+u*.14,hoodHeight(1.68+u*.14,s*(.13+v*.54))+.11-.032,s*(.13+v*.54)],24,18);},{...o,mount:'bay-structure',systems:['system:body','system:engine'],basis:'photo-matched',sources:['fim-build'],shift:[.3,1.2,0]});
 add('e92:cowl','Cowl air collector, filter housings and seals',g=>{box(g,[.19,.045,1.34],[.67,.96,0],M.trim,.018);for(const s of [-1,1]){box(g,[.16,.045,.31],[.65,.993,s*.36],M.trim,.015);for(let i=0;i<18;i++)box(g,[.13,.004,.005],[.65,1.019,s*.36+(i-8.5)*.015],M.dark,.001);}},{...o,mount:'engine-bay',systems:['system:body','system:hvac'],shift:[0,1.1,0]});
 const fuel=assembly('e92:fuel','Fuel tank and low-pressure delivery','vehicle',['system:fuel']);
 add('e92:fuel:tank','Saddle fuel tank and retaining straps',g=>{for(const s of [-1,1]){loft(g,[[[-.90,.23,s*.35],.22,.08],[[-1.16,.23,s*.35],.24,.09]],M.trim,{sides:24,roundness:.55});tube(g,[[-.94,.31,s*.12],[-.94,.34,0],[-.94,.31,-s*.12]],.016,M.trim,24);box(g,[.04,.014,.46],[-1.02,.13,s*.35],M.steel,.003);}},{parent:fuel,systems:['system:fuel'],sources:['bmw-e92-dimensions'],shift:[0,-.75,0]});
 for(const s of [-1,1])add('e92:fuel:sender-'+s,(s<0?'Fuel level sender':'Fuel delivery module'),g=>{cylinder(g,.060,.10,[-1.00,.29,s*.35],M.reservoir,'y',32);ring(g,.069,.054,.009,[-1.00,.346,s*.35],M.dark,'y',32);},{parent:fuel,systems:['system:fuel'],sources:['bmw-n54'],internal:true,shift:[0,.7,s*.4]});
 add('e92:fuel:lines','Fuel supply, brake hard lines and retaining clips',g=>{
  for(let i=0;i<3;i++){const z=-.28-i*.022;tube(g,[[-1.02,.23,-.35],[-.70,.24,z],[.50,.26,z],[.76,.49,z]],i?.0024:.004,i?M.steel:M.trim,48);for(const x of [-.65,-.20,.25])box(g,[.025,.012,.06],[x,.247,z],M.trim,.003);}
 },{parent:fuel,systems:['system:fuel','system:brakes'],sources:['bmw-n54'],shift:[0,-.6,-.5]});
 const exhaust=assembly('e92:exhaust','Single-turbo exhaust with quad outlets','vehicle',['system:exhaust'],'Quad black outlets are visible in the shop photo. Concealed silencers and exhaust paths are representative; no brand or pipe specification is claimed.');
 add('e92:exhaust:centre','Underfloor exhaust pipe and flex section',g=>{tube(g,[[.18,.22,.11],[-.15,.20,.11],[-.75,.20,.10],[-1.24,.19,.12],[-1.52,.22,.28]],.040,M.steel,50);for(let i=0;i<15;i++)ring(g,.044,.039,.005,[-.10-i*.009,.20,.11],M.steel,'x',24);},{parent:exhaust,systems:['system:exhaust'],sources:['fim-build'],shift:[0,-.8,0]});
 for(const s of [-1,1]){
  add('e92:exhaust:silencer-'+s,(s<0?'Left':'Right')+' rear silencer and twin outlets',g=>{const p=lathe(g,[[0,-.21],[.10,-.21],[.13,-.17],[.13,.17],[.10,.21],[0,.21]],M.iron,'x',40);p.scale.y=.62;p.position.set(-1.87,.26,s*.47);tube(g,[[-1.52,.22,.28],[-1.64,.24,s*.43],[-1.72,.26,s*.47]],.033,M.steel,28);for(const dz of [-.054,.054]){tube(g,[[-2.03,.26,s*.47],[-2.22,.265,s*.47+dz],[-2.33,.27,s*.47+dz]],.036,M.steel,24);ring(g,.043,.036,.16,[-2.38,.27,s*.47+dz],M.dark,'x',32);ring(g,.044,.039,.008,[-2.465,.27,s*.47+dz],M.dark,'x',32);}},{parent:exhaust,systems:['system:exhaust'],sources:['fim-build'],basis:'photo-matched',shift:[-.3,-.7,s*.4]});
  add('e92:exhaust:mounts-'+s,'Rear silencer rubber mounts and hangers',g=>{for(const x of [-1.80,-2.00]){ring(g,.024,.010,.018,[x,.37,s*.55],M.rubber,'z',24);pin(g,[x,.32,s*.49],[x,.37,s*.55],.006,M.steel,16);}},{parent:exhaust,systems:['system:exhaust'],sources:['bmw-e92-dimensions'],shift:[-.3,-.5,s*.5]});
 }
 const electrical=assembly('e92:electrical','Battery, distribution and representative harnesses','vehicle',['system:electrical'],'Installed harness trunks and branches are representative. Connector pinouts and complete circuit topology are not supplied for this demonstration.');
 add('e92:battery','Trunk-mounted battery, terminal clamps and retaining bar',g=>{box(g,[.30,.19,.17],[-1.76,.48,.57],M.trim,.013);for(const x of [-1.85,-1.65]){cylinder(g,.008,.015,[x,.585,.57],M.steel,'y',16);box(g,[.04,.012,.04],[x,.60,.57],x< -1.7?M.red:M.dark,.004);}box(g,[.33,.014,.025],[-1.76,.58,.57],M.steel,.003);},{parent:electrical,systems:['system:electrical'],sources:['bmw-e92-dimensions'],behindTrim:true,shift:[-.3,.7,.55]});
 add('e92:positive-terminal','Red engine-bay jump terminal and power distribution',g=>{box(g,[.06,.06,.05],[.79,.91,.51],M.red,.009);tube(g,[[.79,.89,.51],[.70,.73,.53],[.52,.31,.55],[-1.7,.31,.55],[-1.76,.58,.57]],.008,M.wire,64);},{parent:electrical,mount:'engine-bay',systems:['system:electrical','system:engine'],sources:['fim-build'],basis:'photo-matched',shift:[0,.8,.6]});
 for(const s of [-1,1])add('e92:body-loom-'+s,(s<0?'Left':'Right')+' body harness and lighting branches',g=>{tube(g,[[1.98,.67,s*.62],[1.72,.75,s*.66],[.70,.70,s*.67],[.55,.30,s*.68],[-.92,.30,s*.68],[-1.75,.52,s*.65],[-2.1,.68,s*.62]],.011,M.wire,70);for(const x of [-.8,-.2,.4]){tube(g,[[x,.30,s*.68],[x,.32,s*.40]],.005,M.wire,15);box(g,[.028,.015,.018],[x,.32,s*.40],M.trim,.003);}},{parent:electrical,systems:['system:electrical'],sources:['bmw-e92-dimensions'],behindTrim:true,shift:[0,.3,s*.9]});
 add('e92:brake-master','Brake booster, master cylinder, reservoir and hydraulic unit',g=>{cylinder(g,.095,.07,[.77,.71,-.48],M.dark,'x',40);cylinder(g,.021,.14,[.88,.71,-.48],M.alloy,'x',24);box(g,[.12,.057,.06],[.90,.76,-.48],M.reservoir,.012);box(g,[.10,.09,.08],[.91,.62,-.61],M.alloy,.009);for(let i=0;i<6;i++)tube(g,[[.92,.66,-.64+i*.012],[1.0,.67,-.64+i*.012],[1.03,.49,-.60+i*.012]],.0024,M.steel,20);},{parent:electrical,systems:['system:brakes','system:electrical'],sources:['bmw-e92-dimensions'],shift:[.2,.7,-.6]});
}

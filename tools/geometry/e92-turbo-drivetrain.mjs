import {T,M,box,cylinder,ring,tube,lathe,pin,loft,patch,hardware,flange,gear,volute,wheelImpeller,enginePoint,cylinderStations} from './e92-build-common.mjs';
import {instrumentText} from './instrument-lettering.mjs';

export function e92Turbo({add,assembly}){
 const kit=assembly('doc:single-turbo','DOC Race single-turbo conversion','n54:engine',['system:engine','system:turbo'],'Shop-documented DOC Race top-mount conversion with a Precision 6466 and two external wastegates. Product revisions, turbine A/R and bearing specification remain unconfirmed.');
 const turbo=assembly('precision:6466','Precision 6466 turbocharger',kit,['system:turbo','system:engine'],'Polished compressor at the front and turbine under a woven blanket. Internal wheels and centre housing are representative of the 6466 family; generation and cartridge are unknown.');
 const options={parent:kit,systems:['system:turbo','system:engine'],sources:['fim-build','doc-hot-parts','doc-history'],basis:'photo-matched',mount:'engine-bay'};
 const compressor=[1.40,.795,.485],turbine=[1.275,.795,.485];
 add('doc:manifold','DOC Race divided exhaust manifold',g=>{
  flange(g,[1.265,.70,.48],'y',.057,.038,4,M.hot);
  for(const [i,x]of cylinderStations.entries()){
   const port=enginePoint([x,.298,.147]),merge=[1.26+(i<3?.025:-.025),.66,.48];
   tube(g,[port,[port[0],port[1]-.05,.37],[port[0],.58,.48],merge],.023,M.hot,28);
   ring(g,.028,.021,.009,port,M.steel,'z',20);
  }
  box(g,[.006,.04,.065],[1.265,.684,.48],M.hot,.001);
 },{...options,shift:[0,.5,.65],description:'Six runners merge into the divided top-mount flange. Concealed runner paths are reconstructed from DOC Race’s N54 product family rather than measured on the customer vehicle.'});
 add('precision:compressor-cover','Polished Precision 6466 compressor cover',g=>{
  const cover=lathe(g,[[.043,.070],[.052,.070],[.057,.058],[.082,.042],[.104,.011],[.105,-.022],[.086,-.038],[.034,-.038],[.034,-.027],[.075,-.020],[.090,0],[.077,.027],[.047,.045],[.043,.070]],M.polished,'x',64);cover.position.fromArray(compressor);
  tube(g,[[1.40,.84,.54],[1.40,.88,.55],[1.43,.895,.51]],.027,M.polished,22);
 },{...options,parent:turbo,shift:[.8,.35,.5],description:'Photographed polished compressor housing and forward-facing inlet. Cover contours are photo-matched; no cover option or compressor-map specification is assigned.'});
 add('precision:compressor-wheel','Precision-family compressor wheel',g=>wheelImpeller(g,[1.402,.795,.485],.039),{...options,parent:turbo,internal:true,shift:[1.1,.35,.5],sources:['precision-6466']});
 add('precision:turbine-housing','Divided turbine housing',g=>{volute(g,turbine,.073,M.hot,-1);ring(g,.050,.035,.013,[1.236,.795,.485],M.hot,'x',36);flange(g,[1.275,.708,.485],'y',.054,.036,4,M.hot);},{...options,parent:turbo,internal:true,shift:[-.4,.35,.65],sources:['doc-hot-parts','precision-6466']});
 add('precision:turbine-wheel','Turbine wheel',g=>wheelImpeller(g,[1.275,.795,.485],.035,-1),{...options,parent:turbo,internal:true,shift:[-.1,.35,.8],sources:['precision-6466']});
 add('precision:shaft','Turbocharger shaft',g=>cylinder(g,.004,.139,[1.335,.795,.485],M.machined,'x',16),{...options,parent:turbo,internal:true,shift:[.5,.35,.85],sources:['precision-6466']});
 add('precision:bearing-housing','Centre bearing housing and thrust collar',g=>{cylinder(g,.031,.071,[1.335,.795,.485],M.iron,'x',32);for(const x of [1.305,1.364])ring(g,.037,.030,.006,[x,.795,.485],M.steel,'x',28);hardware(g,[1.335,.829,.485],'y',.005,.018);},{...options,parent:turbo,internal:true,shift:[.25,.35,.8],sources:['precision-6466']});
 add('precision:heat-blanket','Woven turbine heat blanket',g=>{
  const geometry=new T.TorusGeometry(.075,.027,18,64);geometry.rotateY(Math.PI/2);geometry.scale(1.30,1,1);const cover=new T.Mesh(geometry,M.blanket);cover.position.fromArray(turbine);g.add(cover);
  for(const x of [1.246,1.305])ring(g,.085,.081,.003,[x,.795,.485],M.blanket,'x',40);
  tube(g,[[1.246,.875,.46],[1.27,.883,.46],[1.312,.875,.46]],.0018,M.steel,16);
  box(g,[.035,.002,.022],[1.28,.893,.485],M.dark,.003);
 },{...options,parent:turbo,shift:[0,.85,.60]});
 add('precision:oil-feed','Turbocharger braided oil supply and fittings',g=>{tube(g,[[1.335,.83,.485],[1.30,.88,.39],[1.42,.80,.20],[1.39,.70,-.06]],.0037,M.steel,32);for(const p of [[1.335,.83,.485],[1.39,.70,-.06]])hardware(g,p,'y',.006,.014);},{...options,shift:[.1,.65,.7]});
 add('precision:oil-drain','Turbocharger gravity oil return to sump',g=>{tube(g,[[1.335,.761,.485],[1.30,.65,.46],[1.23,.43,.28],[1.17,.29,.10]],.009,M.rubber,30);flange(g,[1.335,.758,.485],'y',.018,.009,2);},{...options,shift:[0,-.1,.85],description:'Representative gravity return and braided supply. The exact cartridge is unknown; no unverified turbo water-cooling circuit is added.'});
 for(const [i,x]of [1.11,1.39].entries()){
  const wg=assembly('doc:wastegate-'+(i+1),'External wastegate '+(i+1),kit,['system:turbo'],'Dual 40 mm external wastegate family supported by DOC Race documentation. The customer’s exact gate make and revision are not established.');
  const base=[x,.58,.44];
  add(wg+':body','Wastegate '+(i+1)+' valve body and flanges',g=>{cylinder(g,.027,.065,base,M.hot,'y',32);flange(g,[x,.545,.44],'y',.033,.021,6);tube(g,[[x,.565,.44],[x,.565,.49],[x-.04,.53,.51]],.021,M.hot,16);},{...options,parent:wg,internal:true,shift:[0,.1,.95],sources:['doc-hot-parts']});
  add(wg+':poppet','Wastegate '+(i+1)+' valve and stem',g=>{cylinder(g,.020,.005,[x,.55,.44],M.steel,'y',28);cylinder(g,.004,.09,[x,.598,.44],M.machined,'y',16);},{...options,parent:wg,internal:true,shift:[0,.4,1.0],sources:['doc-hot-parts']});
  add(wg+':actuator','Wastegate '+(i+1)+' diaphragm actuator',g=>{cylinder(g,.037,.044,[x,.632,.44],M.dark,'y',32);ring(g,.039,.033,.006,[x,.613,.44],M.steel,'y',32);hardware(g,[x,.662,.44],'y',.004,.012);},{...options,parent:wg,internal:true,shift:[0,.75,.95],sources:['doc-hot-parts']});
  add(wg+':dump','Wastegate '+(i+1)+' outlet pipe',g=>tube(g,[[x-.04,.53,.51],[x-.09,.42,.48],[x-.18,.31,.40],[x-.28,.27,.30]],.022,M.steel,32),{...options,parent:wg,shift:[-.1,-.4,.7],sources:['doc-hot-parts'],description:'Representative DOC Race outlet routing beneath the top mount. Concealed pipe termination cannot be established from the customer photographs.'});
  add(wg+':pressure-line','Wastegate '+(i+1)+' pressure hose',g=>tube(g,[[x,.662,.44],[x,.69,.39],[1.44,.66,.32]],.003,M.rubber,24),{...options,parent:wg,shift:[.1,.85,.45]});
 }
 add('doc:downpipe','Single-turbo downpipe and V-band clamps',g=>{
  tube(g,[[1.226,.795,.485],[1.13,.76,.50],[.98,.60,.49],[.80,.39,.35],[.46,.25,.20],[.18,.22,.11]],.040,M.steel,48);
  flange(g,[1.226,.795,.485],'x',.052,.039,6);ring(g,.044,.039,.010,[.19,.22,.11],M.steel,'x',32);
 },{...options,systems:['system:engine','system:turbo','system:exhaust'],shift:[-.1,-.55,.75]});
 add('doc:carbon-inlet','Carbon-pattern compressor inlet',g=>{tube(g,[[1.49,.795,.485],[1.57,.79,.49],[1.66,.73,.51]],.050,M.carbon,28);for(const x of [1.49,1.55])ring(g,.053,.049,.010,[x,.795,.485],M.steel,'x',36);},{...options,shift:[.9,.8,.5]});
 const intake=assembly('doc:intake','DOC Race intake manifold and charge-air plumbing','n54:engine',['system:engine','system:turbo','system:fuel'],'Black DOC Race manifold visible in the customer photographs. Exact revision, port-injection options and throttle hardware are unknown.');
 add('doc:intake-plenum','DOC Race black intake plenum',g=>{
  loft(g,[[[.78,.760,-.36],.105,.065],[[1.15,.765,-.36],.119,.073],[[1.37,.73,-.36],.092,.055]],M.dark,{sides:32,roundness:.65,wall:.004});
  const label=new T.Group();instrumentText(label,'DOCRACE',[0,0,0],.021,M.steel);label.rotation.z=Math.PI/2;label.position.set(1.07,.839,-.36);g.add(label);
 },{...options,parent:intake,shift:[0,.75,-.6]});
 for(const [i,x]of cylinderStations.entries())add('doc:intake-runner-'+i,'Intake runner '+(i+1),g=>{
  const p=enginePoint([x,.298,-.15]);tube(g,[p,[p[0],.76,-.21],[p[0],.785,-.30]],.030,M.dark,24);ring(g,.034,.027,.012,p,M.alloy,'z',24);
 },{...options,parent:intake,shift:[0,.4,-.75]});
 add('doc:throttle','Throttle body and polished manifold coupler',g=>{ring(g,.050,.041,.065,[1.41,.735,-.36],M.polished,'x',40);for(const y of [.706,.766])for(const z of [-.39,-.33])hardware(g,[1.449,y,z],'x',.0035,.022);box(g,[.052,.050,.034],[1.41,.736,-.421],M.trim,.008);},{...options,parent:intake,shift:[.65,.5,-.65]});
 for(const [id,points]of [
  ['compressor-outlet',[[1.43,.895,.51],[1.55,.86,.54],[1.67,.53,.57],[1.88,.30,.52]]],
  ['throttle-charge',[[1.44,.735,-.36],[1.57,.69,-.43],[1.70,.46,-.51],[1.88,.30,-.52]]],
 ])add('doc:'+id,id==='throttle-charge'?'Intercooler outlet and polished throttle charge pipe':'Compressor discharge to intercooler',g=>{
  tube(g,points,.038,id==='throttle-charge'?M.polished:M.dark,40);for(const p of [points[0],points.at(-1)])ring(g,.042,.037,.013,p,M.steel,'x',32);
 },{...options,parent:intake,shift:[.3,.4,id==='throttle-charge'?-.9:.9]});
 add('doc:heat-shield','Formed engine-bay heat shield',g=>{patch(g,M.steel,(u,v)=>[.80+u*.56,.57+v*.18,.34+.025*Math.sin(u*Math.PI)],32,10);},{...options,shift:[0,.3,.85]});
 return {turbo,kit,intake};
}

export function e92Drivetrain({add,assembly}){
 const transmission=assembly('e92:transmission','Representative N54 six-speed manual','vehicle',['system:transmission'],'A manual layout is visible in the customer photograph and consistent with the documented clutch. Gearbox model, gear ratios and differential specification are unconfirmed.');
 const clutch=assembly('xclutch:twin-disc','XClutch twin-disc assembly',transmission,['system:transmission','system:clutch'],'Shop-documented twin-disc XClutch. Friction material, flywheel bolt pattern, product code and torque rating are unknown. Parts show the manufacturer’s twin-plate architecture.');
 const o={parent:clutch,systems:['system:transmission','system:clutch'],sources:['fim-build','xclutch-n54'],internal:true};
 const cy=.325;
 add('xclutch:flywheel','Representative twin-disc flywheel and starter ring',g=>{cylinder(g,.149,.023,[.725,cy,0],M.steel,'x',48);gear(g,.156,.012,[.730,cy,0],'x',96);ring(g,.125,.040,.006,[.710,cy,0],M.machined,'x',40);},{...o,shift:[.15,.2,.6]});
 for(let i=0;i<2;i++)add('xclutch:disc-'+(i+1),'Clutch friction disc '+(i+1),g=>{
  const x=.695-i*.026;ring(g,.114,.070,.007,[x,cy,0],M.iron,'x',48);ring(g,.072,.016,.003,[x,cy,0],M.steel,'x',32);ring(g,.026,.014,.026,[x,cy,0],M.machined,'x',24);
  for(let j=0;j<16;j++){const a=j*Math.PI/8;pin(g,[x+.004,cy+.077*Math.cos(a),.077*Math.sin(a)],[x+.004,cy+.109*Math.cos(a+.025),.109*Math.sin(a+.025)],.0012,M.dark,5);}
 },{...o,shift:[-.45-i*.3,.2,.8],description:'Representative twin-plate friction ring. No organic or ceramic lining specification is assigned to this customer build.'});
 add('xclutch:intermediate','Twin-disc intermediate plate',g=>{ring(g,.120,.065,.009,[.682,cy,0],M.machined,'x',48);for(let i=0;i<3;i++){const a=i*Math.PI*2/3;box(g,[.018,.018,.018],[.682,cy+.122*Math.cos(a),.122*Math.sin(a)],M.steel,.003);}},{...o,shift:[-.58,.2,.8]});
 add('xclutch:pressure-plate','Twin-disc pressure plate',g=>ring(g,.122,.054,.014,[.653,cy,0],M.machined,'x',48),{...o,shift:[-1.0,.2,.8]});
 add('xclutch:cover','XClutch cover and diaphragm fingers',g=>{
  ring(g,.139,.081,.028,[.629,cy,0],M.dark,'x',48);
  for(let i=0;i<20;i++){const a=i*Math.PI/10;pin(g,[.625,cy+.083*Math.cos(a),.083*Math.sin(a)],[.604,cy+.033*Math.cos(a+.015),.033*Math.sin(a+.015)],.003,M.steel,6);}
  for(let i=0;i<6;i++){const a=i*Math.PI/3;hardware(g,[.625,cy+.13*Math.cos(a),.13*Math.sin(a)],'x',.004,.045);}
 },{...o,shift:[-1.28,.2,.8]});
 add('xclutch:release','Release bearing, fork and slave-cylinder pushrod',g=>{ring(g,.037,.020,.024,[.578,cy,0],M.steel,'x',32);pin(g,[.578,cy,0],[.57,cy-.08,-.11],.009,M.steel,18);cylinder(g,.014,.090,[.59,cy-.08,-.125],M.dark,'x',20);},{...o,shift:[-1.55,.2,.7]});
 const parts={parent:transmission,systems:['system:transmission'],sources:['bmw-n54'],internal:false};
 add('e92:gearbox:bell','Manual gearbox bellhousing and cast ribs',g=>{
  const p=lathe(g,[[.048,-.23],[.080,-.23],[.125,-.15],[.171,-.025],[.173,0],[.158,0],[.155,-.03],[.112,-.15],[.065,-.21],[.048,-.21]],M.alloy,'x',48);p.position.set(.75,cy,0);
  for(let i=0;i<12;i++){const a=i*Math.PI/6;pin(g,[.73,cy+.166*Math.cos(a),.166*Math.sin(a)],[.54,cy+.09*Math.cos(a),.09*Math.sin(a)],.006,M.alloy,12);hardware(g,[.758,cy+.167*Math.cos(a),.167*Math.sin(a)],'x',.005,.04);}
 },{...parts,shift:[.2,.6,-.65]});
 for(let k=0;k<2;k++)add('e92:gearbox:case-'+k,k?'Gearbox rear case and output seal':'Gearbox main case',g=>{
  const center=k?.07:.36,length=k?.34:.29,r=k?.087:.104;
  const p=lathe(g,[[.025,-length/2],[r*.7,-length/2],[r,-length*.34],[r,length*.34],[r*.8,length/2],[.025,length/2]],M.alloy,'x',44);p.position.set(center,cy,0);
  for(let i=0;i<7;i++)ring(g,r+.003,r-.006,.006,[center-length*.40+i*length*.13,cy,0],M.alloy,'x',32);
  for(const z of [-r*.8,r*.8])box(g,[length*.9,.011,.012],[center,cy+.035,z],M.alloy,.003);
 },{...parts,shift:[k?-.3:0,.6,-.65]});
 add('e92:gearbox:input','Gearbox input and main shafts',g=>{cylinder(g,.016,.80,[.36,cy,0],M.machined,'x',24);for(const x of [-.04,.20,.45,.57])ring(g,.028,.016,.019,[x,cy,0],M.steel,'x',24);},{...parts,internal:true,shift:[0,.15,.65]});
 add('e92:gearbox:countershaft','Gearbox countershaft and support bearings',g=>{cylinder(g,.013,.58,[.24,cy-.070,0],M.machined,'x',20);for(const x of [-.04,.51])ring(g,.023,.013,.02,[x,cy-.07,0],M.steel,'x',24);},{...parts,internal:true,shift:[0,-.1,.65]});
 for(let i=0;i<6;i++){
  const x=.46-i*.082;
  add('e92:gearbox:gear-'+i,'Forward gear pair '+(i+1),g=>{gear(g,.031+i*.003,.027,[x,cy,0],'x',23+i*2);gear(g,.044-i*.003,.026,[x,cy-.073,0],'x',35-i*2);},{...parts,internal:true,shift:[0,.10+i*.12,.85],description:'Representative six-speed constant-mesh gear arrangement. Tooth counts and ratios are illustrative, not a gearbox identification.'});
  if(i%2===0)add('e92:gearbox:synchro-'+i,'Synchronizer hub and selector fork '+(i/2+1),g=>{ring(g,.037,.022,.013,[x-.025,cy,0],M.steel,'x',28);ring(g,.041,.036,.006,[x-.025,cy,0],M.alloy,'x',28);pin(g,[x-.025,cy+.04,0],[x-.025,cy+.10,0],.005,M.alloy,12);},{...parts,internal:true,shift:[0,.9,.75]});
 }
 add('e92:gearbox:selector','Shift rails, selector carrier and rod',g=>{for(const z of [-.04,0,.04])pin(g,[-.02,cy+.10,z],[.49,cy+.10,z],.005,M.steel,16);pin(g,[.08,cy+.10,0],[-.10,.52,0],.007,M.steel,16);},{...parts,internal:true,shift:[0,.7,.5]});
 add('e92:gearbox:mount','Transmission support crossmember, mounts and bolts',g=>{loft(g,[[[-.04,.27,-.27],.035,.016],[[-.06,.25,0],.05,.018],[[-.04,.27,.27],.035,.016]],M.alloy,{sides:16});for(const z of [-.10,.10]){cylinder(g,.025,.040,[-.04,.29,z],M.rubber,'y',24);hardware(g,[-.04,.325,z],'y',.006,.04);}},{...parts,shift:[0,-.6,0]});
 const drive=assembly('e92:driveline','Propshaft, differential and half shafts','vehicle',['system:driveline']);
 const d={parent:drive,systems:['system:driveline'],sources:['bmw-e92-dimensions']};
 add('e92:propshaft:front','Front propshaft and flexible coupling',g=>{pin(g,[-.10,.325,0],[-.77,.31,0],.030,M.dark,32);ring(g,.065,.031,.025,[-.12,.325,0],M.rubber,'x',36);},{...d,shift:[0,-.65,-.12]});
 add('e92:propshaft:rear','Rear propshaft with sliding joint',g=>{pin(g,[-.77,.31,0],[-1.27,.31,0],.030,M.dark,32);ring(g,.037,.031,.075,[-.79,.31,0],M.rubber,'x',24);},{...d,shift:[0,-.65,.12]});
 add('e92:propshaft:support','Centre support bearing and chassis bracket',g=>{ring(g,.052,.031,.025,[-.77,.31,0],M.rubber,'x',32);tube(g,[[-.77,.35,-.11],[-.77,.37,-.04],[-.77,.37,.04],[-.77,.35,.11]],.012,M.dark,24);for(const z of [-.11,.11])hardware(g,[-.77,.36,z],'y',.006,.03);},{...d,shift:[0,-.45,.45]});
 const diff=assembly('e92:differential','Representative final drive',drive,['system:driveline'],'Housing, crown wheel, pinion and differential cage. Ratio and any limited-slip upgrade on the customer vehicle are not documented.');
 add('e92:differential:housing','Final-drive housing and rear cover',g=>{loft(g,[[[-1.25,.31,0],.065,.065],[[-1.39,.31,0],.16,.113],[[-1.58,.31,0],.145,.11]],M.alloy,{sides:28,roundness:.7,wall:.007});for(let i=0;i<8;i++)box(g,[.065,.08,.006],[-1.59,.29,-.12+i*.034],M.alloy,.002);},{...d,parent:diff,shift:[0,-.45,-.6]});
 add('e92:differential:gears','Final-drive pinion, crown wheel and differential gears',g=>{gear(g,.108,.025,[-1.40,.31,0],'z',42);gear(g,.039,.04,[-1.28,.31,0],'x',14);cylinder(g,.060,.13,[-1.40,.31,0],M.iron,'z',28);for(const z of [-.055,.055])gear(g,.034,.016,[-1.40,.31,z],'z',18);},{...d,parent:diff,internal:true,shift:[0,.45,.6]});
 for(const s of [-1,1])add('e92:axle:'+s,(s<0?'Left':'Right')+' half shaft, CV joints and boots',g=>{pin(g,[-1.38,.31,s*.16],[-1.38,.323,s*.71],.018,M.steel,24);for(const z of [.19,.66]){cylinder(g,.045,.06,[-1.38,.318,s*z],M.dark,'z',28);for(let i=0;i<5;i++)ring(g,.034+i*.001,.026,.008,[-1.38,.318,s*(z+(z<.4?.04:-.04)+i*.01)],M.rubber,'z',24);}},{...d,shift:[0,-.3,s*.7]});
 return {transmission,clutch};
}

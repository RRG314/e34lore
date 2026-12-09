import {CatmullRomCurve3,ExtrudeGeometry,Mesh,Path,Shape,TubeGeometry,Vector3} from 'three';
import {box,cylinder,ring,tube,lathe,visualMaterials as M} from './525i-visual-details.mjs';
import {along,pin} from './525i-fabrication.mjs';

export const touringHydraulicSources={
 manual:'/manual/330?pdf=311#job-lad-regulator-and-accumulators',
 training:'https://www.carmanualsonline.info/amp/bmw-530i-touring-1992-e34-level-control-system-manual/',
 catalog:'https://bmwfans.info/parts-catalog/E34-Touring/Europe/530i-M60/browse/rear_axle/rear_spring_strut_levelling_device/',
};
export const touringStrutMounts=side=>({lower:[-1.43,.33875,side*.595],upper:[-1.522,.901,side*.680]});
export const touringLevelLinkPoint=[-1.05,.255,-.320];
const axes=['system:suspension','system:rear-suspension','system:touring-level-control'];
const valve=[-1.30,.337,-.283],pumpPort=[1.438,.530,.286],reservoir=[1.145,.747,.504];
const lerp=(a,b,t)=>new Vector3(...a).lerp(new Vector3(...b),t).toArray();

/** Hydraulic layout and trim fit are photo matched. The published service
 * dimensions do not establish the body hardpoint coordinates used here. */
export function touringLevelControl(add) {
 const part=(id,name,draw,options={})=>add('touringsls:'+id,name,draw,{
  parent:'system:touring-level-control',systems:axes,...options,
 });
 const interfaces=[];
 const barEnd=[[-1.25,.278,.610],[-1.195,.266,.535],[-1.05,.255,.455],[-1.05,.255,.425]];
 add('e34sys:rear-antiroll-bar','Touring rear stabilizer · 15 mm',g=>{
  tube(g,[[-1.05,.255,-.425],[-1.05,.255,.425]],.0075,M.steel,24);
  for(const side of [-1,1])tube(g,barEnd.map(([x,y,z])=>[x,y,z*side]),.0075,M.steel,24);
  for(const side of [-1,1])ring(g,.016,.006,.018,[-1.25,.278,side*.610],M.steel,'x',28);
 },{parent:'system:rear-suspension',systems:axes,catalog:'Stabilizer, Rear',numbers:['33551140069']});
 for(const side of [-1,1]){
  const at=[-1.05,.255,side*.365];
  part('stabilizer-bush-'+side,'Rear stabilizer 15 mm rubber mounting',g=>ring(g,.016,.0075,.030,at,M.rubber,'z',32),
   {parent:'e34sys:rear-antiroll-bar',catalog:'Stabilizer, Rear',numbers:['33551131155']});
  part('stabilizer-support-'+side,'Rear stabilizer body support clamp',g=>{
   along(g,[at[0],at[1],at[2]-.018],[at[0],at[1],at[2]+.018],(f,l)=>{
    lathe(f,[[.018,0],[.018,l],[.016,l],[.016,0],[.018,0]],M.steel,'y',28,0,Math.PI);
   });
   for(const x of [at[0]-.024,at[0]+.024])box(g,[.019,.004,.035],[x,at[1]+.008,at[2]],M.steel,.002);
  },{parent:'e34sys:rear-antiroll-bar',catalog:'Stabilizer, Rear',numbers:['33506779734']});
  part('stabilizer-support-'+side+'-bolt','Rear stabilizer support M8 × 16 bolt',g=>{
   const x=at[0]+.024;
   cylinder(g,.004,.016,[x,at[1]+.010,at[2]],M.steel,'y',16);
   cylinder(g,.0075,.006,[x,at[1]+.020,at[2]],M.machined,'y',6);
  },{parent:'touringsls:stabilizer-support-'+side,catalog:'Stabilizer, Rear',numbers:['07119913612']});
 }
 function hose(id,name,points,r=.004,options={}) {
  part(id,name,g=>tube(g,points,r,M.rubber,36),options);
  for(const [index,point]of [points[0],points.at(-1)].entries()) {
   const next=index===0?points[1]:points.at(-2);
   const end=lerp(point,next,.08);
   part(id+'-union-'+index,name+' union '+(index+1),g=>along(g,point,end,(f,l)=>{
    cylinder(f,r+.003,l*.6,[0,l*.3,0],M.machined,'y',6);
    cylinder(f,r+.001,l,[0,l/2,0],M.machined,'y',20);
   }),{parent:'touringsls:'+id,...options});
   interfaces.push({hose:'touringsls:'+id,union:'touringsls:'+id+'-union-'+index,point});
  }
 }
 part('regulator','LAD hydraulic height regulator valve',g=>{
  box(g,[.089,.042,.056],valve,M.alloy,.006);
  cylinder(g,.029,.068,[valve[0],valve[1],valve[2]],M.alloy,'z',40);
  for(const dx of [-.026,.026])cylinder(g,.008,.012,[valve[0]+dx,valve[1]+.025,valve[2]],M.machined,'y',6);
 });
 part('regulator-bracket','Height regulator subframe bracket',g=>{
  box(g,[.123,.004,.080],[-1.30,.365,-.283],M.steel,.003);
  for(const x of [-1.348,-1.252])box(g,[.017,.032,.005],[x,.351,-.250],M.steel,.002);
 });
 for(const [i,x]of [-1.348,-1.252].entries())part('regulator-mount-'+i,'Regulator bracket M6 fastener',g=>{
  cylinder(g,.003,.024,[x,.368,-.283],M.steel,'y',16);
  cylinder(g,.00577,.005,[x,.382,-.283],M.machined,'y',6);
 },{parent:'touringsls:regulator-bracket'});
 part('bleed-screw','LAD regulator pressure-release screw',g=>{
  cylinder(g,.005,.022,[-1.343,.344,-.317],M.machined,'z',20);
  cylinder(g,.007,.005,[-1.343,.344,-.331],M.machined,'z',6);
 },{parent:'touringsls:regulator'});
 part('regulator-lever','Mechanical height regulator lever',g=>{
  pin(g,[-1.30,.337,-.320],[-1.273,.286,-.320],.007,M.machined);
  cylinder(g,.012,.006,[-1.30,.337,-.320],M.machined,'z',24);
 },{parent:'touringsls:regulator'});
 part('control-link','Adjustable height regulator link to stabilizer',g=>{
  const from=[-1.273,.286,-.320],to=[-1.05,.240,-.320];
  pin(g,from,to,.0035,M.machined);
  ring(g,.007,.0032,.008,to,M.machined,'z',24);
  for(const t of [.20,.75])along(g,lerp(from,to,t-.02),lerp(from,to,t+.02),(f,l)=>cylinder(f,.00577,l,[0,l/2,0],M.machined,'y',6));
 });
 part('stabilizer-clamp','Regulator linkage clamp on rear anti-roll bar',g=>{
  ring(g,.012,.0075,.022,touringLevelLinkPoint,M.steel,'z',28);
  const lug=new Shape();lug.moveTo(-.0105,-.013);lug.lineTo(.0105,-.013);lug.lineTo(.0105,.013);lug.lineTo(-.0105,.013);lug.closePath();
  const hole=new Path();hole.absarc(0,-.003,.0032,0,Math.PI*2,true);lug.holes.push(hole);
  const geometry=new ExtrudeGeometry(lug,{depth:.006,steps:1,bevelEnabled:false,curveSegments:16});
  geometry.translate(-1.05,.243,-.340);g.add(new Mesh(geometry,M.steel));
 });
 part('stabilizer-link-pivot','Height-control link M6 pivot bolt',g=>{
  cylinder(g,.003,.033,[-1.05,.240,-.329],M.machined,'z',20);
  cylinder(g,.00577,.005,[-1.05,.240,-.310],M.machined,'z',6);
 },{parent:'touringsls:control-link'});
 part('stabilizer-link-nut','Height-control link M6 pivot locknut',g=>
  cylinder(g,.00577,.005,[-1.05,.240,-.343],M.machined,'z',6),{parent:'touringsls:control-link'});
 part('link-locknut','Regulator linkage M6 self-locking nut',g=>
  cylinder(g,.00577,.006,[-1.273,.286,-.329],M.machined,'z',6),{parent:'touringsls:control-link'});
 part('camber-switch','Rear suspension camber warning switch and link',g=>{
  box(g,[.036,.028,.024],[-1.19,.343,.28],M.plastic,.005);
  pin(g,[-1.19,.33,.28],[-1.12,.285,.31],.0025,M.steel);
 });

 for(const [side,sign,suffix]of [['left',-1,'1'],['right',1,'-1']]) {
  const {lower,upper}=touringStrutMounts(sign),axis=new Vector3(...upper).sub(new Vector3(...lower)).normalize();
  const at=t=>lerp(lower,upper,t),strut='e34sys:rear-damper-'+suffix;
  add(strut,side+' hydraulic LAD strut housing and lower eye',g=>{
   pin(g,at(.035),at(.57),.025,M.steel,36);
   along(g,lower,upper,f=>{
    for(const y of [.036,.073,.125])ring(f,.029,.025,.006,[0,y,0],M.machined,'y',32);
    cylinder(f,.032,.085,[0,.105,0],M.alloy,'y',36);
   });
   ring(g,.024,.007,.044,lower,M.steel,'z',36);
   ring(g,.018,.007,.047,lower,M.rubber,'z',28);
   pin(g,at(.10),[at(.10)[0],at(.10)[1],sign*.633],.007,M.machined);
  },{parent:'system:touring-level-control',systems:axes,catalog:'Rear Spring Strut'});
  const attached=[];
  const detail=(key,name,draw,extra={})=>{const id='strut-'+side+'-'+key;attached.push('touringsls:'+id);return part(id,side+' '+name,draw,{parent:strut,...extra});};
  detail('rod','LAD strut piston rod',g=>pin(g,at(.48),upper,.008,M.machined,28));
  detail('boot','LAD strut protective tube',g=>along(g,lower,upper,(f,l)=>{
   const profile=[[.024,l*.48],[.027,l*.48]];
   for(let i=0;i<=20;i++)profile.push([.027+(i%2)*.003,l*(.49+.30*i/20)]);
   profile.push([.024,l*.79],[.024,l*.48]);lathe(f,profile,M.rubber,'y',28);
  }));
  detail('bump-stop','LAD strut elastomer bump stop',g=>pin(g,at(.78),at(.88),.022,M.rubber,28));
  for(const [name,t]of [['lower',.39],['upper',.89]]){
   detail(name+'-seat',name+' dished spring seat',g=>along(g,lower,upper,(f,l)=>lathe(f,
    [[.026,l*t-.004],[.041,l*t-.004],[.081,l*t+.011],[.087,l*t+.007],[.087,l*t+.011],[.041,l*t+.001],[.026,l*t+.001],[.026,l*t-.004]],M.steel,'y',44)));
   detail(name+'-pad',name+' rubber spring pad',g=>along(g,lower,upper,(f,l)=>ring(f,.082,.027,.006,[0,l*t+.010,0],M.rubber,'y',40)));
  }
  add('e34sys:rear-coil-spring-'+suffix,side+' Touring auxiliary coil spring',g=>{
   const right=new Vector3(1,0,0).cross(axis).normalize(),forward=axis.clone().cross(right),points=[];
   for(let i=0;i<=168;i++){
    const t=i/168,a=t*7*2*Math.PI,p=new Vector3(...at(.415+.445*t));
    p.addScaledVector(right,.071*Math.cos(a)).addScaledVector(forward,.071*Math.sin(a));points.push(p);
   }
   g.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(points),168,.006,9,false),M.dark));
  },{parent:strut,systems:axes,catalog:'Rear Spring Strut'});
  detail('mount','upper strut mount and body gasket',g=>{
   ring(g,.053,.010,.016,upper,M.steel,'y',40);
   ring(g,.046,.010,.012,[upper[0],upper[1]+.006,upper[2]],M.rubber,'y',36);
  });
  detail('rod-nut','LAD piston-rod M12 × 1.5 locknut and washer',g=>{
   ring(g,.016,.0061,.002,[upper[0],upper[1]+.012,upper[2]],M.machined,'y',24);
   cylinder(g,.0104,.010,[upper[0],upper[1]+.019,upper[2]],M.machined,'y',6);
  });
  for(let i=0;i<3;i++){
   const a=i*Math.PI*2/3,x=upper[0]+.040*Math.cos(a),z=upper[2]+.040*Math.sin(a);
   detail('mount-nut-'+i,'upper mount M8 nut and stud '+(i+1),g=>{
    cylinder(g,.004,.023,[x,upper[1]+.012,z],M.steel,'y',16);
    cylinder(g,.00751,.006,[x,upper[1]+.018,z],M.machined,'y',6);
   });
  }
  detail('lower-bolt','lower strut M14 bolt and washer',g=>{
   cylinder(g,.007,.071,lower,M.steel,'z',20);
   cylinder(g,.0127,.009,[lower[0],lower[1],lower[2]+sign*.040],M.machined,'z',6);
  });
  const accumulator=[-1.445,.430,sign*.397],neck=[-1.445,.360,sign*.397];
  part('accumulator-'+side,side+' nitrogen-charged pressure accumulator',g=>{
   const v=new Vector3(...accumulator);
   const profile=[[0,-.060],[.026,-.060],[.048,-.044],[.061,-.014],[.061,.017],[.047,.047],[.022,.060],[0,.062]];
   const shape=lathe(g,profile,M.dark,'y',48);shape.position.copy(v);
   cylinder(g,.015,.022,neck,M.machined,'y',6);
  });
  part('accumulator-'+side+'-bracket',side+' accumulator support bracket',g=>{
   ring(g,.064,.061,.026,accumulator,M.steel,'y',40);
   box(g,[.065,.005,.085],[-1.445,.360,sign*.397],M.steel,.003);
  });
  for(let i=0;i<3;i++)part('accumulator-'+side+'-mount-'+i,side+' accumulator M6 mounting fastener '+(i+1),g=>{
   const x=-1.445+(i-1)*.024,z=sign*.397+(i===1?.030:-.025);
   cylinder(g,.003,.020,[x,.365,z],M.steel,'y',12);
   cylinder(g,.00577,.005,[x,.377,z],M.machined,'y',6);
  },{parent:'touringsls:accumulator-'+side+'-bracket'});
  for(let i=0;i<3;i++){
   const x=-1.445+(i-1)*.024,z=sign*.397+(i===1?.030:-.025),parent='touringsls:accumulator-'+side+'-bracket';
   part('accumulator-'+side+'-grommet-'+i,side+' accumulator rubber isolation grommet '+(i+1),g=>
    ring(g,.007,.0035,.012,[x,.365,z],M.rubber,'y',24),{parent});
   part('accumulator-'+side+'-sleeve-'+i,side+' accumulator 12 mm spacer sleeve '+(i+1),g=>
    ring(g,.0045,.0031,.012,[x,.365,z],M.machined,'y',20),{parent});
   part('accumulator-'+side+'-washer-'+i,side+' accumulator M6 isolation washer '+(i+1),g=>
    ring(g,.0125,.00325,.0015,[x,.374,z],M.machined,'y',24),{parent});
  }
  const strutPort=[at(.10)[0],at(.10)[1],sign*.633];
  hose('strut-hose-'+side,side+' accumulator to LAD strut pressure hose',
   [neck,[-1.49,.328,sign*.435],[-1.53,.310,sign*.530],strutPort],.005);
  hose('valve-feed-'+side,side+' regulator to accumulator hard line',
   [[-1.30,.337,-.283+sign*.021],[-1.36,.313,sign*.20],[-1.43,.320,sign*.35],neck],.003);
  interfaces.push({strut,upper,lower,attached});
 }

 add('m60b30:power-steering-pump','M60 tandem steering and LAD hydraulic pump',g=>{
  pin(g,[1.40,.565,.267],[1.53,.565,.267],.052,M.alloy,36);
  for(const x of [1.415,1.48])ring(g,.055,.047,.009,[x,.565,.267],M.machined,'x',36);
  cylinder(g,.0525,.014,[1.55,.565,.267],M.dark,'x',44);
  for(let i=0;i<3;i++){const a=i*2*Math.PI/3;cylinder(g,.006,.013,[1.56,.565+.028*Math.cos(a),.267+.028*Math.sin(a)],M.machined,'x',6);}
  pin(g,[1.435,.537,.285],pumpPort,.008,M.machined);
 },{parent:'m60b30:engine',systems:['system:engine-bay','system:steering',...axes],catalog:'Hydro Steering - Tandem Vane Pump'});
 part('reservoir','Shared steering and LAD hydraulic fluid reservoir',g=>{
  const body=lathe(g,[[0,-.066],[.047,-.066],[.052,-.048],[.052,.049],[.045,.063],[0,.063]],M.dark,'y',48);body.position.fromArray(reservoir);
  ring(g,.054,.045,.009,[reservoir[0],reservoir[1]+.067,reservoir[2]],M.steel,'y',40);
 },{systems:['system:engine-bay','system:steering',...axes]});
 part('reservoir-cap','LAD reservoir cover and retaining nut',g=>{
  cylinder(g,.054,.009,[reservoir[0],reservoir[1]+.076,reservoir[2]],M.dark,'y',44);
  cylinder(g,.0098,.008,[reservoir[0],reservoir[1]+.084,reservoir[2]],M.machined,'y',6);
 },{parent:'touringsls:reservoir',systems:['system:engine-bay','system:steering',...axes]});
 hose('pump-suction','Reservoir to tandem pump suction hose',[[reservoir[0],reservoir[1]-.057,reservoir[2]],[1.27,.648,.46],[1.40,.594,.30]],.009);
 hose('pressure-line','Tandem pump to rear height regulator pressure line',
  [pumpPort,[1.25,.365,.36],[.87,.294,.38],[.75,.218,-.435],[-.25,.218,-.435],[-1.10,.228,-.435],[-1.30,.337,-.310]],.0032);
 hose('return-line','Height regulator return line to hydraulic reservoir',
  [[-1.30,.337,-.255],[-1.17,.245,-.410],[-.25,.237,-.410],[.75,.237,-.410],[.87,.325,.38],[1.08,.52,.48],[reservoir[0],reservoir[1]-.060,reservoir[2]]],.004);
 for(const [i,x]of [.67,.18,-.32,-.82].entries())part('pipe-clip-'+i,'Underbody hydraulic pipe clip '+(i+1),g=>{
  for(const [y,z,r]of [[.218,-.435,.0032],[.237,-.410,.004]])ring(g,r+.003,r,.015,[x,y,z],M.rubber,'x',20);
  box(g,[.018,.005,.050],[x,.247,-.422],M.steel,.001);
  cylinder(g,.003,.018,[x,.257,-.422],M.machined,'y',6);
 });
 return {interfaces,limitations:'Factory hydraulic circuit and service sequence; photo-matched installed routing and hardpoints. No claim of measured body coordinates or interchangeable hoses.'};
}

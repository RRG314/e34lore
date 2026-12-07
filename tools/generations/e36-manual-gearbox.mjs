import {MeshStandardMaterial,DoubleSide,Group,Matrix4} from 'three';
import {box,cylinder,ring,tube} from '../geometry/525i-visual-details.mjs';
import {loft} from '../geometry/525i-fabrication.mjs';
import {patch} from '../geometry/vehicle-surfaces.mjs';
import {buildE36GearTrain} from './e36-gear-train.mjs';
import {boltGeometry,fastenerFrame} from './e36-fasteners.mjs';

// Installed contours follow the S5D catalog drawings; diameters without published dimensions remain reference shapes.
export function buildE36ManualGearbox(add,parent,M,{clutchDiameter=228}={}){
 const flywheelFace=.730,discThickness=.008,discCenter=flywheelFace-discThickness/2,pressureFace=flywheelFace-discThickness;
 const lining=new MeshStandardMaterial({name:'E36_Clutch_Friction',color:0x494037,roughness:.95});
 const diaphragm=M.machined.clone();diaphragm.name='E36_Diaphragm_Spring';diaphragm.side=DoubleSide;
 const addPart=(key,name,draw,options={})=>{
  const direction=options.direction??[0,-.45,.25];
  const aligned=/^(?:flywheel|clutch-|pressure-plate|input-(?:guide|seal)|guide-bolt-|release-|fork-|slave-)/.test(key);
  return add('e36gearbox:'+key,name,parent,['transmission','manual-gearbox'],g=>{
   if(!aligned){draw(g);return;}
   const f=new Group(),slope=.026/.780;
   f.applyMatrix4(new Matrix4().makeTranslation(.738,.329,0).multiply(new Matrix4().makeRotationZ(Math.atan(slope))).multiply(new Matrix4().makeTranslation(-.738,-.329,0)));g.add(f);
   if(/^(?:clutch-|pressure-plate)/.test(key)&&clutchDiameter!==228){const scale=clutchDiameter/228,parts=new Group();parts.position.y=.329*(1-scale);parts.scale.set(1,scale,scale);f.add(parts);draw(parts);}else draw(f);
  },{
   page:'housing_mounting_parts_s5d',...options,direction,
   gearbox:{section:false,spread:direction,...options.gearbox},
  });
 };
 addPart('bellhousing','Getrag front housing and clutch bell',g=>{
  loft(g,[[[.738,.329,0],.172,.175],[[.663,.329,0],.176,.172],[[.482,.317,0],.111,.115]],M.alloy,{sides:48,roundness:.65,wall:.008});
  ring(g,.176,.165,.011,[.736,.329,0],M.alloy,'x',64);
  for(let i=0;i<10;i++){
   const a=i*Math.PI*2/10;
   tube(g,[[.718,.329+Math.sin(a)*.174,Math.cos(a)*.174],[.598,.323+Math.sin(a)*.150,Math.cos(a)*.150],[.49,.317+Math.sin(a)*.113,Math.cos(a)*.113]],.004,M.alloy);
  }
 },{direction:[.15,-.35,-.25],gearbox:{section:true}});
 addPart('case','Getrag S5D 250G rear housing',g=>{
  loft(g,[[[.482,.317,0],.111,.115],[[.379,.305,0],.111,.105],[[.092,.302,0],.098,.090],[[.025,.302,0],.087,.086],[[-.020,.303,0],.059,.063]],M.alloy,{sides:40,roundness:.40,wall:.007});
  for(let i=0;i<9;i++)ring(g,.110,.099,.008,[.10+i*.038,.305,0],M.alloy,'x',32);
  for(const s of [-1,1])box(g,[.354,.014,.021],[.267,.254,s*.091],M.alloy,.003);
 },{direction:[0,-.65,0],gearbox:{section:true}});
 addPart('input-guide','Input-shaft guide tube',g=>{
  ring(g,.026,.017,.120,[.583,.329,0],M.machined,'x',40);
  ring(g,.043,.019,.008,[.520,.329,0],M.alloy,'x',40);
 },{internal:true,number:'23117510016'});
 for(let i=0;i<9;i++)addPart('case-bolt-'+(i+1),'Housing joint screw M8×35 · '+(i+1),g=>{
  const a=(i+.5)*Math.PI*2/9;boltGeometry(fastenerFrame(g,[.494,.317+Math.sin(a)*.108,Math.cos(a)*.108],'x'),M,{diameter:.008,length:.035,af:.013});
 },{number:'23117545738',direction:[.25,-.18,(i%2?1:-1)*.25]});
 for(let i=0;i<4;i++)addPart('guide-bolt-'+(i+1),'Input guide-tube screw M6×12 · '+(i+1),g=>{
  const a=Math.PI/4+i*Math.PI/2;boltGeometry(fastenerFrame(g,[.529,.329+Math.sin(a)*.034,Math.cos(a)*.034],'x'),M,{diameter:.006,length:.012,af:.010});
 },{number:'23137545708',internal:true,direction:[.35,-.1,.15]});
 addPart('input-seal','Input-shaft radial seal · 30×50×7 mm',g=>ring(g,.025,.015,.007,[.514,.329,0],M.rubber,'x',48),{internal:true,direction:[.36,.10,-.15]});
 addPart('selector-seal','Selector-shaft radial seal · 15×21×5 mm',g=>ring(g,.0105,.0075,.005,[.041,.398,0],M.rubber,'x',40),{direction:[-.20,.15,0]});
 addPart('selector-output','Selector shaft, joint and retaining pin',g=>{
  cylinder(g,.0075,.082,[.046,.398,0],M.machined,'x',28);box(g,[.037,.026,.027],[.002,.398,0],M.iron,.004);cylinder(g,.003,.033,[.002,.398,0],M.machined,'z',20);
 },{page:'inner_gear_shifting_parts_s5d',direction:[-.30,.15,0]});
 for(const [key,at,axis]of [['fill-plug',[.272,.283,-.112],'z'],['drain-plug',[.169,.205,0],'y']])addPart(key,key==='fill-plug'?'Gearbox oil filler plug':'Gearbox oil drain plug',g=>{
  cylinder(g,.012,.010,at,M.machined,axis,32);
  const p=[...at];p[axis==='y'?1:2]-=.0052;
  cylinder(g,.006,.001,p,M.iron,axis,6);
 },{number:'23117527440',direction:key==='fill-plug'?[0,0,-.24]:[0,-.24,0]});
 addPart('crossmember','Transmission crossmember',g=>{
  for(const s of [-1,1])tube(g,[[.038,.168,0],[.038,.171,s*.20],[.074,.195,s*.31]],.019,M.iron);
  box(g,[.080,.014,.16],[.038,.168,0],M.iron,.007);
 },{page:'gearbox_suspension',direction:[0,-.8,0]});
 for(const [side,s]of [['left',-1],['right',1]]){
  addPart('mount-'+side,side+' gearbox rubber mount',g=>{
   cylinder(g,.032,.048,[.038,.203,s*.095],M.rubber,'y',32);
   cylinder(g,.004,.075,[.038,.203,s*.095],M.machined,'y',16);
  },{page:'gearbox_suspension',direction:[0,-.50,s*.30]});
  for(const [key,y]of [['upper',.242],['lower',.149]])addPart('mount-'+side+'-nut-'+key,side+' gearbox mount '+key+' nut',g=>cylinder(g,.007,.007,[.038,y,s*.095],M.machined,'y',6),{page:'gearbox_suspension',direction:[0,-.65,s*.30]});
 }
 addPart('flywheel','Dual-mass flywheel and starter ring',g=>{
  ring(g,.138,.025,.030,[.750,.329,0],M.iron,'x',80);
  ring(g,.122,.025,.006,[flywheelFace+.003,.329,0],M.machined,'x',80);
  for(let i=0;i<110;i++){const a=i*Math.PI*2/110;box(g,[.012,.005,.005],[.755,.329+Math.sin(a)*.138,Math.cos(a)*.138],M.machined,.0005).rotation.x=-a;}
 },{page:'flywheel',internal:true,direction:[.45,-.15,0]});
 addPart('pilot-bearing','Crankshaft pilot bearing · 15×32×10 mm',g=>{
  ring(g,.016,.0075,.010,[.746,.329,0],M.machined,'x',48);
  for(let i=0;i<10;i++){const a=i*Math.PI/5;cylinder(g,.002,.007,[.746,.329+Math.sin(a)*.0116,Math.cos(a)*.0116],M.machined,'x',12);}
 },{page:'flywheel',number:'11211720310',internal:true,direction:[.38,.10,.18]});
 addPart('clutch-disc',clutchDiameter+' mm clutch disc and splined hub',g=>{
  ring(g,.114,.061,discThickness,[discCenter,.329,0],lining,'x',80);
  ring(g,.075,.017,.003,[discCenter,.329,0],M.iron,'x',64);
  ring(g,.023,.013,.026,[discCenter,.329,0],M.machined,'x',36);
  for(const s of [-1,1])for(let i=0;i<18;i++){
   const a=i*Math.PI*2/18,r=.091;
   cylinder(g,.0028,.001,[discCenter+s*.0046,.329+Math.sin(a)*r,Math.cos(a)*r],M.iron,'x',12);
  }
  for(let i=0;i<12;i++){const a=i*Math.PI*2/12;tube(g,[[discCenter+.0046,.329+Math.sin(a)*.075,Math.cos(a)*.075],[discCenter+.0046,.329+Math.sin(a+.02)*.113,Math.cos(a+.02)*.113]],.0007,M.iron);}
 },{page:'clutch',number:'21211223678',internal:true,direction:[.25,-.25,.15]});
 addPart('pressure-plate','Clutch pressure plate and diaphragm spring',g=>{
  ring(g,.128,.091,.021,[.682,.329,0],M.iron,'x',72);
  ring(g,.128,.117,.044,[.704,.329,0],M.iron,'x',72);
  ring(g,.128,.111,.008,[flywheelFace-.004,.329,0],M.machined,'x',72);
  ring(g,.114,.061,.012,[pressureFace-.006,.329,0],M.machined,'x',72);
  for(let i=0;i<18;i++){
   const a=i*Math.PI*2/18;
   patch(g,diaphragm,(u,v)=>{const r=.032+v*.068,b=a+(u-.5)*.20;return[.645+v*.034,.329+Math.sin(b)*r,Math.cos(b)*r];},4,10);
  }
  for(let i=0;i<6;i++){const a=i*Math.PI/3;ring(g,.009,.0045,.010,[.724,.329+Math.sin(a)*.119,Math.cos(a)*.119],M.alloy,'x',20);}
 },{page:'clutch',internal:true,direction:[.05,-.40,-.15]});
 for(let i=0;i<6;i++)addPart('clutch-bolt-'+(i+1),'Clutch pressure-plate screw '+(i+1),g=>{
  const a=i*Math.PI/3,p=[pressureFace-.004,.329+Math.sin(a)*.119,Math.cos(a)*.119];
  cylinder(g,.0065,.008,p,M.machined,'x',24);cylinder(g,.004,.016,[pressureFace+.008,p[1],p[2]],M.machined,'x',16);
 },{page:'clutch',number:'07119906045',internal:true,direction:[-.15,-.4,.22]});
 addPart('release-bearing','Clutch release bearing',g=>{
  ring(g,.040,.027,.026,[.624,.329,0],M.iron,'x',48);
  ring(g,.039,.027,.006,[.642,.329,0],M.machined,'x',48);
  for(const s of [-1,1])box(g,[.025,.018,.009],[.623,.329,s*.040],M.iron,.002);
 },{page:'clutch',number:'21517521471',internal:true,direction:[-.14,-.20,.32]});
 addPart('release-fork','Pressed-steel clutch release fork',g=>{
  for(const s of [-1,1])tube(g,[[.608,.329,s*.040],[.577,.300,s*.044],[.555,.280,s*.035]],.009,M.iron);
  tube(g,[[.555,.280,-.035],[.555,.298,-.035]],.008,M.iron);
  patch(g,diaphragm,(u,v)=>[.565+.053*v-.008*Math.sin(v*Math.PI),.290+v*.064,-.004+u*.036+v*.131],16,24);
  cylinder(g,.012,.012,[.618,.354,.145],M.iron,'x',24);
 },{page:'clutch',number:'21511223302',internal:true,direction:[-.20,-.28,.43]});
 addPart('fork-pivot','Clutch fork ball pivot',g=>{
  cylinder(g,.007,.023,[.540,.298,-.035],M.machined,'x',20);
  cylinder(g,.011,.012,[.555,.298,-.035],M.machined,'x',24);
 },{page:'clutch',number:'21511223328',internal:true,direction:[-.25,-.3,-.15]});
 addPart('fork-spring','Clutch fork retaining spring',g=>tube(g,[[.553,.295,-.05],[.562,.285,-.035],[.570,.300,-.020],[.554,.311,-.022],[.550,.306,-.047]],.0015,M.machined),{page:'clutch',number:'21517570284',internal:true,direction:[-.22,-.36,-.10]});
 addPart('slave-cylinder','Clutch slave cylinder and pushrod',g=>{
  cylinder(g,.019,.105,[.502,.354,.145],M.alloy,'x',32);
  cylinder(g,.006,.067,[.585,.354,.145],M.machined,'x',20);
  ring(g,.028,.017,.009,[.548,.354,.145],M.alloy,'x',32);
  cylinder(g,.009,.036,[.553,.354,.145],M.rubber,'x',24);
 },{page:'clutch_control',number:'21521159045',direction:[-.15,-.18,.35]});
 for(let i=0;i<2;i++)addPart('slave-nut-'+(i+1),'Clutch slave-cylinder retaining nut '+(i+1),g=>cylinder(g,.007,.007,[.532,.354+(i?.031:-.031),.145],M.machined,'x',6),{page:'clutch_control',direction:[-.22,-.16,.35]});
 buildE36GearTrain(add,parent,M);
}

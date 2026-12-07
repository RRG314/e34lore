import {Group,MeshStandardMaterial,DoubleSide} from 'three';
import {box,cylinder,ring,tube} from '../geometry/525i-visual-details.mjs';
import {patch} from '../geometry/vehicle-surfaces.mjs';

const tilt=Math.atan(.026/.780);
const axisY=x=>.303+(x+.042)*(.026/.780);
const bronze=new MeshStandardMaterial({name:'E36_Synchronizer_Bronze',color:0xbba168,metalness:.75,roughness:.40,side:DoubleSide});
function helical(g,r,width,M,hand=1){
 const gearModule=.00248,teeth=Math.max(16,Math.round(2*r/gearModule));r=teeth*gearModule/2;
 const root=(r-gearModule*1.25)/r,tip=(r+gearModule)/r,twist=Math.tan(24*Math.PI/180)*width/r;
 const profile=[[-.5,root],[-.29,tip],[.29,tip],[.5,root]];
 const boundary=u=>{
  const p=u*teeth,index=Math.min(teeth-1,Math.floor(p)),local=(p-index)*3,i=Math.min(2,Math.floor(local)),f=local-i,a=profile[i],b=profile[i+1];
  return [(index+a[0]+(b[0]-a[0])*f)*Math.PI*2/teeth,r*(a[1]+(b[1]-a[1])*f)];
 };
 cylinder(g,r*root,width,[0,0,0],M.machined,'x',64);
 patch(g,M.machined,(u,v)=>{
  const [a,radius]=boundary(1-u),angle=a+hand*(v-.5)*twist;
  return[(v-.5)*width,Math.sin(angle)*radius,Math.cos(angle)*radius];
 },teeth*6,10);
 for(const side of [-1,1])patch(g,M.machined,(u,v)=>{
  const [a,edge]=boundary(side>0?u:1-u),angle=a+hand*side*twist/2,radius=r*.85+(edge-r*.85)*v;
  return[side*width/2,Math.sin(angle)*radius,Math.cos(angle)*radius];
 },teeth*6,3);
 ring(g,r*.87,r*.45,width+.001,[0,0,0],M.alloy,'x',64);
}
export function buildE36GearTrain(add,parent,M){
 const part=(key,name,x,dy,z,draw,page='drive_shaft_output_shaft_s5d',direction=[0,-.35,-.25])=>add('e36gearbox:'+key,name,parent,['transmission','manual-gearbox'],g=>{
  const f=new Group();f.position.set(x,axisY(x)+dy,z);f.rotation.z=tilt;g.add(f);draw(f);
 },{page,internal:!/^output-(?:flange|nut|seal)$|^rear-cover$/.test(key),direction,gearbox:{section:key==='rear-cover',spread:direction}});
 part('input-shaft','Splined input shaft and integral drive gear',.600,0,0,g=>{
  cylinder(g,.014,.290,[-.010,0,0],M.machined,'x',32);
  cylinder(g,.015,.023,[-.105,0,0],M.machined,'x',32);
  cylinder(g,.00745,.020,[.145,0,0],M.machined,'x',24);
  for(let i=0;i<18;i++){const a=i*Math.PI/9;box(g,[.075,.0025,.0025],[.107,.014*Math.sin(a),.014*Math.cos(a)],M.machined,.0004);}
  const gear=new Group();gear.position.x=-.145;g.add(gear);helical(gear,.031,.026,M);
 });
 part('output-shaft','Output shaft and integral third / fourth gears',.205,0,0,g=>{
  cylinder(g,.014,.488,[0,0,0],M.machined,'x',32);
  cylinder(g,.0199,.022,[-.230,0,0],M.machined,'x',36);
  for(const [x,r,l]of [[-.190,.015,.022],[.025,.021,.080],[.120,.020,.050]])cylinder(g,r,l,[x,0,0],M.machined,'x',36);
  for(let i=0;i<18;i++){const a=i*Math.PI/9;box(g,[.034,.0025,.0025],[-.225,.014*Math.sin(a),.014*Math.cos(a)],M.machined,.0004);}
  for(const [x,r]of [[.045,.040],[.115,.034]]){const gear=new Group();gear.position.x=x;g.add(gear);helical(gear,r,.024,M);}
 });
 part('countershaft','Countershaft and integral gear cluster',.253,-.061,.047,g=>{
  cylinder(g,.0125,.490,[0,0,0],M.machined,'x',32);
  for(const [x,r]of [[-.148,.022],[-.078,.030],[.202,.046]]){const gear=new Group();gear.position.x=x;g.add(gear);helical(gear,r,.024,M,-1);}
 },'countershaft_reverse_gear_s5d',[0,-.38,.27]);
 for(const [name,x,mainRadius,counterRadius]of [['first',.105,.055,.022],['second',.175,.047,.030],['third',.250,.040,.037],['fourth',.320,.034,.043]]){
  if(name==='first'||name==='second'){
   part('output-'+name+'-gear',name+' speed output-shaft gear',x,0,0,g=>helical(g,mainRadius,name==='first'?.032:.036,M), 'drive_shaft_output_shaft_s5d',[0,.18,-.30]);
   part('needle-'+name,name+' speed gear needle cage',x,0,0,g=>{
    const inner=name==='first'?.019:.021,outer=inner+.0025,length=name==='first'?.0298:.034,r=(inner+outer)/2;
    for(let i=0;i<20;i++){const a=i*Math.PI/10;cylinder(g,.0012,length-.002,[0,r*Math.sin(a),r*Math.cos(a)],M.machined,'x',12);}
    for(const s of [-1,1])ring(g,outer,inner,.001,[s*(length/2-.0005),0,0],M.iron,'x',40);
   },'drive_shaft_output_shaft_s5d',[0,.28,-.40]);
  }
  if(name==='third'||name==='fourth')part('counter-'+name+'-gear',name+' speed countershaft gear',x,-.061,.047,g=>helical(g,counterRadius,.024,M,-1),'countershaft_reverse_gear_s5d',[0,-.25,.38]);
 }
 for(const [name,x,dy,z,page,railY]of [['first-second',.140,0,0,'drive_shaft_output_shaft_s5d',.369],['third-fourth',.285,-.061,.047,'countershaft_reverse_gear_s5d',.386],['fifth-reverse',.425,0,0,'drive_shaft_output_shaft_s5d',.403]]){
  part('sleeve-'+name,name.replaceAll('-',' / ')+' synchronizer hub and sliding sleeve',x,dy,z,g=>{
   ring(g,.038,.016,.026,[0,0,0],M.iron,'x',48);
   for(const offset of [-.009,.009])ring(g,.040,.035,.004,[offset,0,0],M.machined,'x',48);
   for(let i=0;i<24;i++){const a=i*Math.PI/12;box(g,[.020,.003,.004],[0,.037*Math.sin(a),.037*Math.cos(a)],M.machined,.0005).rotation.x=-a;}
  },page,[0,.25,dy? .20:-.2]);
  for(const [side,s]of [['front',1],['rear',-1]])part('synchro-'+name+'-'+side,name.replaceAll('-',' / ')+' '+side+' synchronizer ring',x+s*.021,dy,z,g=>{
   ring(g,.035,.028,.006,[0,0,0],bronze,'x',48);
   for(let i=0;i<24;i++){const a=i*Math.PI/12;box(g,[.004,.003,.004],[0,.035*Math.sin(a),.035*Math.cos(a)],bronze,.0004).rotation.x=-a;}
  },page,[0,.32,dy?.35:-.35]);
  part('fork-'+name,name.replaceAll('-',' / ')+' selector fork',x,dy,z,g=>{
   const points=[];for(let i=0;i<=24;i++){const a=Math.PI*.12+i/24*Math.PI*1.76;points.push([0,Math.cos(a)*.043,Math.sin(a)*.043]);}
   const railLocalY=railY+(.220+.022)*Math.tan(tilt)-axisY(.220)-dy,railLocalZ=.050-z;
   tube(g,points,.0045,M.alloy,32);tube(g,[[0,.040,0],[0,railLocalY-.012,railLocalZ],[0,railLocalY,railLocalZ]],.006,M.alloy);
   ring(g,.010,.005,.024,[0,railLocalY,railLocalZ],M.alloy,'x',24);
  },'inner_gear_shifting_parts_s5d',[0,.45,dy?.25:-.25]);
  part('selector-rail-'+name,name.replaceAll('-',' / ')+' selector rail',.275,railY+(.275+.022)*Math.tan(tilt)-axisY(.275),.050,g=>{
   cylinder(g,.0035,.390,[0,0,0],M.machined,'x',24);
  },'inner_gear_shifting_parts_s5d',[0,.55,dy?.35:-.35]);
 }
 for(const [name,x,dy,z,r]of [['output',.395,0,0,.024],['counter',.395,-.061,.047,.024],['idler',.395,-.050,-.002,.026]])part('reverse-'+name,'Reverse '+name+' gear',x,dy,z,g=>helical(g,r,.020,M,0),'countershaft_reverse_gear_s5d',[0,-.45,z<0?-.25:.25]);
 part('reverse-idler-pin','Reverse idler shaft and needle cage',.395,-.050,-.002,g=>{
  cylinder(g,.007,.066,[0,0,0],M.machined,'x',24);ring(g,.012,.007,.024,[0,0,0],M.iron,'x',32);
 },'countershaft_reverse_gear_s5d',[0,-.55,-.15]);
 for(const [name,x,dy,z,inner,outer,width]of [['input-front',.495,0,0,.015,.036,.020],['output-rear',.015,0,0,.015,.0325,.018],['counter-front',.475,-.061,.047,.0125,.022,.01965],['counter-rear',.025,-.061,.047,.0125,.028,.028]])part('bearing-'+name,name.replaceAll('-',' ')+' shaft bearing · '+[inner*2000,outer*2000,width*1000].map(mm=>Number(mm.toFixed(3))).join('×')+' mm',x,dy,z,g=>{
  ring(g,outer,inner,width,[0,0,0],M.machined,'x',48);
  for(let i=0;i<12;i++){const a=i*Math.PI/6,r=(inner+outer)/2;cylinder(g,(outer-inner)*.19,width*.75,[0,r*Math.sin(a),r*Math.cos(a)],M.machined,'x',12);}
 },'housing_mounting_parts_s5d',[0,-.30,z?.40:-.40]);
 part('rear-cover','Rear housing bearing face',-.019,0,0,g=>ring(g,.059,.029,.009,[0,0,0],M.alloy,'x',48),'housing_mounting_parts_s5d',[-.20,0,.15]);
 part('output-seal','Output-shaft radial seal · 40×55×8 mm',-.025,0,0,g=>ring(g,.0275,.020,.008,[0,0,0],M.rubber,'x',48),'housing_mounting_parts_s5d',[-.25,0,.20]);
 part('output-flange','Three-arm gearbox output flange',-.035,0,0,g=>{
  cylinder(g,.026,.014,[0,0,0],M.iron,'x',40);
  for(let i=0;i<3;i++){const a=i*Math.PI*2/3;tube(g,[[0,Math.sin(a)*.018,Math.cos(a)*.018],[0,Math.sin(a)*.048,Math.cos(a)*.048]],.013,M.iron);ring(g,.015,.0055,.014,[0,Math.sin(a)*.048,Math.cos(a)*.048],M.iron,'x',24);}
 },'drive_shaft_output_shaft_s5d',[-.30,0,0]);
 part('output-nut','Output-flange retaining nut',-.045,0,0,g=>{cylinder(g,.014,.008,[0,0,0],M.machined,'x',6);cylinder(g,.006,.009,[0,0,0],M.iron,'x',20);},'drive_shaft_output_shaft_s5d',[-.40,0,0]);
}

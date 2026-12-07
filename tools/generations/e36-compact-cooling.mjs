import {box,cylinder,ring,tube,visualMaterials as M} from '../geometry/525i-visual-details.mjs';
import {patch} from '../geometry/vehicle-surfaces.mjs';
import {boltGeometry,fastenerFrame} from './e36-fasteners.mjs';
import {m42InstalledFrame,m42InstalledPoint} from './e36-m42-engine.mjs';

export function buildCompactCooling(add){
 const root='e36assembly:cooling',systems=['cooling','engine-bay'];
 const enginePart=(key,name,draw,number)=>add(key,name,root,systems,g=>{const frame=m42InstalledFrame();g.add(frame);draw(frame);},{page:'cooling_system_fan_fan_coupling',number,direction:[.5,.2,.2]});
 enginePart('e36bay:fan-clutch','M42 viscous fan coupling and left-hand threaded nut',g=>{
  cylinder(g,.0185,.028,[.363,.155,0],M.machined,'x',6);cylinder(g,.066,.064,[.414,.155,0],M.alloy,'x',72);
  for(let i=0;i<44;i++){const a=i*Math.PI*2/44;const fin=box(g,[.065,.004,.022],[.414,.155+Math.cos(a)*.063,Math.sin(a)*.063],M.alloy,.001);fin.rotation.x=a;}
  cylinder(g,.033,.026,[.459,.155,0],M.machined,'x',48);
 });
 enginePart('e36bay:cooling-fan','M42 eleven-blade cooling fan · 410 mm',g=>{
  ring(g,.079,.020,.014,[.473,.155,0],M.plastic,'x',64);
  for(let i=0;i<11;i++){
   const blade=(u,v,side)=>{const radius=.073+v*.132,a=i*Math.PI*2/11+(u-.5)*(.42-.15*v)+.15*v;return[.470+(u-.5)*(.022+.017*v)+.006*Math.sin(v*Math.PI)+side*.001,.155+Math.cos(a)*radius,Math.sin(a)*radius];};
   for(const s of [-1,1])patch(g,M.plastic,(u,v)=>blade(s<0?1-u:u,v,s),12,18);
   for(const u of [0,1])patch(g,M.plastic,(t,v)=>blade(u,v,t*2-1),1,18);
   for(const v of [0,1])patch(g,M.plastic,(u,t)=>blade(u,v,t*2-1),12,1);
  }
 },'11521723363');
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,y=.155+Math.cos(a)*.057,z=Math.sin(a)*.057;
  enginePart('e36bay:fan-screw-'+(i+1),'Fan M6×16 screw '+(i+1),g=>boltGeometry(fastenerFrame(g,[.484,y,z],[1,0,0]),M,{diameter:.006,length:.016,af:.010}),'07129905536');
  enginePart('e36bay:fan-washer-'+(i+1),'Fan B6 wave washer '+(i+1),g=>ring(g,.0063,.0032,.0008,[.480,y,z],M.steel,'x',32),'07119932073');
 }
 const centre=m42InstalledPoint([.47,.155,0]);
 add('e36bay:fan-shroud','Compact fan shroud and radiator mounting flange',root,systems,g=>{
  patch(g,M.plastic,(u,v)=>{
   const a=u*Math.PI*2,yy=Math.cos(a),zz=Math.sin(a),square=Math.max(Math.abs(yy),Math.abs(zz));
   return[1.46+v*.325,(1-v)*(centre[1]+yy*.214)+v*(.502+yy/square*.211),(1-v)*(centre[2]+zz*.214)+v*(zz/square*.327)];
  },96,18);
  for(const z of [-.327,.327])box(g,[.022,.422,.012],[1.79,.502,z],M.plastic,.004);
 },{page:'radiator',direction:[0,.5,0]});
 for(const [side,s]of [['left',-1],['right',1]])add('e36bay:fan-shroud:rivet-'+side,side+' shroud expanding rivet',root,systems,g=>{cylinder(g,.004,.016,[1.79,.713,s*.315],M.plastic,'y',24);cylinder(g,.007,.002,[1.79,.721,s*.315],M.plastic,'y',24);},{page:'radiator',direction:[0,.7,s*.2]});
 const hoses=[
  ['upper','Upper radiator hose',[m42InstalledPoint([.33,.24,.16]),[1.51,.64,.31],[1.70,.685,.31],[1.79,.685,.30]],.020,'11531721708'],
  ['lower','Lower radiator return hose',[[1.79,.335,-.30],[1.62,.32,-.24],[1.40,.34,-.22],[1.15,.42,-.20],m42InstalledPoint([-.10,.10,-.19])],.020,undefined],
  ['heater-feed','Heater feed hose',[m42InstalledPoint([-.24,.25,-.12]),[.75,.64,.08],[.81,.687,.16]],.009,undefined],
  ['heater-return','Heater return hose',[[.81,.634,.16],[.77,.55,.08],[.92,.49,-.12],m42InstalledPoint([.10,.10,-.19])],.009,undefined],
 ];
 for(const [key,name,points,radius,number]of hoses){
  add('e36compact:coolant-'+key,name,root,systems,g=>tube(g,points,radius,M.rubber,56),{page:'cooling_system_water_hoses',number,direction:[.2,.3,key==='upper'?.5:-.5]});
  for(const [end,p]of [points[0],points.at(-1)].entries())add('e36compact:coolant-'+key+'-clamp-'+end,name+' retaining clamp '+(end+1),root,systems,g=>ring(g,radius+.002,radius,.006,p,M.steel,'x',40),{page:'cooling_system_water_hoses',direction:[.2,.4,.2]});
 }
 add('e36compact:airflow-meter','M42 vane air-flow meter and connector',root,['engine','engine-bay','electrical'],g=>{
  box(g,[.11,.075,.10],[1.21,.744,-.30],M.alloy,.006);box(g,[.085,.015,.085],[1.21,.788,-.30],M.plastic,.004);
  for(const z of [-.36,-.24])ring(g,.035,.030,.028,[1.21,.744,z],M.alloy,'z',48);
  box(g,[.043,.024,.022],[1.14,.755,-.30],M.plastic,.003);
 },{page:'volume_air_flow_sensor',direction:[.2,.5,-.5]});
}

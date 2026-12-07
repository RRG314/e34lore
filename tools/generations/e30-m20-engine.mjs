import {Group,Vector3,Shape,Path,ExtrudeGeometry,Mesh,MeshStandardMaterial,CatmullRomCurve3,Matrix4,Quaternion} from 'three';
import definition from '../../data/digital-twin/e30-m20-engine.json' with {type:'json'};
import {nativeCadLibrary} from '../geometry/native-cad-library.mjs';
import {visualMaterials as M,box,cylinder,ring,lathe,tube} from '../geometry/525i-visual-details.mjs';

const cad=nativeCadLibrary({receipt:'work/e30/cad/m20-engine.json',definition:'data/digital-twin/e30-m20-engine.json',generator:'tools/generations/build-e30-m20-cad.py',document:'work/e30/cad/m20-engine.FCStd'});
const d=Object.fromEntries(Object.entries(definition.dimensions).map(([key,record])=>[key,record.value*.001]));
const old=id=>'e30assembly:engine:'+id,newId=id=>'m20:'+id;
const datum=definition.installedPose.crankCentre.map(value=>value*.001),angle=definition.installedPose.inclinationDegrees*Math.PI/180;
const phase=[0,-2*Math.PI/3,2*Math.PI/3,2*Math.PI/3,-2*Math.PI/3,0];
const bronze=new MeshStandardMaterial({name:'M20 small-end bronze',color:'#a1834d',metalness:.75,roughness:.45});
export const m20Scopes=[['system:m20-engine','M20B25 engine internals','system:engine'],['system:m20-short-block','M20 short block','system:m20-engine'],['system:m20-head','M20 cylinder head and rocker gear','system:m20-engine'],['system:m20-timing','M20 belt and intermediate drive','system:m20-engine'],['system:m20-oil','M20 oil pump and sump','system:m20-engine']];
export const replacedM20Parts=new Set(['e30cooling:timing-cover','e30cooling:cover-bolt-1','e30cooling:cover-bolt-2','e30cooling:cover-bolt-3','e30assembly:engine-bay:ignition-leads','e30cooling:drive-belt',...['block','head','sump','rocker-cover','crankshaft','camshaft','timing','intake','exhaust',...Array.from({length:6},(_,i)=>['piston-'+(i+1),'rod-'+(i+1),'spark-plug-'+(i+1)]).flat()].map(old)]);
const engineSystems=scope=>['engine','engine-bay','m20-engine',scope];
const native=(g,id,material,at=[0,0,0],rotation=[0,0,0],mirror=false)=>{const mesh=cad.part(g,id,material,mirror);mesh.position.fromArray(at);mesh.rotation.set(...rotation);return mesh;};
export const repositionedM20Parts=new Set(['e30cooling:distributor-cap','e30cooling:ignition-rotor','e30cooling:distributor-shield','e30cooling:crank-pulley']);
export function alignM20Attachments(model){
 const camY=d.deckHeight+.058,cam=new Vector3(0,camY,0).applyAxisAngle(new Vector3(1,0,0),angle).add(new Vector3(...datum));
 for(const id of repositionedM20Parts){
  const n=model.nodes.find(n=>n.id===id);if(!n)throw Error('Missing M20 attachment '+id);
  if(id.endsWith('crank-pulley')){n.matrix[13]=datum[1];n.matrix[14]=datum[2];}
  else {const mat=new Matrix4().makeRotationX(angle);mat.setPosition(n.matrix[12],cam.y,cam.z);n.matrix=mat.toArray();}
  n.systemIds=[...new Set([...n.systemIds,'system:engine','system:m20-engine','system:m20-timing'])];
  const binding=model.catalog.bindings[n.id];if(!binding?.assemblyIds.length)throw Error('Missing source binding '+id);
  n.sourceContext={contextId:model.catalog.context.id,assemblyId:binding.assemblyIds[0],...(binding.positions.length===1?{positionId:binding.positions[0].id}:{})};
  if(id.endsWith('distributor-cap')||id.endsWith('distributor-shield'))n.engine='cover';
 }
}
const oriented=(g,at,axis,draw)=>{const f=new Group();f.position.fromArray(at);f.quaternion.setFromUnitVectors(new Vector3(0,1,0),new Vector3(...axis).normalize());g.add(f);draw(f);return f;};
function bolt(g,at,axis,diameter,length,af){
 oriented(g,at,axis,f=>{cylinder(f,diameter*.5,length,[0,-length*.5,0],M.steel,'y',16);cylinder(f,af/Math.sqrt(3),diameter*.6,[0,diameter*.3,0],M.machined,'y',6);ring(f,af*.62,diameter*.51,.0015,[0,.0006,0],M.steel,'y',24);});
}
function torxBolt(g,at,diameter,length){
 oriented(g,at,[0,1,0],f=>{
  cylinder(f,diameter*.5,length,[0,-length*.5,0],M.steel,'y',20);
  const s=new Shape();for(let i=0;i<72;i++){const a=i*Math.PI/36,r=.0072+Math.cos(a*6)*.0013;i?s.lineTo(Math.cos(a)*r,Math.sin(a)*r):s.moveTo(Math.cos(a)*r,Math.sin(a)*r);}s.closePath();
  const geo=new ExtrudeGeometry(s,{depth:.007,bevelEnabled:true,bevelSize:.0005,bevelThickness:.0004,bevelSegments:1});geo.rotateX(-Math.PI/2);f.add(new Mesh(geo,M.machined));ring(f,.009,.0052,.0015,[0,.0007,0],M.steel,'y',32);
 });
}
function splitRing(g,r,inner,width,at,axis='y',start=.008){
 const f=lathe(g,[[r,-width*.5],[inner,-width*.5],[inner,width*.5],[r,width*.5],[r,-width*.5]],M.steel,axis,64,start,Math.PI*2-.016);f.position.fromArray(at);return f;
}
function gear(g,r,width,count,at,axis='x'){
 const s=new Shape();for(let i=0;i<count*4;i++){const a=i*Math.PI*2/(count*4),rr=i%4===1||i%4===2?r:r*.89;const p=[Math.cos(a)*rr,Math.sin(a)*rr];if(i)s.lineTo(...p);else s.moveTo(...p);}s.closePath();
 const hole=new Path();hole.absarc(0,0,r*.26,0,2*Math.PI,true);s.holes.push(hole);
 const geo=new ExtrudeGeometry(s,{depth:width,bevelEnabled:true,bevelSegments:1,bevelSize:.00035,bevelThickness:.00035,curveSegments:20});geo.translate(0,0,-width*.5);if(axis==='x')geo.rotateY(Math.PI/2);if(axis==='y')geo.rotateX(-Math.PI/2);const mesh=new Mesh(geo,M.steel);mesh.position.fromArray(at);g.add(mesh);
}
function spring(g,at,radius,height,turns,wire){
 const points=Array.from({length:97},(_,i)=>{const t=i/96,a=2*Math.PI*turns*t;return[at[0]+Math.cos(a)*radius,at[1]+t*height,at[2]+Math.sin(a)*radius];});tube(g,points,wire,M.steel,128);
}
/** Shared native masters are instanced as separate, selectable service components. */
export function buildM20Engine(emit){
 const part=(id,name,parent,scope,draw,page,options={})=>emit(id,name,parent,engineSystems(scope),g=>{
  const f=new Group();f.position.fromArray(datum);f.rotation.x=angle;g.add(f);draw(f);
 },{page,internal:true,direction:[.1,.35,.2],source:'engine',...options});
 const root=old('block'),head=old('head'),pan=old('sump'),cover=old('rocker-cover');
 part(root,'M20B25 cast-iron block with six 84 mm bores','e30assembly:engine','m20-short-block',g=>native(g,'CylinderBlock',M.dark),'engine_block_mounting_parts',{internal:false,engine:'section'});
 for(const [i,x]of[.2275,.0455,-.0455,-.1365,-.2275].entries())part(newId('core-plug-'+(i+1)),'45 mm cylinder-block core plug '+(i+1),root,'m20-short-block',g=>{ring(g,.0225,.0208,.005,[x,d.deckHeight-.075,-.087],M.steel,'z',40);cylinder(g,.0208,.0015,[x,d.deckHeight-.075,-.085],M.steel,'z',40);},'engine_block_mounting_parts',{number:'11111714712',internal:false,direction:[0,.05,-.45]});
 part(head,'M20B25 12-valve cylinder head','e30assembly:engine','m20-head',g=>native(g,'CylinderHead',M.alloy),'cylinder_head_attached_parts',{internal:false,engine:'section',source:'valves'});
 part(pan,'M20 oil pan with deep front sump','e30assembly:engine','m20-oil',g=>native(g,'OilPan',M.alloy),'oil_pan_oil_level_indicator',{internal:false,engine:'cover',direction:[0,-.55,.1]});
 part(newId('oil-drain-plug'),'Oil-pan M12 drain plug',pan,'m20-oil',g=>bolt(g,[.245,-.130,-.111],[0,0,-1],.012,.016,.017),'oil_pan_oil_level_indicator',{number:'11137535106',internal:false,direction:[.15,-.25,-.35]});
 part(newId('oil-drain-washer'),'Oil drain-plug sealing washer',pan,'m20-oil',g=>ring(g,.0085,.006,.0015,[.245,-.13,-.110],bronze,'z',32),'oil_pan_oil_level_indicator',{candidates:/Gasket ring/i,internal:false,direction:[.15,-.25,-.25]});
 for(const [i,x]of[-.305,-.215,-.125,-.035,.055,.145,.235,.305].entries())for(const sign of[-1,1])part(newId('pan-bolt-'+i+'-'+sign),'Oil-pan M6×20 flange bolt',pan,'m20-oil',g=>bolt(g,[x,-.044,sign*.109],[0,-1,0],.006,.020,.010),'oil_pan_oil_level_indicator',{number:'07119915031',direction:[0,-.6,sign*.15]});
 part(newId('pan-gasket'),'Oil-pan perimeter gasket',root,'m20-oil',g=>{const s=new Shape();s.moveTo(-.337,-.114);s.lineTo(.332,-.114);s.lineTo(.332,.114);s.lineTo(-.337,.114);s.closePath();const h=new Path();h.moveTo(-.323,-.102);h.lineTo(-.323,.102);h.lineTo(.319,.102);h.lineTo(.319,-.102);h.closePath();s.holes.push(h);const geo=new ExtrudeGeometry(s,{depth:.001,bevelEnabled:false});geo.rotateX(-Math.PI/2);geo.translate(0,-.040,0);g.add(new Mesh(geo,M.rubber));},'oil_pan_oil_level_indicator',{candidates:/^Gasket/,direction:[0,-.4,.35]});
 part(cover,'M20 ribbed cylinder-head cover','e30assembly:engine','m20-head',g=>native(g,'RockerCover',M.alloy),'cylinder_head_cover',{number:'11121713116',internal:false,engine:'cover',direction:[0,.65,0]});
 const coverBase=d.deckHeight+.109;
 part(newId('oil-filler-cap'),'Oil filler cap and seal',cover,'m20-head',g=>{
  cylinder(g,.031,.017,[.170,coverBase+.067,0],M.plastic,'y');ring(g,.023,.018,.005,[.170,coverBase+.055,0],M.rubber,'y');for(let i=0;i<12;i++){const a=i*Math.PI/6;box(g,[.005,.012,.005],[.17+Math.cos(a)*.03,coverBase+.067,Math.sin(a)*.03],M.plastic,.001);}
 },'cylinder_head_cover',{number:'11121716993',internal:false,direction:[0,.8,.16]});
 for(const [i,x]of[-.273,-.091,.091,.273].entries())for(const sign of[-1,1]){
  part(newId('cover-stud-'+i+'-'+sign),'Cylinder-head cover M6 stud',head,'m20-head',g=>cylinder(g,.003,.035,[x,coverBase-.012,sign*.108],M.steel,'y',16),'cylinder_head_attached_parts',{number:'07129908103'});
  part(newId('cover-nut-'+i+'-'+sign),'Cylinder-head cover M6 flange nut',cover,'m20-head',g=>{cylinder(g,.0058,.005,[x,coverBase+.006,sign*.108],M.machined,'y',6);ring(g,.007,.0032,.0015,[x,coverBase+.0032,sign*.108],M.steel,'y',24);},'cylinder_head_cover',{number:'07149156628',internal:false,direction:[0,.75,sign*.15]});
 }
 const gasket=(g,y,thickness)=>{
  const s=new Shape();s.moveTo(-.33,-.108);s.lineTo(.33,-.108);s.lineTo(.33,.108);s.lineTo(-.33,.108);s.closePath();const hole=new Path();hole.moveTo(-.316,-.099);hole.lineTo(-.316,.099);hole.lineTo(.316,.099);hole.lineTo(.316,-.099);hole.closePath();s.holes.push(hole);const geo=new ExtrudeGeometry(s,{depth:thickness,bevelEnabled:false});geo.rotateX(-Math.PI/2);geo.translate(0,y,0);g.add(new Mesh(geo,M.rubber));
 };
 part(newId('cover-gasket'),'Cylinder-head cover perimeter gasket',head,'m20-head',g=>gasket(g,coverBase-.0012,.0012),'cylinder_head_cover',{number:'11121730271',direction:[0,.5,-.18]});
 part(newId('head-gasket'),'Six-cylinder head gasket',root,'m20-short-block',g=>{
  const s=new Shape();s.moveTo(-.328,-.102);s.lineTo(.328,-.102);s.lineTo(.328,.102);s.lineTo(-.328,.102);s.closePath();for(let i=0;i<6;i++){const h=new Path();h.absarc((2.5-i)*d.cylinderPitch,0,d.bore*.506,0,2*Math.PI,true);s.holes.push(h);}const geo=new ExtrudeGeometry(s,{depth:.0017,bevelEnabled:false});geo.rotateX(-Math.PI/2);geo.translate(0,d.deckHeight,0);g.add(new Mesh(geo,M.steel));
 },'cylinder_head_attached_parts',{candidates:/cylinder head gasket/i,direction:[0,.3,-.2]});
 for(let i=0;i<7;i++)for(const sign of[-1,1]){
  const x=(3-i)*d.cylinderPitch;
  part(newId('head-bolt-'+i+'-'+sign),'Cylinder-head Torx bolt '+(i*2+(sign===1?2:1)),head,'m20-head',g=>torxBolt(g,[x,d.deckHeight+.104,sign*.067],.010,.10),'cylinder_head_attached_parts',{number:'11121722021',direction:[0,.6,sign*.1]});
 }
 part(old('crankshaft'),'M20 crankshaft, seven mains and six 75 mm-stroke throws',root,'m20-short-block',g=>{
  for(let i=0;i<7;i++)cylinder(g,d.mainJournalDiameter*.5,.027,[(3-i)*d.cylinderPitch,0,0],M.machined,'x',40);
  for(let i=0;i<6;i++){
   const x=(2.5-i)*d.cylinderPitch,a=phase[i],yy=d.stroke*.5*Math.cos(a),zz=d.stroke*.5*Math.sin(a);
   cylinder(g,d.rodJournalDiameter*.5,.031,[x,yy,zz],M.machined,'x',40);
   for(const sign of[-1,1]){
    const web=box(g,[.018,.080,.060],[x+sign*.025,yy*.34,zz*.34],M.steel,.011);web.rotation.x=a;
    cylinder(g,.036,.018,[x+sign*.025,-yy*.45,-zz*.45],M.steel,'x',32);
   }
  }
  cylinder(g,.025,.141,[.389,0,0],M.machined,'x');ring(g,.048,.026,.026,[-.319,0,0],M.steel,'x');
 },'crankshaft_with_bearing_shells',{source:'main-journals',direction:[0,-.48,.3]});
 for(let i=0;i<7;i++){
  const x=(3-i)*d.cylinderPitch,id=newId('main-cap-'+(i+1));
  part(id,'Main bearing cap '+(i+1),root,'m20-short-block',g=>native(g,'MainBearingCap',M.dark,[x,0,0],[0,Math.PI/2,0]),'engine_block_mounting_parts',{direction:[0,-.32,.3]});
  for(const lower of[false,true])part(newId('main-shell-'+(i+1)+'-'+(lower?'lower':'upper')),(lower?'Lower':'Upper')+' main bearing shell '+(i+1),lower?id:root,'m20-short-block',g=>native(g,'MainShell',M.machined,[x,0,0],[lower?Math.PI:0,Math.PI/2,0]),'crankshaft_with_bearing_shells',{candidates:/^(?:Guide-bearing|Bearing shell)/i,source:'main-journals',direction:[0,lower?-.4:.2,lower?.3:-.3]});
  for(const sign of[-1,1])part(newId('main-bolt-'+(i+1)+'-'+sign),'Main bearing cap M10×75 bolt',id,'m20-short-block',g=>bolt(g,[x,-.043,sign*.056],[0,-1,0],.010,.075,.017),'engine_block_mounting_parts',{number:'11111735525',direction:[0,-.52,sign*.15]});
 }
 for(let i=0;i<6;i++){
  const x=(2.5-i)*d.cylinderPitch,a=phase[i],cy=d.stroke*.5*Math.cos(a),cz=d.stroke*.5*Math.sin(a),py=cy+Math.sqrt(d.rodCentres**2-cz**2),pitch=Math.atan2(-cz,py-cy);
  const piston=old('piston-'+(i+1)),rod=old('rod-'+(i+1));
  const rodAt=(g,draw)=>{const f=new Group();f.position.set(x,cy,cz);f.rotation.x=pitch;g.add(f);draw(f);};
  part(piston,'Standard-bore M20B25 piston '+(i+1),root,'m20-short-block',g=>native(g,'Piston',M.alloy,[x,py,0],[0,Math.PI/2,0]),'crankshaft_pistons',{candidates:/Mahle piston/i,source:'piston',direction:[0,.55,.32]});
  part(rod,'Connecting rod '+(i+1),piston,'m20-short-block',g=>rodAt(g,f=>native(f,'ConnectingRod',M.steel,[0,0,0],[0,Math.PI/2,0])),'crankshaft_connecting_rod',{number:'11241288386',source:'rod',direction:[0,-.1,.4]});
  part(newId('rod-cap-'+(i+1)),'Matched connecting-rod cap '+(i+1),rod,'m20-short-block',g=>rodAt(g,f=>native(f,'RodCap',M.steel,[0,0,0],[0,Math.PI/2,0])),'crankshaft_connecting_rod',{source:'rod',direction:[0,-.3,.4]});
  for(const lower of[false,true])part(newId('rod-shell-'+(i+1)+'-'+(lower?'lower':'upper')),(lower?'Cap':'Rod')+' big-end shell '+(i+1),rod,'m20-short-block',g=>rodAt(g,f=>native(f,'RodShell',M.machined,[0,0,0],[lower?Math.PI:0,Math.PI/2,0])),'crankshaft_connecting_rod',{candidates:/Bearing shell/i,source:'rod-journals',direction:[0,lower?-.4:.1,.5]});
  part(newId('small-end-bush-'+(i+1)),'Small-end bush '+(i+1),rod,'m20-short-block',g=>native(g,'SmallEndBush',bronze,[x-.012,py,0],[0,Math.PI/2,0]),'crankshaft_connecting_rod',{number:'11241278209',source:'rod',direction:[.18,.25,.38]});
  part(newId('wrist-pin-'+(i+1)),'22 mm piston pin '+(i+1),piston,'m20-short-block',g=>native(g,'WristPin',M.machined,[x-.033,py,0],[0,Math.PI/2,0]),'crankshaft_pistons',{source:'rod',direction:[.3,.35,.4]});
  for(const sign of[-1,1])part(newId('pin-clip-'+(i+1)+'-'+sign),'Piston-pin retaining clip '+(i+1)+' '+(sign<0?'rear':'front'),piston,'m20-short-block',g=>splitRing(g,.0118,.0103,.001,[x+sign*.034,py,0],'x',.08),'crankshaft_pistons',{number:'07119934460',direction:[sign*.4,.4,.4]});
  for(const [j,height,width]of[[1,.028, .0018],[2,.0228,.0022],[3,.0165,.0027]])part(newId('piston-ring-'+(i+1)+'-'+j),['','Top compression','Second compression','Oil-control'][j]+' ring, cylinder '+(i+1),piston,'m20-short-block',g=>splitRing(g,d.bore*.5,.0403,width,[x,py+height,0]),'crankshaft_pistons',{candidates:/Repair kit piston rings/i,source:'rings',direction:[0,.65+j*.07,(j-2)*.24]});
  for(const sign of[-1,1])part(newId('rod-bolt-'+(i+1)+'-'+sign),'Connecting-rod bolt · 53 mm',rod,'m20-short-block',g=>rodAt(g,f=>bolt(f,[0,-.014,sign*.026],[0,-1,0],.009,.053,.013)),'crankshaft_connecting_rod',{number:'11241713342',direction:[0,-.5,sign*.3]});
 }
 const camY=d.deckHeight+.058,shaftY=d.deckHeight+.078;
 part(old('camshaft'),'M20 single overhead camshaft',head,'m20-head',g=>{
  cylinder(g,.014,.634,[0,camY,0],M.steel,'x',36);
  for(let i=0;i<7;i++)cylinder(g,.0218,.014,[(3-i)*d.cylinderPitch,camY,0],M.machined,'x',40);
  for(let i=0;i<12;i++){const x=(2.5-Math.floor(i/2))*d.cylinderPitch+(i%2?.016:-.016);const lobe=cylinder(g,.022,.016,[x,camY+.007,0],M.machined,'x',36);lobe.scale.y=1.15;}
  cylinder(g,.014,.103,[.371,camY,0],M.machined,'x',32);
 },'valve_timing_gear_camshaft',{number:'11311716138',direction:[0,.45,-.28]});
 for(const sign of[-1,1]){
  const side=sign===1?'exhaust':'intake';
  part(newId('rocker-shaft-'+side),side+' rocker-arm shaft',head,'m20-head',g=>cylinder(g,.0075,.622,[0,shaftY,sign*.038],M.machined,'x',32),'valve_timing_gear_camshaft',{candidates:/Rocker arm shaft/i,source:'valves',direction:[sign*.12,.35,sign*.35]});
  for(const end of[-1,1])part(newId('rocker-plug-'+side+'-'+end),'Rocker-shaft end plug',head,'m20-head',g=>cylinder(g,.008,.007,[end*.315,shaftY,sign*.038],M.steel,'x',24),'valve_timing_gear_camshaft',{number:'11331264519',direction:[end*.3,.4,sign*.4]});
  for(let i=0;i<6;i++){
   const x=(2.5-i)*d.cylinderPitch+(sign===1?.016:-.016),id=newId('rocker-'+side+'-'+(i+1));
   const at=[x,shaftY,sign*.038],rot=[-sign*Math.PI/4,-sign*Math.PI/2,0],rockerAt=(g,draw)=>{const f=new Group();f.position.fromArray(at);f.rotation.set(...rot);g.add(f);draw(f);};
   part(id,side+' rocker arm '+(i+1),head,'m20-head',g=>native(g,'RockerArm',M.steel,at,rot),'valve_timing_gear_camshaft',{number:'11331271429',source:'valves',direction:[0,.42,sign*.3]});
   part(newId('eccentric-'+side+'-'+(i+1)),'Valve-clearance eccentric '+side+' '+(i+1),id,'m20-head',g=>rockerAt(g,f=>ring(f,.007,.003,.016,[.040,.014,0],M.machined,'z',32)),'valve_timing_gear_camshaft',{number:'11331744354',source:'valves',direction:[0,.48,sign*.4]});
   part(newId('eccentric-nut-'+side+'-'+(i+1)),'Eccentric M6 lock nut '+side+' '+(i+1),id,'m20-head',g=>rockerAt(g,f=>cylinder(f,.0058,.005,[.040,.014,.012],M.machined,'z',6)),'valve_timing_gear_camshaft',{number:'11331744333',source:'valves',direction:[0,.5,sign*.5]});
   const valveAt=[x,d.deckHeight+.010,sign*.016],tilt=sign*22*Math.PI/180;
   const valveFrame=(g,draw)=>{const f=new Group();f.position.fromArray(valveAt);f.rotation.x=tilt;g.add(f);draw(f);};
   const valve=newId('valve-'+side+'-'+(i+1));
   part(valve,side+' valve '+(i+1)+' · '+(sign===1?'36':'42')+' mm head',head,'m20-head',g=>valveFrame(g,f=>native(f,sign===1?'ExhaustValve':'Valve',M.machined)),'valve_timing_gear_camshaft',{candidates:sign===1?/^Exhaust valve$/:/^Intake valve$/,source:'valves',direction:[0,.48,sign*.5]});
   for(const [inner,radius,wire]of[[false,.015,.0021],[true,.010,.0016]])part(newId('spring-'+side+'-'+(i+1)+(inner?'-inner':'-outer')),(inner?'Inner':'Outer')+' valve spring '+side+' '+(i+1),valve,'m20-head',g=>valveFrame(g,f=>spring(f,[0,.040,0],radius,.048,6,wire)),'valve_timing_gear_camshaft',{number:inner?'11341706584':'11341706583',source:'valves',direction:[0,.52,sign*(inner?.5:.65)]});
   for(const [key,height,number]of[['seat',.038,'11341706609'],['retainer',.090,'11341706626']])part(newId('spring-'+key+'-'+side+'-'+(i+1)),'Valve spring '+key+' '+side+' '+(i+1),valve,'m20-head',g=>valveFrame(g,f=>ring(f,.018,.0045,.002,[0,height,0],M.steel,'y',32)),'valve_timing_gear_camshaft',{number,source:'valves',direction:[0,.58,sign*.75]});
   part(newId('stem-seal-'+side+'-'+(i+1)),'Valve-stem oil seal '+side+' '+(i+1),valve,'m20-head',g=>valveFrame(g,f=>ring(f,.007,.0036,.009,[0,.045,0],M.rubber,'y',24)),'valve_timing_gear_camshaft',{number:'11349059172',source:'valves',direction:[0,.36,sign*.4]});
   for(const half of[0,1])part(newId('collet-'+side+'-'+(i+1)+'-'+half),'Split valve collet '+side+' '+(i+1)+' · '+(half+1),valve,'m20-head',g=>valveFrame(g,f=>{const mesh=lathe(f,[[.0065,.088],[.004,.088],[.004,.096],[.005,.096],[.0065,.088]],M.machined,'y',20,half*Math.PI+.05,Math.PI-.10);return mesh;}),'valve_timing_gear_camshaft',{number:'11341307136',source:'valves',direction:[0,.65,sign*(.8+half*.1)]});
  }
 }
 part(newId('cam-oil-pipe'),'Rocker and camshaft oil-spray pipe',head,'m20-head',g=>tube(g,[[-.30,camY+.047,-.004],[-.28,camY+.055,-.004],[.28,camY+.055,-.004],[.30,camY+.047,-.004]],.0035,M.steel,40),'valve_timing_gear_camshaft',{number:'11421265376',source:'valves',direction:[0,.65,0]});
 const front=.365,cam=[front,camY,0],crank=[front,0,0],aux=[front,.073,-.085];
 part(old('timing'),'127-tooth M20 timing belt',root,'m20-timing',g=>{
  const path=new CatmullRomCurve3([[front,camY+.066,0],[front,camY+.035,.058],[front,.148,.098],[front,.03,.036],[front,-.036,0],[front,.02,-.036],[front,.022,-.105],[front,.073,-.141],[front,.13,-.100],[front,camY+.04,-.054]].map(p=>new Vector3(...p)),true,'centripetal');
  const s=new Shape();s.moveTo(-.01,-.0017);s.lineTo(.01,-.0017);s.lineTo(.01,.0017);s.lineTo(-.01,.0017);s.closePath();
  g.add(new Mesh(new ExtrudeGeometry(s,{extrudePath:path,steps:254,bevelEnabled:false}),M.rubber));
  const frames=path.computeFrenetFrames(127,true);
  for(let i=0;i<127;i++){const p=path.getPointAt(i/127),frame=new Matrix4().makeBasis(frames.normals[i],frames.binormals[i],frames.tangents[i]);p.addScaledVector(frames.binormals[i],.003);const tooth=box(g,[.019,.003,.0035],p.toArray(),M.rubber,.0004);tooth.quaternion.setFromRotationMatrix(frame);}
 },'timing_and_valve_train_tooth_belt',{number:'11311713361',source:'engine',direction:[.5,.15,0]});
 for(const [key,master,name,material]of[['upper','TimingUpperCover','Upper timing-belt cover',M.alloy],['lower','TimingLowerCover','Lower timing-belt cover',M.plastic]])part(key==='upper'?'e30cooling:timing-cover':newId('timing-cover-lower'),name,root,'m20-timing',g=>native(g,master,material,[0,0,0],[0,0,0],key==='lower'),'timing_and_valve_train_tooth_belt',{internal:false,engine:'cover',direction:[.65,0,key==='upper'?.1:-.1]});
 for(const [i,y,z]of[[1,.152,-.055],[2,.152,.055],[3,.306,.038]])part('e30cooling:cover-bolt-'+i,'Upper timing-cover retaining bolt '+i,'e30cooling:timing-cover','m20-timing',g=>bolt(g,[.389,y,z],[1,0,0],.006,.022,.010),'timing_and_valve_train_tooth_belt',{internal:false,direction:[.75,.03,z]});
 for(const [key,name,r,count,at,number]of[['cam','Camshaft',.063,42,cam,'11311714988'],['crank','Crankshaft',.0315,21,crank,'11211284940'],['intermediate','Intermediate shaft',.055,36,aux,'11311717398']])part(newId('timing-gear-'+key),name+' toothed drive wheel',root,'m20-timing',g=>gear(g,r,.019,count,at),'timing_and_valve_train_tooth_belt',{number,source:'engine',direction:[.4,.15,key==='intermediate'?-.2:.2]});
 part(newId('intermediate-shaft'),'Intermediate shaft and oil-pump drive',root,'m20-timing',g=>{cylinder(g,.014,.60,[.048,.073,-.085],M.machined,'x',28);gear(g,.024,.026,13,[.1,.073,-.085]);},'timing_and_valve_train_tooth_belt',{number:'11351716095',source:'pump',direction:[.2,-.15,-.4]});
 part(newId('belt-tensioner'),'Timing-belt tensioner roller',root,'m20-timing',g=>{ring(g,.027,.009,.023,[front,.148,.069],M.machined,'x',48);box(g,[.007,.07,.035],[front-.018,.145,.068],M.steel,.007);},'timing_and_valve_train_tooth_belt',{number:'11311711154',internal:false,direction:[.5,.1,.25]});
 part(newId('tensioner-spring'),'Timing-belt tensioner spring',root,'m20-timing',g=>spring(g,[front-.018,.105,.060],.006,.035,7,.001),'timing_and_valve_train_tooth_belt',{number:'11311267746',direction:[.5,.15,.3]});
 part(old('intake'),'M20 intake plenum and six curved runners',head,'m20-head',g=>{
  const plenum=box(g,[.53,.092,.115],[0,d.deckHeight+.065,-.245],M.alloy,.034);plenum.rotation.x=-.18;
  for(let i=0;i<6;i++){const x=(2.5-i)*d.cylinderPitch;tube(g,[[x,d.deckHeight+.024,-.094],[x,d.deckHeight+.038,-.15],[x,d.deckHeight+.12,-.19],[x*.85,d.deckHeight+.10,-.237]],.0185,M.alloy,24);ring(g,.024,.016,.009,[x,d.deckHeight+.024,-.099],M.alloy,'z',32);}
 },'intake_manifold_system',{internal:false,direction:[0,.25,-.65]});
 part(old('exhaust'),'M20 paired three-into-one exhaust manifolds',head,'m20-head',g=>{
  for(const half of[0,1])for(let i=0;i<3;i++){const x=(2.5-i-half*3)*d.cylinderPitch,end=(half===0?.13:-.14);tube(g,[[x,d.deckHeight+.024,.098],[x,d.deckHeight+.02,.14],[x-.02,d.deckHeight-.018,.19],[end,d.deckHeight-.08,.20]],.017,M.dark,24);ring(g,.025,.017,.009,[x,d.deckHeight+.024,.099],M.dark,'z',32);}
 },'exhaust_manifold',{internal:false,direction:[0,.15,.65]});
 for(let i=0;i<6;i++)part(old('spark-plug-'+(i+1)),'Spark plug cylinder '+(i+1),head,'m20-head',g=>{
  const x=(2.5-i)*d.cylinderPitch;oriented(g,[x,d.deckHeight+.037,.09],[0,.22,1],f=>{cylinder(f,.006,.018,[0,-.008,0],M.steel,'y',24);cylinder(f,.0092,.006,[0,.004,0],M.machined,'y',6);cylinder(f,.005,.026,[0,.021,0],M.reservoir,'y',24);cylinder(f,.003,.012,[0,.04,0],M.machined,'y',16);});
 },'ignition_wiring',{internal:false,direction:[0,.3,.55]});
 part('e30assembly:engine-bay:ignition-leads','Six high-tension leads and fitted plug boots',head,'m20-head',g=>{
  for(let i=0;i<6;i++){
   const x=(2.5-i)*d.cylinderPitch,a=i*Math.PI/3,y=camY+Math.cos(a)*.033,z=Math.sin(a)*.033;
   tube(g,[[.464,y,z],[.485,y+.015,z+.025],[.36,d.deckHeight+.095,.14],[x+.025,d.deckHeight+.088,.14],[x,d.deckHeight+.046,.132]],.0043,M.rubber,36);
   oriented(g,[x,d.deckHeight+.046,.132],[0,.22,1],f=>cylinder(f,.008,.023,[0,.008,0],M.plastic,'y',24));
  }
 },'ignition_wiring',{internal:false,direction:[0,.5,.4]});
 part('e30cooling:drive-belt','Alternator and water-pump V-belt',root,'m20-timing',g=>{
  const local=p=>new Vector3(...p).sub(new Vector3(...datum)).applyAxisAngle(new Vector3(1,0,0),-angle);
  const wheels=[[[1.755,.457,0],.073],[[1.755,.548,.057],.062],[[1.755,.433,-.224],.034]].map(([p,r])=>[local(p),r]);
  const outline=Array.from({length:128},(_,i)=>{const a=i*Math.PI/64,y=Math.cos(a),z=Math.sin(a);const [p,r]=[...wheels].sort(([a,r],[b,s])=>(b.y-a.y)*y+(b.z-a.z)*z+s-r)[0];return[p.y+r*y,p.z+r*z];});
  const centre=outline.reduce((p,q)=>p.map((v,j)=>v+q[j]/outline.length),[0,0]);const s=new Shape(),hole=new Path();outline.forEach(([y,z],i)=>s[i?'lineTo':'moveTo'](z,y));s.closePath();[...outline].reverse().forEach(([y,z],i)=>hole[i?'lineTo':'moveTo'](z+(centre[1]-z)*.04,y+(centre[0]-y)*.04));hole.closePath();s.holes.push(hole);
  const geo=new ExtrudeGeometry(s,{depth:.01,bevelEnabled:false});geo.translate(0,0,-.005);geo.rotateY(-Math.PI/2);geo.translate(.455,0,0);g.add(new Mesh(geo,M.rubber));
 },'fan_belt',{internal:false,direction:[.9,.15,.1]});
 const pumpAt=[.13,-.102,-.025],pumpId=newId('oil-pump');
 const pumpFrame=(g,draw)=>{const f=new Group();f.position.fromArray(pumpAt);g.add(f);draw(f);};
 part(pumpId,'M20 two-gear oil-pump housing',root,'m20-oil',g=>pumpFrame(g,f=>native(f,'OilPumpHousing',M.alloy,[0,.027,0],[Math.PI,0,0])),'lubrication_system_oil_pump_with_drive',{number:'11411273081',source:'pump',direction:[0,-.35,-.3]});
 part(newId('oil-pump-cover'),'Oil-pump gear chamber cover',pumpId,'m20-oil',g=>pumpFrame(g,f=>native(f,'OilPumpCover',M.alloy,[0,-.004,0])),'lubrication_system_oil_pump_with_drive',{number:'11411273084',source:'pump',direction:[0,-.45,-.3]});
 for(const sign of[-1,1])part(newId('oil-pump-gear-'+sign),(sign===1?'Driven':'Drive')+' oil-pump gear',pumpId,'m20-oil',g=>pumpFrame(g,f=>{gear(f,.017,.024,10,[sign*.015,.012,0],'y');cylinder(f,.0065,sign===1?.030:.062,[sign*.015,.031,0],M.machined,'y',24);}), 'lubrication_system_oil_pump_with_drive',{candidates:/^Gear wheel$/,source:'pump',direction:[sign*.12,-.4,-.4]});
 part(newId('oil-pump-shaft'),'Oil-pump drive shaft',pumpId,'m20-oil',g=>tube(g,[[.115,-.065,-.025],[.115,.073,-.085]],.0055,M.machined,24),'lubrication_system_oil_pump_with_drive',{source:'pump',direction:[-.1,-.2,-.4]});
 part(newId('oil-strainer-cover'),'Oil-strainer bowl and pickup connection',pumpId,'m20-oil',g=>pumpFrame(g,f=>{native(f,'OilStrainerCup',M.alloy,[0,-.024,0]);tube(f,[[0,-.013,0],[.028,-.003,.006],[.036,.01,0]],.012,M.alloy,16);}), 'lubrication_system_oil_pump_with_drive',{candidates:/Protective COVER/i,source:'pump',direction:[0,-.5,-.25]});
 part(newId('oil-strainer-screen'),'Separate pickup strainer screen',pumpId,'m20-oil',g=>pumpFrame(g,f=>{ring(f,.041,.036,.002,[0,-.025,0],M.steel,'y',48);for(let i=-7;i<=7;i++){const z=i*.0045,len=Math.sqrt(Math.max(0,.036**2-z*z))*2;cylinder(f,.00045,len,[0,-.025,z],M.machined,'x',6);}}),'lubrication_system_oil_pump_with_drive',{number:'11411706896',source:'pump',direction:[0,-.58,-.25]});
 for(const [id,name,y,draw,number]of[
  ['relief-piston','Oil-pressure relief piston',.004,(f,y)=>cylinder(f,.006,.026,[.047,y,0],M.machined,'y',24),'11411265097'],
  ['relief-spring','Oil-pressure relief spring',.028,(f,y)=>spring(f,[.047,y,0],.005,.034,6,.001),'11411710796'],
  ['relief-washer','Pressure-relief spring washer',.063,(f,y)=>ring(f,.008,.003,.0012,[.047,y,0],M.steel,'y',24),'11411265098'],
  ['relief-plug','Pressure-relief retaining plug',.066,(f,y)=>cylinder(f,.007,.006,[.047,y,0],M.steel,'y',24),'11411280950'],
 ])part(newId(id),name,pumpId,'m20-oil',g=>pumpFrame(g,f=>draw(f,y)),'lubrication_system_oil_pump_with_drive',{number,source:'pump',direction:[.15,-.3,-.45-y*3]});
}

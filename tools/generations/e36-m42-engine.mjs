import {Group,Mesh,MeshStandardMaterial,Shape,Path,ExtrudeGeometry,Quaternion,Vector3} from 'three';
import {nativeCadLibrary} from '../geometry/native-cad-library.mjs';
import {box,cylinder,ring,tube,lathe,visualMaterials as M} from '../geometry/525i-visual-details.mjs';
import {boltGeometry,fastenerFrame,nutGeometry} from './e36-fasteners.mjs';
import {loft} from '../geometry/525i-fabrication.mjs';
import bayDefinition from '../../data/digital-twin/e36-compact-engine-bay.json' with {type:'json'};

const cad=nativeCadLibrary({receipt:'work/e36-compact/cad/m42.json',definition:'data/digital-twin/e36-318ti-dimensions.json',generator:'tools/generations/build-e36-m42-cad.py',document:'work/e36-compact/cad/m42.FCStd'});
const alloy=new MeshStandardMaterial({name:'M42 Cast aluminium',color:0x989fa2,metalness:.67,roughness:.47});
const iron=new MeshStandardMaterial({name:'M42 Cast iron',color:0x454b4e,metalness:.55,roughness:.62});
const black=new MeshStandardMaterial({name:'M42 Black cam cover',color:0x252b2e,metalness:.32,roughness:.43});
const datum=[1.02,.329+(1.02-.738)*(.026/.780),0],incline=Math.PI/6,pitch=.091,centres=[.1365,.0455,-.0455,-.1365];
const installedRotation=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),Math.atan(.026/.780)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),incline));
export const m42InstalledPoint=point=>new Vector3(...point).applyQuaternion(installedRotation).add(new Vector3(...datum)).toArray();
const enginePoint=point=>new Vector3(...point).sub(new Vector3(...datum)).applyQuaternion(installedRotation.clone().invert()).toArray();
export function m42InstalledFrame(){const frame=new Group();frame.position.fromArray(datum);frame.quaternion.copy(installedRotation);return frame;}
const id=key=>'m42:'+key;
const native=(g,key,material,at=[0,0,0],rotation=[0,0,0])=>{const mesh=cad.part(g,key,material);mesh.position.fromArray(at);mesh.rotation.set(...rotation);return mesh;};
const gear=(g,r,width,teeth,at)=>{
 const shape=new Shape();for(let i=0;i<teeth*4;i++){const a=i*Math.PI*2/(teeth*4),rr=i%4===1||i%4===2?r:r*.88;const p=[Math.cos(a)*rr,Math.sin(a)*rr];i?shape.lineTo(...p):shape.moveTo(...p);}shape.closePath();
 const hole=new Path();hole.absarc(0,0,r*.26,0,Math.PI*2,true);shape.holes.push(hole);
 const geometry=new ExtrudeGeometry(shape,{depth:width,bevelEnabled:true,bevelSegments:1,bevelSize:.0003,bevelThickness:.0003});geometry.rotateY(Math.PI/2);geometry.translate(...at);g.add(new Mesh(geometry,M.steel));
};
const spring=(g,at,r,h,wire,turns=6)=>tube(g,Array.from({length:97},(_,i)=>{const t=i/96,a=t*Math.PI*2*turns;return[at[0]+r*Math.cos(a),at[1]+h*t,at[2]+r*Math.sin(a)];}),wire,M.steel,128);
export function buildM42Engine(add,scope){
 const root=scope('m42-engine','M42B18 four-cylinder engine',['engine','engine-bay','m42-engine']);
 const numbers={'water-pump':'11510393338','water-pump-seal':'11511714519','thermostat-housing':'11531721966',thermostat:'11537511083','thermostat-seal':'11531721218','thermostat-gasket':'11531721172'};
 const part=(key,name,parent,section,draw,page,options={})=>add(id(key),name,parent?.startsWith('m42:')?parent:root,['engine','engine-bay','m42-engine','m42-'+section],g=>{const f=new Group();f.position.fromArray(datum);f.quaternion.copy(installedRotation);g.add(f);draw(f);},{page,internal:true,direction:[.1,.4,.25],number:numbers[key],...options});
 const bolt=(key,name,parent,section,at,axis,d,length,af,page,options={})=>part(key,name,parent,section,g=>boltGeometry(fastenerFrame(g,at,axis),M,{diameter:d,length,af,headHeight:d*.65}),page,options);
 part('block','M42B18 iron cylinder block · four 84 mm bores',null,'short-block',g=>native(g,'CylinderBlock',iron),'engine_block_mounting_parts',{internal:false,engine:'section'});
 part('cylinder-head','M42 16-valve twin-cam cylinder head',null,'head',g=>native(g,'CylinderHead',alloy),'cylinder_head_attached_parts',{engine:'section',internal:false});
 part('head-gasket','Four-cylinder head gasket',id('cylinder-head'),'head',g=>{
  const s=new Shape();s.moveTo(-.244,-.118);s.lineTo(.244,-.118);s.lineTo(.244,.118);s.lineTo(-.244,.118);s.closePath();
  for(const x of centres){const h=new Path();h.absarc(x,0,.0425,0,Math.PI*2,true);s.holes.push(h);}const geometry=new ExtrudeGeometry(s,{depth:.0017,bevelEnabled:false});geometry.rotateX(-Math.PI/2);geometry.translate(0,.2203,0);g.add(new Mesh(geometry,M.steel));
 },'cylinder_head_attached_parts',{direction:[0,.25,-.35]});
 part('valve-cover','M42 ribbed aluminium cam cover and spark-plug wells',null,'head',g=>native(g,'ValveCover',alloy),'cylinder_head_cover',{internal:false,engine:'cover',direction:[0,.85,0]});
 part('ignition-lead-cover','M42 removable ignition-lead cover',id('valve-cover'),'head',g=>{
  box(g,[.38,.012,.069],[.012,.393,0],black,.007);
  for(const z of [-.026,-.014,.014,.026])box(g,[.35,.002,.002],[.012,.400,z],alloy,.0005);
 },'cylinder_head_cover',{internal:false,direction:[0,.95,0]});
 part('cover-gasket','Cam-cover perimeter gasket',id('valve-cover'),'head',g=>tube(g,[[-.246,.337,-.119],[.246,.337,-.119],[.246,.337,.119],[-.246,.337,.119],[-.246,.337,-.119]],.0028,M.rubber),'cylinder_head_cover',{direction:[0,.95,-.25]});
 for(const x of centres)part('plug-well-seal-'+centres.indexOf(x),'Spark-plug well seal',id('valve-cover'),'head',g=>ring(g,.021,.017,.003,[x,.337,0],M.rubber,'y',32),'cylinder_head_cover');
 for(let i=0;i<10;i++){
  const x=(2-Math.floor(i/2))*pitch,z=i%2?-.077:.077;
  bolt('head-bolt-'+(i+1),'Cylinder-head bolt '+(i+1),id('cylinder-head'),'head',[x,.290,z],'y',.010,.110,.016,'cylinder_head_attached_parts',{direction:[0,.7,z>0?.4:-.4]});
  part('head-washer-'+(i+1),'Cylinder-head bolt washer '+(i+1),id('cylinder-head'),'head',g=>ring(g,.011,.0053,.002,[x,.289,z],M.steel,'y',24),'cylinder_head_attached_parts');
 }
 for(let i=0;i<12;i++){
  const x=-.215+(i%6)*.086,z=i<6?-.113:.113;
  bolt('cover-bolt-'+(i+1),'Cam-cover shoulder screw '+(i+1),id('valve-cover'),'head',[x,.349,z],'y',.006,.025,.010,'cylinder_head_cover',{internal:false});
  part('cover-grommet-'+(i+1),'Cam-cover rubber sealing washer '+(i+1),id('valve-cover'),'head',g=>ring(g,.0085,.0032,.006,[x,.345,z],M.rubber,'y',24),'cylinder_head_cover',{internal:false});
 }
 part('crankshaft','M42 forged-steel crankshaft · 81 mm stroke',id('block'),'short-block',g=>{
  cylinder(g,.022,.502,[0,0,0],M.steel,'x',48);
  for(let i=0;i<5;i++)cylinder(g,.030,.024,[(2-i)*pitch,0,0],M.machined,'x',40);
  for(let i=0;i<4;i++){
   const a=i===0||i===3?0:Math.PI,yy=.0405*Math.cos(a),zz=.0405*Math.sin(a),x=centres[i];
   cylinder(g,.024,.027,[x,yy,zz],M.machined,'x',36);
   for(const s of [-1,1]){const web=box(g,[.018,.096,.059],[x+s*.024,yy*.24,zz*.24],M.steel,.012);web.rotation.x=a;cylinder(g,.034,.018,[x+s*.024,-yy*.5,-zz*.5],M.steel,'x',32);}
  }
  cylinder(g,.022,.058,[.280,0,0],M.machined,'x',40);ring(g,.050,.020,.019,[-.259,0,0],M.steel,'x',40);
 },'crankshaft_with_bearing_shells',{direction:[0,-.55,.3]});
 for(let i=0;i<5;i++){
  const x=(2-i)*pitch,parent=id('main-cap-'+(i+1));
  part('main-cap-'+(i+1),'Main bearing cap '+(i+1),id('block'),'short-block',g=>native(g,'MainBearingCap',iron,[x,0,0],[0,Math.PI/2,0]),'engine_block_mounting_parts',{direction:[0,-.3,.3]});
  for(const s of [-1,1]){
   part('main-shell-'+(i+1)+'-'+s,(s<0?'Lower':'Upper')+' main bearing shell '+(i+1),parent,'short-block',g=>{const f=lathe(g,[[.030,0],[.032,0],[.032,.024],[.030,.024],[.030,0]],M.machined,'x',40,0,Math.PI);f.position.set(x-.012,0,0);if(s<0)f.rotation.x=Math.PI;},'crankshaft_with_bearing_shells');
   bolt('main-bolt-'+(i+1)+'-'+s,'Main-bearing cap bolt',parent,'short-block',[x,-.038,s*.042],[0,-1,0],.010,.060,.017,'engine_block_mounting_parts',{direction:[0,-.5,s*.3]});
  }
 }
 for(let i=0;i<4;i++){
  const x=centres[i],cy=i===0||i===3?.0405:-.0405,py=cy+.140,parent=id('piston-'+(i+1));
  part('piston-'+(i+1),'M42 standard-bore piston '+(i+1),id('block'),'short-block',g=>native(g,'Piston',alloy,[x,py,0],[0,Math.PI/2,0]),'crankshaft_pistons',{direction:[0,.55,.35]});
  part('rod-'+(i+1),'Connecting rod '+(i+1)+' · 140 mm centres',parent,'short-block',g=>native(g,'ConnectingRod',M.steel,[x,cy,0],[0,Math.PI/2,0]),'crankshaft_connecting_rod');
  part('rod-cap-'+(i+1),'Connecting-rod cap '+(i+1),id('rod-'+(i+1)),'short-block',g=>native(g,'RodCap',M.steel,[x,cy,0],[0,Math.PI/2,0]),'crankshaft_connecting_rod',{direction:[0,-.35,.3]});
  part('piston-pin-'+(i+1),'22 mm hollow piston pin '+(i+1),parent,'short-block',g=>ring(g,.011,.0065,.071,[x,py,0],M.machined,'x',40),'crankshaft_pistons');
  for(const s of [-1,1]){
   part('pin-clip-'+(i+1)+'-'+s,'Piston-pin retaining clip',parent,'short-block',g=>{const f=lathe(g,[[.0118,0],[.0105,0],[.0105,.001],[.0118,.001]],M.steel,'x',40,.12,Math.PI*2-.24);f.position.set(x+s*.037,py,0);},'crankshaft_pistons');
   bolt('rod-bolt-'+(i+1)+'-'+s,'Connecting-rod bolt',id('rod-cap-'+(i+1)),'short-block',[x,cy-.014,s*.024],[0,-1,0],.009,.047,.013,'crankshaft_connecting_rod',{direction:[0,-.5,s*.4]});
  }
  for(const [j,y,w]of [[1,.0215,.0015],[2,.0165,.0015],[3,.0095,.003]])part('piston-ring-'+(i+1)+'-'+j,['','Top compression','Second compression','Oil-control'][j]+' piston ring, cylinder '+(i+1),parent,'short-block',g=>{const f=lathe(g,[[.042,-w/2],[.0405,-w/2],[.0405,w/2],[.042,w/2]],M.machined,'y',48,.01,Math.PI*2-.02);f.position.set(x,py+y,0);},'crankshaft_pistons',{direction:[0,.6+j*.08,(j-2)*.25]});
 }
 for(const [side,s]of [['intake',-1],['exhaust',1]]){
  const z=s*.045,cam=id('camshaft-'+side);
  part('camshaft-'+side,side+' camshaft',id('cylinder-head'),'head',g=>{
   cylinder(g,.012,.471,[0,.315,z],M.steel,'x',40);
   for(let i=0;i<5;i++)cylinder(g,.014,.014,[(2-i)*pitch,.315,z],M.machined,'x',36);
   for(const x of centres)for(const dx of [-.019,.019]){const lobe=cylinder(g,.018,.014,[x+dx,.318,z],M.machined,'x',36);lobe.scale.y=1.17;}
  },'valve_timing_gear_camshaft',{direction:[0,.65,s*.45]});
  for(let i=0;i<5;i++){
   const x=(2-i)*pitch,cap=id('cam-cap-'+side+'-'+(i+1));
   part('cam-cap-'+side+'-'+(i+1),side+' camshaft bearing cap '+(i+1),id('cylinder-head'),'head',g=>{ring(g,.023,.014,.014,[x,.315,z],alloy,'x',40);for(const ss of [-1,1])box(g,[.014,.008,.012],[x,.312,z+ss*.023],alloy,.002);},'valve_timing_gear_camshaft');
   for(const ss of [-1,1])bolt('cam-cap-bolt-'+side+'-'+i+'-'+ss,'Cam-bearing cap screw',cap,'head',[x,.323,z+ss*.023],'y',.006,.025,.010,'valve_timing_gear_camshaft');
  }
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){
   const x=centres[i]+(j?-.019:.019),z=s*.028,key=side+'-'+(i+1)+'-'+(j+1),v=id('valve-'+key);
   part('valve-'+key,side+' valve '+key+' · '+(s<0?'33':'30.5')+' mm',id('cylinder-head'),'head',g=>native(g,s<0?'IntakeValve':'ExhaustValve',M.machined,[x,.230,z]),'valve_timing_gear_camshaft',{direction:[0,.5,s*.55]});
   part('valve-guide-'+key,'Valve guide '+key,v,'head',g=>ring(g,.006,.0035,.027,[x,.263,z],alloy,'y',32),'valve_timing_gear_camshaft');
   part('stem-seal-'+key,'Valve-stem oil seal '+key,v,'head',g=>ring(g,.0065,.0035,.008,[x,.279,z],M.rubber,'y',28),'valve_timing_gear_camshaft');
   part('valve-spring-'+key,'Valve spring '+key,v,'head',g=>spring(g,[x,.265,z],.012,.038,.0018),'valve_timing_gear_camshaft',{direction:[0,.6,s*.65]});
   part('spring-seat-'+key,'Valve spring lower seat '+key,v,'head',g=>ring(g,.014,.005,.002,[x,.263,z],M.steel,'y',28),'valve_timing_gear_camshaft');
   part('spring-retainer-'+key,'Valve spring retainer '+key,v,'head',g=>ring(g,.014,.0035,.003,[x,.305,z],M.steel,'y',28),'valve_timing_gear_camshaft');
   part('collets-'+key,'Split valve collets '+key,v,'head',g=>ring(g,.005,.0034,.004,[x,.310,z],M.machined,'y',24),'valve_timing_gear_camshaft');
   part('tappet-'+key,'Hydraulic bucket tappet '+key,id('cylinder-head'),'head',g=>{ring(g,.015,.012,.014,[x,.315,z],M.machined,'y',32);cylinder(g,.015,.003,[x,.323,z],M.machined,'y',32);},'valve_timing_gear_camshaft');
  }
 }
 part('timing-cover','M42 timing case and integrated oil-pump front cover',null,'timing',g=>native(g,'TimingCover',alloy),'timing_case',{engine:'cover',internal:false,direction:[.65,0,0]});
 for(const [key,y,z,r,teeth]of [['crank',0,0,.032,18],['intake',.315,-.045,.056,36],['exhaust',.315,.045,.056,36]]){
  part('sprocket-'+key,key+' timing-chain sprocket',null,'timing',g=>gear(g,r,.012,teeth,[.239,y,z]),'timing_gear_timing_chain_top',{direction:[.55,.1,z<0?-.3:.3]});
  bolt('sprocket-bolt-'+key,key+' sprocket central screw',id('sprocket-'+key),'timing',[.252,y,z],'x',key==='crank'?.016:.010,.040,key==='crank'?.022:.017,'timing_gear_timing_chain_top');
 }
 const chainPoints=[[.245,-.015,-.033],[.245,.265,-.101],[.245,.353,-.089],[.245,.372,0],[.245,.353,.089],[.245,.265,.101],[.245,-.015,.033],[.245,-.032,0],[.245,-.015,-.033]];
 part('timing-chain','Duplex timing chain',null,'timing',g=>{
  for(const offset of [-.004,.004])tube(g,chainPoints.map(p=>[p[0]+offset,p[1],p[2]]),.004,M.steel,180);
  for(let i=0;i<62;i++){const t=i/61,y=.005+t*.268,z=-.034-t*.065;ring(g,.0045,.002,.010,[.245,y,z],M.machined,'x',12);}
 },'timing_gear_timing_chain_top',{direction:[.72,0,.2]});
 for(const [key,s]of [['guide',-1],['tensioner',1]])part('chain-'+key,'Timing-chain '+key+' rail',null,'timing',g=>tube(g,[[.245,.015,s*.042],[.245,.10,s*.061],[.245,.20,s*.084],[.245,.275,s*.097]],.008,M.plastic,40),'timing_gear_timing_chain_top',{direction:[.5,0,s*.4]});
 part('chain-tensioner-plunger','Hydraulic timing-chain tensioner and threaded cap',null,'timing',g=>{cylinder(g,.011,.058,[.226,.135,.137],alloy,'z',32);cylinder(g,.015,.011,[.226,.135,.171],M.machined,'z',6);},'timing_gear_timing_chain_top');
 part('upper-sump','M42 upper oil sump',null,'oil',g=>native(g,'UpperSump',alloy),'oil_pan_oil_level_indicator',{engine:'cover',internal:false,direction:[0,-.45,0]});
 part('lower-sump','M42 removable lower sump',id('upper-sump'),'oil',g=>native(g,'LowerSump',alloy),'oil_pan_oil_level_indicator',{engine:'cover',internal:false,direction:[0,-.65,0]});
 for(let i=0;i<16;i++)bolt('sump-bolt-'+(i+1),'Lower sump M6 screw '+(i+1),id('lower-sump'),'oil',[-.217+(i%8)*.034,-.132,i<8?-.115:.115],[0,-1,0],.006,.020,.010,'oil_pan_oil_level_indicator',{internal:false,direction:[0,-.8,0]});
 part('drain-plug','Engine oil drain plug',id('lower-sump'),'oil',g=>{cylinder(g,.006,.015,[-.10,-.154,-.124],M.machined,'z',24);cylinder(g,.0098,.008,[-.10,-.154,-.135],M.machined,'z',6);},'oil_pan_oil_level_indicator',{internal:false,direction:[0,-.45,-.5]});
 part('oil-pickup','Oil pickup tube and strainer',id('upper-sump'),'oil',g=>{tube(g,[[.24,-.025,0],[.16,-.07,0],[-.06,-.110,0],[-.10,-.143,0]],.010,alloy);ring(g,.038,.034,.012,[-.10,-.150,0],M.steel,'y',40);},'lubrication_system_oil_pump_with_drive');
 part('oil-pump-rotor','Crank-driven oil-pump gerotor',null,'oil',g=>{gear(g,.039,.013,9,[.246,0,0]);ring(g,.048,.040,.018,[.246,0,0],M.machined,'x',48);},'lubrication_system_oil_pump_with_drive');
 for(let i=0;i<4;i++){
  const x=centres[i];
  part('intake-runner-'+(i+1),'DISA intake runner '+(i+1),null,'head',g=>tube(g,[[x,.253,-.115],[x,.29,-.22],[x+.02,.34,-.27],[x+.10,.36,-.20]],.022,alloy),'intake_manifold_system',{internal:false,direction:[0,.2,-.55]});
  part('exhaust-primary-'+(i+1),'Exhaust primary '+(i+1),null,'head',g=>tube(g,[[x,.25,.115],[x,.20,.22],[x-.12,.04,.27],[-.20,-.04,.28]],.018,M.steel),'exhaust_manifold',{internal:false,direction:[0,0,.65]});
  part('spark-plug-'+(i+1),'Spark plug cylinder '+(i+1),id('cylinder-head'),'head',g=>{cylinder(g,.006,.024,[x,.275,0],M.machined,'y',24);cylinder(g,.009,.011,[x,.293,0],M.machined,'y',6);cylinder(g,.005,.034,[x,.315,0],M.ceramic||alloy,'y',24);},'ignition_coil_spark_plug',{direction:[0,.75,0]});
  part('ignition-lead-'+(i+1),'Ignition lead and spark-plug boot '+(i+1),null,'head',g=>{
   cylinder(g,.010,.048,[x,.361,0],M.rubber,'y',24);
   tube(g,[[x,.390,0],[x,.400,.015],[.18+i*.006,.40,.018],enginePoint([1.24+i*.004,.71,.245]),enginePoint(bayDefinition.ignitionCoil.outlets[i])],.0038,M.rubber,48);
  },'ignition_coil_spark_plug',{internal:false,direction:[0,.85,.15]});
  part('fuel-injector-'+(i+1),'Fuel injector '+(i+1),null,'head',g=>{cylinder(g,.007,.052,[x,.305,-.155],M.plastic,'y',24);ring(g,.009,.006,.004,[x,.330,-.155],M.rubber,'y',24);},'injection_tube',{internal:false});
  for(const s of [-1,1])bolt('exhaust-nut-'+i+'-'+s,'Exhaust manifold M8 nut',id('exhaust-primary-'+(i+1)),'head',[x+s*.027,.254,.119],'z',.008,.014,.013,'exhaust_manifold',{internal:false});
 }
 part('disa-plenum','M42 upper dual-length intake casting and DISA actuator',null,'head',g=>{
  const path=[[.21,.367,-.245],[.10,.367,-.270],[-.11,.367,-.270],[-.19,.367,-.243],[-.215,.367,-.183],[-.18,.367,-.133],[-.09,.367,-.125],[.09,.367,-.125]];
  loft(g,path.map(p=>[p,.047,.040]),alloy,{sides:32,roundness:.72});
  for(let i=0;i<6;i++)box(g,[.11,.003,.003],[-.115,.409,-.25+i*.010],alloy,.0005);
  for(const x of [-.18,.16])ring(g,.011,.004,.006,[x,.410,-.207],M.machined,'y',24);
  box(g,[.077,.020,.060],[.15,.415,-.212],alloy,.006);
  cylinder(g,.035,.033,[.185,.375,-.258],M.plastic,'z',40);
  tube(g,[[.19,.385,-.27],[.21,.32,-.23],[.21,.26,-.19]],.003,M.rubber);
 },'intake_manifold_system',{internal:false,direction:[0,.35,-.70]});
 part('throttle','Throttle body and cable quadrant',null,'head',g=>{ring(g,.036,.029,.065,[.22,.370,-.215],alloy,'x',48);ring(g,.024,.009,.009,[.22,.390,-.255],M.plastic,'z',32);},'throttle_housing_assy',{internal:false});
 part('fuel-rail','Fuel rail with regulator and return pipe',null,'head',g=>{cylinder(g,.009,.36,[0,.342,-.155],M.steel,'x',32);cylinder(g,.022,.030,[-.19,.345,-.155],M.steel,'y',32);},'injection_tube',{internal:false});
 part('oil-filter-housing','M42 cartridge oil-filter housing',null,'oil',g=>{ring(g,.047,.043,.149,[.135,.15,-.155],alloy,'y',48);box(g,[.060,.070,.018],[.135,.12,-.116],alloy,.006);},'lubrication_system_oil_filter',{internal:false,direction:[0,.3,-.5]});
 part('oil-filter-cap','M42 plastic oil-filter cover',id('oil-filter-housing'),'oil',g=>{cylinder(g,.049,.017,[.135,.233,-.155],M.plastic,'y',48);cylinder(g,.016,.009,[.135,.246,-.155],M.plastic,'y',6);},'lubrication_system_oil_filter',{internal:false,direction:[0,.8,-.3]});
 part('oil-filter-element','M42 replaceable oil-filter cartridge',id('oil-filter-housing'),'oil',g=>{
  for(const y of [.103,.213])ring(g,.039,.016,.005,[.135,y,-.155],M.plastic,'y',48);
  for(let i=0;i<56;i++){const a=i*Math.PI*2/56;const pleat=box(g,[.011,.106,.0012],[.135+Math.cos(a)*.033,.158,-.155+Math.sin(a)*.033],M.filter,.0004);pleat.rotation.y=-a;}
 },'lubrication_system_oil_filter',{direction:[0,.65,-.3]});
 part('oil-filter-seal','Oil-filter cover O-ring · 91×4 mm',id('oil-filter-cap'),'oil',g=>ring(g,.0475,.0435,.004,[.135,.224,-.155],M.rubber,'y',64),'lubrication_system_oil_filter',{direction:[0,.9,-.3]});
 part('drain-washer','Oil drain sealing washer',id('drain-plug'),'oil',g=>ring(g,.009,.0062,.0015,[-.10,-.154,-.129],M.copper||M.machined,'z',40),'oil_pan_oil_level_indicator',{internal:false,direction:[0,-.45,-.5]});
 part('oil-filler-cap','Oil filler cap',id('valve-cover'),'head',g=>{cylinder(g,.029,.014,[-.14,.397,-.070],M.plastic,'y',40);box(g,[.046,.008,.014],[-.14,.407,-.070],M.plastic,.003);},'cylinder_head_cover',{internal:false,direction:[0,1.0,0]});
 for(const [key,at,r]of [['crank',[.286,0,0],.078],['water-pump',[.348,.155,0],.060],['alternator',[.29,.09,-.16],.044],['steering',[.29,-.05,-.18],.052],['tensioner',[.29,.04,-.09],.033]])part('pulley-'+key,key+' multi-rib pulley',null,'timing',g=>{ring(g,r,.012,.024,at,M.steel,'x',48);for(let i=0;i<6;i++)ring(g,r+.001,r-.002,.0018,[at[0]-.010+i*.004,at[1],at[2]],M.machined,'x',48);},'belt_drive_water_pump_alternator',{internal:false,direction:[.65,0,0]});
 part('accessory-belt','Poly-V accessory drive belt',null,'timing',g=>tube(g,[[.30,-.065,-.07],[.30,-.055,.073],[.30,.197,.047],[.30,.209,-.040],[.30,.125,-.19],[.30,.04,-.207],[.30,-.094,-.20],[.30,-.065,-.07]],.005,M.rubber,150),'belt_drive_water_pump_alternator',{internal:false,direction:[.8,0,0]});
 part('water-pump','M42 water-pump housing and shaft',null,'timing',g=>{
  const flange=new Shape(),ears=Array.from({length:4},(_,i)=>{const a=i*Math.PI/2+.4;return {y:Math.cos(a)*.051,z:Math.sin(a)*.044,r:i===3?.012:.010};});
  for(let i=0;i<=160;i++){
   const a=i*Math.PI*2/160,dy=Math.sin(a),dz=-Math.cos(a);
   let r=.039;
   for(const ear of ears){const along=dy*ear.y+dz*ear.z,across=dy*ear.z-dz*ear.y;if(Math.abs(across)<ear.r)r=Math.max(r,along+Math.sqrt(ear.r*ear.r-across*across));}
   i?flange.lineTo(-dz*r,dy*r):flange.moveTo(-dz*r,dy*r);
  }
  flange.closePath();
  for(const [i,ear]of ears.entries()){const bore=new Path();bore.absarc(-ear.z,ear.y,i===3?.0043:.0033,0,Math.PI*2,true);flange.holes.push(bore);}
  for(const a of [0,Math.PI]){const hole=new Path();hole.absarc(.034*Math.cos(a),.034*Math.sin(a),.0025,0,Math.PI*2,true);flange.holes.push(hole);}
  const profile=new ExtrudeGeometry(flange,{depth:.009,bevelEnabled:true,bevelSize:.001,bevelThickness:.001,bevelSegments:2});profile.rotateY(Math.PI/2);profile.translate(.251,.155,0);g.add(new Mesh(profile,alloy));
  const bearing=lathe(g,[[.029,0],[.031,.006],[.029,.014],[.025,.035],[.018,.044],[.012,.044],[.012,0]],alloy,'x',48);bearing.position.set(.259,.155,0);
  cylinder(g,.010,.078,[.312,.155,0],M.machined,'x',32);
  ring(g,.027,.009,.008,[.348,.155,0],M.steel,'x',48);
  for(let i=0;i<4;i++){const a=i*Math.PI/2;ring(g,.004,.003,.008,[.348,.155+Math.cos(a)*.020,Math.sin(a)*.020],M.machined,'x',24);}
 },'water_pump_thermostat',{internal:false,direction:[.75,.15,.2]});
 part('water-pump-impeller','Water-pump impeller',id('water-pump'),'timing',g=>{cylinder(g,.036,.006,[.240,.155,0],M.steel,'x',40);for(let i=0;i<8;i++){const a=i*Math.PI/4;const f=box(g,[.012,.019,.005],[.236,.155+Math.cos(a)*.022,Math.sin(a)*.022],M.steel,.001);f.rotation.x=a;}},'water_pump_thermostat');
 part('water-pump-seal','Water-pump O-ring · 58×5 mm',id('water-pump'),'timing',g=>ring(g,.0315,.0265,.005,[.249,.155,0],M.rubber,'x',56),'water_pump_thermostat');
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2+.4,y=.155+Math.cos(a)*.051,z=Math.sin(a)*.044;
  bolt('water-pump-bolt-'+(i+1),'Water-pump '+(i===3?'M8×80':'M6×20')+' screw '+(i+1),id('water-pump'),'timing',[.270,y,z],'x',i===3?.008:.006,i===3?.080:.020,i===3?.013:.010,'water_pump_thermostat',{internal:false,direction:[.8,0,0]});
  const aa=i*Math.PI/2;
  bolt('pump-pulley-bolt-'+(i+1),'Water-pump pulley screw '+(i+1),id('pulley-water-pump'),'timing',[.363,.155+Math.cos(aa)*.032,Math.sin(aa)*.032],'x',.006,.012,.010,'belt_drive_water_pump_alternator',{internal:false,direction:[.9,0,0]});
 }
 part('thermostat-housing','M42 thermostat outlet housing',null,'timing',g=>{ring(g,.038,.029,.045,[.26,.245,.057],alloy,'x',40);tube(g,[[.29,.245,.057],[.32,.245,.10],[.33,.24,.16]],.017,alloy);},'water_pump_thermostat',{internal:false});
 part('thermostat','M42 thermostat · catalog 92 °C',id('thermostat-housing'),'timing',g=>{ring(g,.030,.022,.003,[.247,.245,.057],M.machined,'x',48);cylinder(g,.010,.045,[.23,.245,.057],M.steel,'x',32);for(let i=0;i<5;i++)ring(g,.015,.013,.002,[.216+i*.006,.245,.057],M.steel,'x',32);},'water_pump_thermostat',{direction:[.8,.2,.2]});
 part('thermostat-seal','Thermostat O-ring · 60×3 mm',id('thermostat-housing'),'timing',g=>ring(g,.0315,.0285,.003,[.247,.245,.057],M.rubber,'x',56),'water_pump_thermostat');
 part('thermostat-gasket','Thermostat housing paper gasket',id('thermostat-housing'),'timing',g=>ring(g,.040,.031,.0008,[.249,.245,.057],M.rubber,'x',48),'water_pump_thermostat');
 for(let i=0;i<4;i++){const a=i*Math.PI/2+.7;bolt('thermostat-bolt-'+(i+1),'Thermostat housing M6×30 screw '+(i+1),id('thermostat-housing'),'timing',[.288,.245+Math.cos(a)*.040,.057+Math.sin(a)*.040],'x',.006,.030,.010,'water_pump_thermostat',{internal:false,direction:[.85,0,0]});}
 part('alternator','Alternator with vented alloy end frames',null,'timing',g=>{cylinder(g,.062,.13,[.21,.09,-.16],alloy,'x',48);for(let i=0;i<15;i++){const a=i*Math.PI*2/15;box(g,[.05,.006,.011],[.26,.09+Math.cos(a)*.056,-.16+Math.sin(a)*.056],iron,.001);}},'alternator_individual_parts',{internal:false,direction:[.3,.05,-.7]});
 part('starter','Starter motor and solenoid',null,'short-block',g=>{cylinder(g,.043,.16,[-.18,.015,-.15],iron,'x',36);cylinder(g,.024,.10,[-.16,.066,-.15],M.steel,'x',32);},'starter_parts',{internal:false,direction:[-.3,0,-.6]});
 part('power-steering-pump','Power-steering vane pump and mounting bracket',null,'timing',g=>{cylinder(g,.046,.095,[.22,-.05,-.18],alloy,'x',40);box(g,[.12,.018,.11],[.20,-.10,-.16],alloy,.006);},'power_steering_pump',{internal:false});
 part('ac-compressor','Air-conditioning compressor with clutch and bracket',null,'timing',g=>{cylinder(g,.056,.17,[.15,-.095,.18],alloy,'x',40);ring(g,.052,.015,.028,[.249,-.095,.18],M.steel,'x',48);for(let i=0;i<5;i++)box(g,[.12,.005,.012],[.15,-.134+i*.019,.225],alloy,.001);},'air_conditioning_compressor',{internal:false});
 for(const [side,s]of [['left',-1],['right',1]]){
  part('engine-arm-'+side,side+' engine support arm',null,'short-block',g=>{tube(g,[[-.08,.04,s*.10],[-.05,-.02,s*.21],[.04,-.06,s*.29]],.019,alloy);box(g,[.12,.018,.09],[.04,-.06,s*.29],alloy,.009);},'engine_suspension',{internal:false,direction:[0,-.15,s*.65]});
  part('engine-mount-'+side,side+' rubber engine mounting',null,'short-block',g=>{cylinder(g,.043,.059,[.04,-.10,s*.29],M.rubber,'y',40);cylinder(g,.005,.10,[.04,-.10,s*.29],M.machined,'y',24);},'engine_suspension',{internal:false});
 }
 return root;
}

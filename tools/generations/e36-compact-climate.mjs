import {Group,Mesh,MeshStandardMaterial,Shape,Path,ExtrudeGeometry} from 'three';
import {box,cylinder,ring,tube,visualMaterials as M} from '../geometry/525i-visual-details.mjs';
import {boltGeometry,fastenerFrame} from './e36-fasteners.mjs';

const plastic=new MeshStandardMaterial({name:'Compact moulded HVAC housing',color:0x24292b,roughness:.72});
const foam=new MeshStandardMaterial({name:'Compact closed-cell duct seals',color:0x373b37,roughness:.98});
const paper=new MeshStandardMaterial({name:'Compact pleated cabin filter',color:0xb6b1a0,roughness:.95});
function frame(g,w,h,t,at,material=foam,depth=.007){
 const s=new Shape();s.moveTo(-w/2,-h/2);s.lineTo(w/2,-h/2);s.lineTo(w/2,h/2);s.lineTo(-w/2,h/2);s.closePath();
 const p=new Path();p.moveTo(-w/2+t,-h/2+t);p.lineTo(-w/2+t,h/2-t);p.lineTo(w/2-t,h/2-t);p.lineTo(w/2-t,-h/2+t);p.closePath();s.holes.push(p);
 const mesh=new Mesh(new ExtrudeGeometry(s,{depth,bevelEnabled:false}),material);mesh.position.fromArray(at);g.add(mesh);return mesh;
}
export function buildCompactClimate(add,scope){
 const root=scope('compact-climate','Compact heater and air-conditioning unit',['hvac','interior']);
 const part=(key,name,systems,draw,page,number,extra={})=>add('e36compacthvac:'+key,name,root,['hvac','interior',...systems],draw,{page,number,behindTrim:true,cabin:true,direction:[0,.25,.65],...extra});
 const screw=(key,at,axis=[0,1,0])=>part(key,'HVAC housing screw',['hvac-box'],g=>boltGeometry(fastenerFrame(g,at,axis),M,{diameter:.004,length:.014,af:.007}),'housing_parts_air_conditioning','46637659479');
 part('case-lower','Compact heater and evaporator lower housing',['hvac-box'],g=>{
  box(g,[.25,.005,.40],[.650,.393,0],plastic,.007);
  for(const s of [-1,1])box(g,[.25,.273,.005],[.65,.528,s*.198],plastic,.009);
  box(g,[.005,.273,.40],[.772,.528,0],plastic,.010);
  box(g,[.005,.215,.40],[.528,.500,0],plastic,.010);
  for(let i=0;i<7;i++)for(const s of [-1,1])box(g,[.005,.16,.006],[.552+i*.030,.502,s*.201],plastic,.001);
  tube(g,[[.69,.395,.1],[.70,.34,.12],[.70,.28,.12]],.006,M.rubber);
 },'housing_parts_air_conditioning','64118361923');
 part('case-upper','Compact distribution housing and heater-core cover',['hvac-box'],g=>{
  for(const s of [-1,1])box(g,[.23,.144,.005],[.65,.734,s*.198],plastic,.009);
  box(g,[.005,.145,.40],[.763,.734,0],plastic,.010);
  box(g,[.21,.005,.38],[.65,.804,0],plastic,.007);
  for(const s of [-1,1])box(g,[.010,.008,.40],[.65+s*.117,.661,0],plastic,.002);
 },'housing_parts_air_conditioning','64118361923');
 part('evaporator','Compact air-conditioning evaporator core',['hvac-box'],g=>{
  for(let i=0;i<39;i++)box(g,[.071,.214,.0015],[.710,.515,-.15+i*.0078],M.alloy,.0003);
  for(const y of [.414,.616])cylinder(g,.013,.318,[.710,y,0],M.alloy,'z',32);
  for(const z of [-.153,.153])tube(g,[[.710,.416,z],[.712,.616,z]],.007,M.alloy);
 },'evaporator_expansion_valve');
 part('heater-core','Compact heater matrix and two coolant sockets',['hvac-box'],g=>{
  for(let i=0;i<38;i++)box(g,[.029,.139,.0015],[.592,.562,-.135+i*.0073],M.alloy,.0003);
  for(const s of [-1,1])box(g,[.035,.148,.018],[.592,.562,s*.145],M.alloy,.004);
  for(const y of [.534,.587])ring(g,.011,.0087,.040,[.592,y,.175],M.alloy,'z',32);
 },'heater_radiator_air_conditioning');
 part('double-pipe','Compact heater double coolant pipe',['hvac-box'],g=>{
  for(const y of [.534,.587])tube(g,[[.592,y,.173],[.660,y,.215],[.74,y+.05,.215],[.81,y+.10,.16]],.0092,M.alloy);
 },'heater_radiator_air_conditioning','64118361921');
 for(const [end,points]of [['core',[[.592,.534,.177],[.592,.587,.177]]],['bulkhead',[[.81,.634,.16],[.81,.687,.16]]]])for(const [i,p]of points.entries())part('pipe-seal-'+end+'-'+i,'Heater coolant-pipe O-ring · '+end+' '+(i+1),['hvac-box'],g=>ring(g,.010145,.0083,.0028,p,M.rubber,end==='core'?'z':'x',32),'heater_radiator_air_conditioning','64118379131');
 part('pipe-connector','Double-pipe bulkhead connector',['hvac-box'],g=>{
  box(g,[.023,.094,.040],[.81,.661,.16],plastic,.006);for(const y of [.634,.687])ring(g,.013,.010,.040,[.81,y,.16],plastic,'x',32);
 },'heater_radiator_air_conditioning','64118391141');
 part('blend-flap','Heater temperature blend flap and shaft',['hvac-box'],g=>{
  box(g,[.10,.003,.33],[.622,.657,0],plastic,.003);cylinder(g,.004,.39,[.622,.657,0],M.steel,'z',24);
  box(g,[.10,.002,.33],[.622,.660,0],foam,.002);
 },'housing_parts_air_conditioning');
 part('blower','Compact twin-cage blower motor and fan wheels',['hvac-blower'],g=>{
  cylinder(g,.036,.121,[.828,.859,0],M.steel,'z',48);cylinder(g,.004,.332,[.828,.859,0],M.machined,'z',24);
  for(const s of [-1,1]){
   for(const z of [.09,.177])ring(g,.078,.033,.004,[.828,.859,s*z],plastic,'z',64);
   cylinder(g,.024,.007,[.828,.859,s*.178],plastic,'z',40);
   for(let i=0;i<34;i++){const a=i*Math.PI*2/34;const blade=box(g,[.013,.002,.087],[.828+Math.cos(a)*.071,.859+Math.sin(a)*.071,s*.134],plastic,.001);blade.rotation.z=a+.37;}
  }
 },'electric_parts_for_ac_unit','64118361913',{direction:[.12,.6,.3]});
 for(const [side,s]of [['left',-1],['right',1]]){
  part('blower-cover-'+side,side+' blower scroll cover',['hvac-blower'],g=>{
   const shell=ring(g,.085,.080,.099,[.828,.859,s*.134],plastic,'z',72);shell.scale.x=1.08;
   for(const z of [.084,.184])cylinder(g,.085,.003,[.828,.859,s*z],plastic,'z',64);
  },'housing_parts_air_conditioning',s<0?'64118361924':'64118361925',{direction:[.2,.55,s*.55]});
  part('microfilter-'+side,side+' fresh-air microfilter',['hvac-blower'],g=>{
   const f=new Group();f.position.set(.885,.853,s*.247);f.rotation.y=s*Math.PI/2;g.add(f);
   frame(f,.166,.166,.005,[0,0,0],plastic,.023);
   for(let i=0;i<28;i++){const pleat=box(f,[.0058,.153,.0012],[-.076+i*.0056,0,.012],paper,0);pleat.rotation.y=i%2?.55:-.55;}
  },'microfilter_microfilter_cover','64312339892',{direction:[.16,.4,s*.8]});
  part('filter-cap-'+side,side+' microfilter covering cap',['hvac-blower'],g=>{
   const f=new Group();f.position.set(.890,.853,s*.270);f.rotation.y=s*Math.PI/2;g.add(f);
   frame(f,.178,.178,.009,[0,0,0],plastic,.012);
   for(let i=0;i<8;i++)box(f,[.154,.003,.009],[0,-.07+i*.02,.009],plastic,.001);
  },'microfilter_microfilter_cover',s<0?'64118363277':'64118363278',{direction:[.16,.4,s*.9]});
  part('footwell-'+side,side+' heater footwell duct',['hvac-vents'],g=>tube(g,[[.59,.57,s*.15],[.52,.49,s*.20],[.43,.40,s*.31],[.43,.39,s*.43]],.023,plastic),'air_channel',s<0?'64228146175':'64228146176',{direction:[-.1,-.1,s*.65]});
  part('fascia-'+side,side+' cold-air fascia duct',['hvac-vents'],g=>tube(g,[[.59,.74,s*.17],[.61,.79,s*.36],[.52,.82,s*.60]],.029,plastic),'air_channel',s<0?'64228146273':'64228146274',{direction:[0,.2,s*.7]});
  part('rear-floor-'+side,side+' rear heater floor duct',['hvac-vents'],g=>{
   const duct=tube(g,[[.58,.44,s*.115],[.27,.32,s*.15],[-.15,.302,s*.21],[-.49,.303,s*.25]],.023,plastic);duct.scale.y=.96;
  },'rear_heater_duct',s<0?'64221387015':'64221387016',{direction:[-.25,.1,s*.5]});
  part('bulkhead-seal-'+side,side+' blower bulkhead foam frame',['hvac-blower'],g=>frame(g,.19,.20,.012,[.81,.76,s*.29],foam,.008),'housing_parts_air_conditioning','64118390242');
  for(let i=0;i<3;i++)part('case-clip-'+side+'-'+i,'Housing spring clip '+side+' '+(i+1),['hvac-box'],g=>{
   const x=.56+i*.085;box(g,[.017,.023,.003],[x,.660,s*.205],M.steel,.002);box(g,[.017,.003,.012],[x,.670,s*.201],M.steel,.001);
  },'housing_parts_air_conditioning','64111370938');
  for(let i=0;i<3;i++)screw('case-screw-'+side+'-'+i,[.55+i*.10,.807,s*.190]);
  for(let i=0;i<3;i++)part('duct-clip-'+side+'-'+i,'Duct retaining clip '+side+' '+(i+1),['hvac-vents'],g=>{
   box(g,[.014,.005,.016],[.55-i*.30,.326,s*(.15+i*.05)],M.steel,.002);
  },'air_channel','51431852731');
 }
 part('centre-duct','Compact central heater and defrost distribution duct',['hvac-vents'],g=>{
  tube(g,[[.63,.78,0],[.64,.85,0],[.71,.93,0]],.055,plastic);
  for(const s of [-1,1])tube(g,[[.71,.93,0],[.76,.95,s*.30],[.80,.96,s*.61]],.023,plastic);
 },'air_channel','64228146258');
 part('blower-resistor','Four-speed blower resistor and connector',['hvac-blower'],g=>{
  box(g,[.032,.037,.019],[.731,.726,.207],plastic,.003);
  for(let i=0;i<3;i++)tube(g,Array.from({length:61},(_,j)=>{const a=j/60*Math.PI*16;return[.722+i*.009+.002*Math.cos(a),.729+.002*Math.sin(a),.199-j/60*.037];}),.0007,M.steel,64);
 },'electric_parts_for_ac_unit','64118372775');
 part('evaporator-sensor','Evaporator temperature probe',['hvac-box'],g=>{
  cylinder(g,.003,.075,[.70,.52,.17],M.machined,'z',24);box(g,[.014,.014,.016],[.70,.52,.21],plastic,.002);
  tube(g,[[.70,.52,.21],[.72,.64,.23],[.62,.78,.22]],.0016,M.rubber);
 },'electric_parts_for_ac_unit','64518364458');
 part('control-cable','Temperature control Bowden cable',['hvac-box'],g=>tube(g,[[.40,.745,0],[.49,.73,.15],[.64,.66,.212]],.0023,M.rubber),'electric_parts_for_ac_unit');
 return root;
}

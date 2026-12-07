import {Mesh,Shape,ExtrudeGeometry,MeshStandardMaterial,DoubleSide} from 'three';
import definition from '../../data/digital-twin/e36-climate-roof.json' with {type:'json'};
import {nativeCadLibrary} from '../geometry/native-cad-library.mjs';
import {visualMaterials as M,box,cylinder,ring,tube} from '../geometry/525i-visual-details.mjs';
import {addBolt,addNut,fastenerFrame} from './e36-fasteners.mjs';
import {roofPoint} from './e36-325i-body.mjs';
import {dashboardTop} from './e36-cockpit-shape.mjs';

const cad=nativeCadLibrary({receipt:'work/e36/cad/climate-roof.json',definition:'data/digital-twin/e36-climate-roof.json',generator:'tools/generations/build-e36-climate-roof.py',document:'work/e36/cad/climate-roof.FCStd'});
const mm=point=>point.map(n=>n*.001);
const foam=new MeshStandardMaterial({name:'E36_Climate_Foam',color:0x282c29,roughness:1});
const fin=new MeshStandardMaterial({name:'E36_Heat_Exchanger_Fins',color:0x929b9c,metalness:.72,roughness:.46,side:DoubleSide});

export function buildE36ClimateRoofParts(add){
 const climate=['interior','hvac'],roof=['interior','sunroof-trim','headliner-trim'];
 const unit='e36climate:',cassette='e36roof:';
 const part=(key,title,draw,page,number,options={})=>add(unit+key,title,'e36assembly:cockpit',[...climate,/blower/.test(key)?'hvac-blower':/neck|footwell-outlet|demister/.test(key)?'hvac-vents':'hvac-box'],draw,{page,number,behindTrim:true,direction:[-.12,.10,.25],centered:true,...options});
 const roofPart=(key,title,draw,page='sliding_lifting_roof_frame',number,options={})=>add(cassette+key,title,options.parentId??'e36assembly:body',roof,draw,{page,number,behindTrim:true,direction:[0,-.18,.12],centered:true,...options});
 const hardware=(key,title,parent,systems,at,axis,page,number,size=.004,length=.018,sign=1)=>addBolt(add,key,title,parent,systems,at,axis,M,{page,number,diameter:size,length,drive:'hex-socket',behindTrim:true,sign});
 const h=definition.hvac;
 for(const [key,title,object]of [['case-lower','IHKR lower housing and tunnel clearance','HeaterLower'],['case-upper','IHKR upper distribution housing','HeaterUpper'],['blower-cover','Upper blower housing and intake cover','BlowerUpper'],['blower-cradle','Lower blower housing and motor cradle','BlowerLower']])
  part(key,title,g=>{cad.part(g,object,M.plastic);if(key.startsWith('case-'))for(const point of h.caseScrews){const [x,,z]=mm(point);ring(g,.007,.0017,key==='case-lower'?.009:.006,[x,key==='case-lower'?.5405:.551,z],M.plastic,'y',24);}},'housing_parts_heater',undefined,{trimCover:key==='case-upper'||key==='blower-cover'});
 // The housing listing crosses the September 1994 change; no shell number is inferred.
 for(const [i,point]of h.caseScrews.entries())hardware(unit+'case-screw-'+(i+1),'IHKR case screw 4×18 · '+(i+1),'e36assembly:cockpit',climate,mm(point),'y','housing_parts_heater','64111394237');
 for(const [i,at]of h.caseClips.entries())part('case-clip-'+(i+1),'Housing spring clamp '+(i+1),g=>{
  const [x,y,z]=mm(at);tube(g,[[x-.010,y-.018,z],[x-.013,y+.015,z],[x+.006,y+.021,z]],.0012,M.steel,12);
 },'housing_parts_heater',undefined);
 part('case-joint-seal','Heater case joint foam seal',g=>{
  for(const z of [-.237,.237])tube(g,[[.342,.5465,z],[.500,.5465,z],[.658,.5465,z]],.0015,foam,12);
  for(const x of [.342,.658])tube(g,[[x,.5465,-.237],[x,.5465,.237]],.0015,foam,12);
 },'housing_parts_heater');
 const [bx,by]=mm(h.blower.center),wheelRadius=h.blower.wheelRadius*.001;
 part('blower','Twin-wheel blower unit: motor and shaft',g=>{
  cylinder(g,.032,.070,[bx,by,0],M.steel,'z',40);cylinder(g,.004,.440,[bx,by,0],M.machined,'z',20);
  for(const z of [-.036,.036])cylinder(g,.034,.006,[bx,by,z],M.plastic,'z',32);
  for(const z of [-.022,.022])ring(g,.034,.031,.008,[bx,by,z],M.rubber,'z',32);
 },'electric_parts_for_ac_unit','64118390208');
 const blade=new Shape();blade.moveTo(.049,0);blade.quadraticCurveTo(.061,-.001,.070,.010);blade.lineTo(.069,.011);blade.quadraticCurveTo(.060,.0002,.049,.0012);blade.closePath();
 const bladeShape=new ExtrudeGeometry(blade,{depth:h.blower.wheelWidth*.001,bevelEnabled:false,curveSegments:8});
 for(const [index,zmm]of h.blower.wheelCenters.entries()){
  const side=index?'right':'left',z=zmm*.001,width=h.blower.wheelWidth*.001;
  add(unit+'blower-wheel-'+side,side+' squirrel-cage impeller',unit+'blower',climate,g=>{
   for(const end of [-1,1])ring(g,wheelRadius,.043,.0025,[bx,by,z+end*(width/2-.00125)],M.plastic,'z',48);
   cylinder(g,.020,.010,[bx,by,z],M.plastic,'z',24);
   for(let i=0;i<38;i++){const mesh=new Mesh(bladeShape,M.plastic);mesh.rotation.z=i*Math.PI*2/38;mesh.position.set(bx,by,z-width/2);g.add(mesh);}
  },{page:'electric_parts_for_ac_unit',internal:true,behindTrim:true,centered:true,direction:[0,.12,index?.28:-.28]});
 }
 part('blower-strap','Blower motor retaining strap',g=>tube(g,[[bx-.037,by-.015,-.034],[bx-.020,by+.035,-.034],[bx+.020,by+.035,-.034],[bx+.037,by-.015,-.034]],.003,M.steel,24),'housing_parts_heater',undefined);
 for(const [side,s]of [['left',-1],['right',1]])part('blower-end-'+side,side+' blower intake end plate',g=>{
  const z=s*.2312;ring(g,.080,.052,.0024,[bx,by,z],M.plastic,'z',48);ring(g,.020,.005,.003,[bx,by,z],M.plastic,'z',24);
  for(let i=0;i<12;i++){const a=i*Math.PI/6;tube(g,[[bx+Math.cos(a)*.019,by+Math.sin(a)*.019,z],[bx+Math.cos(a)*.054,by+Math.sin(a)*.054,z]],.0018,M.plastic,4);}
 },'housing_parts_heater');
 const core=(key,title,object,record,page,number)=>part(key,title,g=>{
  cad.part(g,object,M.alloy);const [x,y,z]=mm(record.center),[depth,height,width]=mm(record.size);
  for(let i=0;i<65;i++){const zz=z-width/2+.012+i*(width-.024)/64;box(g,[depth-.004,height-.018,.0007],[x,y,zz],fin,0);}
  for(const s of [-1,1])box(g,[depth+.006,.012,width-.006],[x,y+s*(height/2-.006),z],M.plastic,.004);
 },page,number,{internal:true});
 core('heater-core','Dual-section heater matrix','HeaterCoreFrame',h.core,'heater_radiator_evaporator_widen_cable','64111393212');
 core('evaporator','A/C evaporator and fin pack','EvaporatorFrame',h.evaporator,'heater_radiator_evaporator_widen_cable','64118391356');
 const [cx,cy,cz]=mm(h.core.center);
 for(let i=0;i<3;i++){
  const z=-.165+i*.050,points=[[cx+.026,cy+.060,z],[.455,.625,z],[.610,.625,z]];
  part('heater-pipe-'+(i+1),'Heater matrix water pipe '+(i+1),g=>tube(g,points,.0075,M.alloy,24),'heater_radiator_evaporator_widen_cable');
  part('heater-seal-'+(i+1),'Heater-pipe sealing ring '+(i+1),g=>ring(g,.010,.0074,.0026,[.610,.625,z],M.rubber,'x',24),'heater_radiator_evaporator_widen_cable','64111374238');
 }
 part('water-flange','Three-way water-pipe flange',g=>{
  box(g,[.009,.040,.147],[.618,.625,-.115],M.alloy,.007);
  for(const z of [-.165,-.115,-.065])ring(g,.014,.0075,.016,[.622,.625,z],M.alloy,'x',24);
 },'heater_radiator_evaporator_widen_cable','64118390697');
 for(let i=0;i<3;i++)hardware(unit+'flange-bolt-'+(i+1),'Water-flange M5×20 screw '+(i+1),'e36assembly:cockpit',climate,[.626,.644,-.165+i*.05],'x','heater_radiator_evaporator_widen_cable','07119913116',.005,.020);
 part('expansion-valve','Evaporator expansion valve',g=>{
  box(g,[.040,.036,.028],[.612,.665,.185],M.alloy,.005);
  for(const y of [.655,.677]){ring(g,.009,.005,.022,[.644,y,.185],M.machined,'x',24);tube(g,[[.526,.686,.142],[.579,.686,.185],[.609,y,.185]],.005,M.alloy,16);}
 },'heater_radiator_evaporator_widen_cable');
 for(const [index,row]of h.actuators.entries()){
  const [x,y,z]=mm(row.center),s=Math.sign(z);
  part(row.id+'-actuator',row.id.replace('-',' ')+' flap actuator',g=>{
   box(g,[.053,.046,.025],[x,y,z],M.plastic,.008);cylinder(g,.017,.013,[x+.011,y,z+s*.019],M.plastic,'z',28);
   cylinder(g,.004,.027,[x+.011,y,z-s*.021],M.machined,'z',16);
   box(g,[.018,.011,.013],[x-.019,y-.026,z],M.plastic,.002);
  },'electric_parts_for_ac_unit');
  for(const [i,dx]of [-.022,.022].entries())hardware(unit+row.id+'-screw-'+(i+1),row.id.replaceAll('-',' ')+' actuator mounting screw '+(i+1),'e36assembly:cockpit',climate,[x+dx,y+.020,z+s*.014],'z','housing_parts_heater',undefined,.004,.010,s);
 }
 for(const [id,x,y,z,w,d]of [['fresh-air',.635,.755,0,.125,.390],['recirculation',.610,.696,0,.125,.350],['face',.445,.698,0,.070,.310],['demister',.580,.709,0,.050,.340],['footwell-left',.375,.477,-.192,.075,.070],['footwell-right',.375,.477,.192,.075,.070]]){
  part('flap-'+id,id.replace('-',' ')+' control flap',g=>{box(g,[w,.0025,d],[x,y,z],M.plastic,.002);cylinder(g,.0035,d+.014,[x+w/2-.006,y,z],M.machined,'z',16);},'housing_parts_heater',undefined,{internal:true});
  part('flap-seal-'+id,id.replace('-',' ')+' flap edge seal',g=>{
   for(const s of [-1,1]){box(g,[w,.0015,.004],[x,y+.002,z+s*(d/2-.002)],foam,.001);box(g,[.004,.0015,d],[x+s*(w/2-.002),y+.002,z],foam,.001);}
  },'housing_parts_heater',undefined,{internal:true});
 }
 const [fx,fy,fz]=mm(h.filter.center),[fw,fh,fd]=mm(h.filter.size);
 part('microfilter','Three-section cabin microfilter',g=>{
  for(let section=0;section<3;section++){
   const xx=fx-fw/2+fw*(section+.5)/3;
   for(const s of [-1,1]){box(g,[fw/3-.002,.004,fd],[xx,fy+s*(fh/2-.002),fz],M.plastic,.001);box(g,[.003,fh,fd],[xx+s*(fw/6-.002),fy,fz],M.plastic,.001);}
   for(let i=0;i<12;i++){const x=xx-fw/6+.004+i*(fw/3-.008)/11;box(g,[.0015,fh-.009,fd-.004],[x,fy,fz],foam,0);}
  }
 },'microfilter','64119069895',{internal:true});
 part('filter-cover','Microfilter access cover and handle',g=>{box(g,[fw+.012,fh+.012,.004],[fx,fy,fz+.014],M.plastic,.006);box(g,[.024,.040,.012],[fx,fy,fz+.021],M.plastic,.004);},'housing_parts_heater',undefined,{trimCover:true});
 part('condensate-drain','Single condensate drain and tunnel connection',g=>{tube(g,[[.350,.432,0],[.335,.410,0],[.335,.385,0]],.006,M.rubber,20);ring(g,.011,.005,.006,[.335,.388,0],M.rubber,'y',24);},'housing_parts_heater');
 for(const [side,s]of [['left',-1],['right',1]]){
  part('footwell-outlet-'+side,side+' front footwell air outlet',g=>{
   tube(g,[[.400,.490,s*.205],[.355,.450,s*.250],[.355,.422,s*.265],[.335,.422,s*.265]],.026,M.plastic,24);
   cad.part(g,'FootwellOutlet',M.plastic,s<0);
   for(let i=0;i<5;i++)box(g,[.003,.034,.002],[.284,.422,s*.265-.019+i*.0095],M.plastic,.0005);
  },'outflow_nozzles_covers',s<0?'64228119165':'64228119166');
  part('distribution-neck-'+side,side+' face-vent distribution neck',g=>tube(g,[[.545,.700,s*.180],[.525,.710,s*.275],[.520,.710,s*.365]],.028,M.plastic,24),'air_channel');
  part('demister-duct-'+side,side+' windshield demister duct and plenum',g=>{
   const y=dashboardTop(.719,s*.255);tube(g,[[.570,.701,s*.210],[.580,.790,s*.290],[.675,y-.035,s*.290],[.719,y-.014,s*.255]],.025,M.plastic,30);
   box(g,[.037,.014,.206],[.719,y-.008,s*.255],M.plastic,.006);
  },'outflow_nozzles_covers');
 }
 part('centre-neck','Centre face-vent connection',g=>tube(g,[[.500,.710,0],[.520,.710,.0154]],.040,M.plastic,12),'air_channel');
 part('passenger-inner-neck','Passenger-inner face-vent connection',g=>tube(g,[[.500,.700,.140],[.520,.710,.1408]],.027,M.plastic,12),'air_channel');
 // Roof cassette is fixed to the body; the lid, liner and their hardware have separate parents.
 roofPart('storage-pan','Curved cassette rear storage pan',g=>cad.part(g,'RoofStoragePan',M.steel));
 for(const [side,s]of [['left',-1],['right',1]]){
  roofPart('guide-'+side,side+' roof guide channel',g=>{
   const points=definition.roof.sections.map(([x])=>[x*.001,definition.roof.railY*.001,s*.403]);
   for(const dz of [-.008,.008])tube(g,points.map(([x,y,z])=>[x,y,z+dz]),.0025,M.alloy,36);
   tube(g,points.map(([x,y,z])=>[x,y-.005,z]),.0035,M.alloy,36);
  },'sliding_lifting_roof_frame',s<0?'54128119883':'54128119884');
  const cable=[[-.128,1.334,s*.040],[-.150,1.334,s*.260],[-.215,1.321,s*.414],[-1.16,1.321,s*.414]];
  roofPart('cable-tube-'+side,side+' roof-drive cable guide',g=>tube(g,cable,.0045,M.steel,32),'sliding_lifting_roof_drive');
  roofPart('cable-'+side,side+' roof-drive Bowden cable',g=>tube(g,cable,.0022,M.machined,32),'sliding_lifting_roof_drive',undefined,{direction:[0,-.26,s*.24]});
  const z=s*.399;
  for(const [end,x]of [['front',-.265],['rear',-.665]]){
   const y=definition.roof.carriageY*.001;
   add(cassette+'carriage-'+side+'-'+end,side+' '+end+' sliding carriage',cassette+'sliders',roof,g=>{box(g,[.045,.012,.019],[x,y,z],M.plastic,.004);cylinder(g,.004,.026,[x,y+.005,z],M.machined,'z',16);},{page:'sliding_lifting_roof_frame',behindTrim:true,centered:true,direction:[0,.12,s*.12]});
  }
  add(cassette+'lift-lever-'+side,side+' roof lid lifting lever','e36body:sunroof',roof,g=>{
   const y=roofPoint(-.60,z)[1]-.028;tube(g,[[-.66,y-.006,z],[-.60,y,z],[-.55,y+.014,z]],.004,M.steel,16);cylinder(g,.0045,.025,[-.55,y+.014,z],M.machined,'z',20);
  },{page:'sliding_lifting_roof_frame',number:s<0?'54128119747':'54128119748',behindTrim:true,centered:true,direction:[0,.14,s*.10]});
  for(const [end,x,path]of [['front',-.120,[[.05,1.288,s*.50],[.29,1.17,s*.59],[.56,.91,s*.70],[.62,.40,s*.73]]],['rear',-1.200,[[-1.31,1.25,s*.54],[-1.44,1.05,s*.62],[-1.57,.75,s*.68],[-1.69,.39,s*.70]]]]){
   const start=[x,roofPoint(x,s*.426)[1]-.037,s*.426];
   roofPart('drain-'+end+'-'+side,side+' '+end+' sunroof drain hose',g=>tube(g,[start,...path],.006,M.rubber,40),'sliding_lifting_roof_drive','54128185083');
   roofPart('drain-clamp-'+end+'-'+side,side+' '+end+' drain-hose clamp',g=>{
    const direction=path[0].map((v,i)=>v-start[i]);ring(fastenerFrame(g,start,direction),.0075,.006,.008,[0,0,0],M.steel,'y',20);
   },'sliding_lifting_roof_drive','07129952107');
  }
 }
 for(const [i,[x,z]]of definition.roof.railScrews.entries())hardware(cassette+'rail-screw-'+(i+1),'Roof guide Torx screw '+(i+1),'e36assembly:body',roof,[x*.001,roofPoint(x*.001,z*.001)[1]-.018,z*.001],'y','sliding_lifting_roof_frame',i<6?'54128132360':'54128166556',.004,i<6?.010:.014);
 const [mx,my,mz]=mm(definition.roof.motor);
 roofPart('drive','Electric sunroof drive and reduction gearbox',g=>{box(g,[.060,.024,.072],[mx,my,mz],M.alloy,.009);cylinder(g,.018,.079,[mx,my-.001,mz+.066],M.steel,'z',32);cylinder(g,.011,.009,[mx,my+.012,mz],M.machined,'y',24);},'sliding_lifting_roof_drive','67618362364');
 for(const [i,z]of [-.027,.027].entries())hardware(cassette+'drive-screw-'+(i+1),'Sunroof drive M5×27 screw '+(i+1),'e36assembly:body',roof,[mx,my-.012,z],'y','sliding_lifting_roof_drive','54128176530',.005,.027,-1);
 roofPart('deflector','Sunroof wind deflector',g=>{
  tube(g,[[-.213,1.332,-.372],[-.206,1.338,-.25],[-.203,1.340,0],[-.206,1.338,.25],[-.213,1.332,.372]],.009,M.plastic,40);
 },'slide_lifting_roof_cover_ceiling_frame','54128119885',{cabin:true});
 roofPart('front-crossmember','Cassette front crossmember',g=>box(g,[.045,.010,.844],[-.147,1.328,0],M.steel,.006),'sliding_lifting_roof_frame','54128172087');
 const frameRim=[];
 for(const [a,b]of [[[-.762,-.438],[-.100,-.438]],[[-.100,-.438],[-.100,.438]],[[-.100,.438],[-.762,.438]]])for(let i=0;i<24;i++){const t=i/23,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;frameRim.push([x,roofPoint(x,z)[1]-.009,z]);}
 roofPart('frame-gasket','Cassette frame gasket · 2200 mm nominal',g=>tube(g,frameRim,.003,M.rubber,72),'sliding_lifting_roof_frame','54128220030');
 roofPart('frame-flange','Cassette upper sealing flange',g=>tube(g,frameRim.map(([x,y,z])=>[x,y-.005,z]),.003,M.steel,72));
 for(const [i,[x,z]]of definition.roof.cassetteMounts.entries()){
  const xx=x*.001,zz=z*.001,y=roofPoint(xx,zz)[1];
  hardware(cassette+'body-screw-'+(i+1),'Cassette-to-body M5×32 screw '+(i+1),'e36assembly:body',roof,[xx,y-.045,zz],'y','sliding_lifting_roof_frame','54128116590',.005,.032,-1);
  roofPart('body-nut-holder-'+(i+1),'Cassette M5 spring-nut holder '+(i+1),g=>{ring(g,.005,.0022,.004,[xx,y-.015,zz],M.steel,'y',24);for(const s of [-1,1])box(g,[.015,.0012,.010],[xx,y-.015+s*.003,zz],M.steel,.0005);tube(g,[[xx+.007,y-.018,zz],[xx+.010,y-.015,zz],[xx+.007,y-.012,zz]],.0008,M.steel,8);},'sliding_lifting_roof_frame','51161849299');
 }
 for(const [side,s]of [['left',-1],['right',1]])roofPart('rear-clamp-'+side,side+' rear cassette retaining clamp',g=>{const x=-1.20,z=s*.444,y=roofPoint(x,z)[1]-.028;tube(g,[[x-.014,y+.008,z],[x-.014,y,z],[x+.014,y,z],[x+.014,y+.009,z]],.0018,M.steel,12);},'sliding_lifting_roof_frame','54121948219');
 roofPart('drip-channel','Rear lid drip channel',g=>tube(g,[[-.708,roofPoint(-.708,-.40)[1]-.036,-.40],[-.708,roofPoint(-.708,0)[1]-.039,0],[-.708,roofPoint(-.708,.40)[1]-.036,.40]],.006,M.plastic,32),'sliding_lifting_roof_frame','54128119752');
 for(const [side,s]of [['left',-1],['right',1]])roofPart('deflector-arm-'+side,side+' deflector hinge and spring',g=>{tube(g,[[-.280,1.330,s*.373],[-.238,1.330,s*.373],[-.213,1.332,s*.373]],.003,M.steel,20);cylinder(g,.004,.016,[-.280,1.330,s*.373],M.machined,'z',20);},'slide_lifting_roof_cover_ceiling_frame','54128186798',{parentId:cassette+'deflector'});
 add(cassette+'lid-seal','Steel sunroof lid perimeter seal','e36body:sunroof',roof,g=>{
  const p=[];for(const [a,b]of [[[-.700,-.385],[-.220,-.385]],[[-.220,-.385],[-.220,.385]],[[-.220,.385],[-.700,.385]],[[-.700,.385],[-.700,-.385]]])for(let i=0;i<24;i++){const t=i/23,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;p.push([x,roofPoint(x,z)[1]-.005,z]);}tube(g,p,.0035,M.rubber,96);
 },{page:'slide_lifting_roof_cover_ceiling_frame',number:'54128165954',behindTrim:true,centered:true,direction:[0,.20,0]});
 for(const [i,[x,z]]of [[-.258,-.372],[-.258,.372],[-.650,-.372],[-.650,.372]].entries())hardware(cassette+'lid-screw-'+(i+1),'Sunroof lid M5 screw '+(i+1),'e36body:sunroof',roof,[x,roofPoint(x,z)[1]-.026,z],'y','slide_lifting_roof_cover_ceiling_frame',i<2?'46632315117':'54128130016',.005,i<2?.008:.010,-1);
 for(const [i,z]of [-.31,0,.31].entries()){
  const x=-.650,y=roofPoint(x,z)[1]-.018;
  addNut(add,cassette+'lid-nut-'+(i+1),'Sunroof lid M5 hex nut '+(i+1),'e36body:sunroof',roof,[x,y,z],'y',M,{sign:-1,diameter:.005,af:.008,height:.004,page:'slide_lifting_roof_cover_ceiling_frame',number:'54128119975',behindTrim:true});
  add(cassette+'lid-stud-'+(i+1),'Sunroof lid rear mounting stud '+(i+1),'e36body:sunroof',roof,g=>cylinder(g,.0025,.014,[x,y+.007,z],M.steel,'y',16),{page:'slide_lifting_roof_cover_ceiling_frame',behindTrim:true,centered:true,direction:[0,.12,0]});
 }
}

import * as T from 'three';
import {box,cylinder,ring,tube,lathe} from './525i-visual-details.mjs';
import {pin} from './525i-fabrication.mjs';
import {ports} from './2002-turbo-datums.mjs';

/** Removable connections use the same installed hose endpoints as their circuit. */
export function heroBayDetails({add},family,M){
 const modern=family==='e92';
 const hoses=modern?[
  [[1.91,.79,-.40],[1.70,.80,-.45],[1.50,.62,-.30],[1.40,.42,-.30]],
  [[1.91,.44,.40],[1.74,.35,.37],[1.54,.31,-.05],[1.45,.39,-.32]],
  [[1.45,.39,-.43],[1.25,.48,-.42],[.98,.53,-.27]],
  [[.76,.61,-.28],[.68,.62,-.26],[.66,.68,-.21]],
 ]:[
  [[1.76,.735,.20],[1.61,.74,.22],ports.upperCoolant],
  [[1.77,.34,-.20],[1.70,.35,-.22],[1.63,.41,-.19]],
  [[1.56,.46,-.24],[1.52,.52,-.10],ports.pumpFeed],
  [ports.heaterFeed,[.81,.69,.14],[.735,.69,.07]],
  [[.735,.69,-.07],[.91,.63,-.10],ports.heaterReturn],
 ];
 const common={sources:[modern?'bmw-n54':'bmw-m-turbo'],basis:'illustrative'};
 const steel=M.steel,dark=M.trim,bright=M.polished??M.chrome;
 for(const [i,points]of hoses.entries())for(const end of [0,1]){
  const endpoint=end?points.length-1:0,p=points[endpoint],neighbour=points[end?endpoint-1:1];
  const id=modern?`e92:coolant-hose-${i}`:`e20:cooling:hose-${i}`;
  const radius=modern?(i===3?.014:.022):(i>2?.010:.016);
  add(id+':coupling-'+end,(modern?'Coolant quick connector':'Coolant hose clamp')+' · '+(i+1)+' / '+(end+1),g=>{
   const frame=new T.Group();frame.position.fromArray(p);frame.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...neighbour).sub(new T.Vector3(...p)).normalize());
   if(modern){ring(frame,radius+.005,radius,.024,[0,.008,0],dark,'y',24);for(const z of [-radius,radius])box(frame,[.009,.012,.003],[0,.008,z],steel,.001);}
   ring(frame,radius+.0018,radius-.0002,.008,[0,.004,0],steel,'y',24);
   cylinder(frame,.0035,.010,[radius+.002,.005,0],steel,'z',10);box(frame,[.007,.009,.010],[radius+.001,.004,0],steel,.001);
   g.add(frame);
  },{...common,parent:id,systems:['system:cooling'],...(modern?{mount:'front-cooling'}:{}),shift:[.4,.45,end?-.5:.5]});
 }
 if(modern){
  add('e92:expansion-tank:cap','Expansion-tank pressure cap and grip ribs',g=>{
   cylinder(g,.028,.012,[1.00,.885,-.61],dark,'y',32);
   for(let i=0;i<18;i++){const a=i*Math.PI/9;box(g,[.004,.013,.004],[1+.027*Math.cos(a),.884,-.61+.027*Math.sin(a)],dark,.001);}
  },{...common,parent:'e92:expansion-tank',systems:['system:cooling'],mount:'front-cooling',shift:[0,.95,-.6]});
  add('e92:cowl:weatherstrip','Rear engine-bay weatherstrip',g=>tube(g,[-.66,-.44,0,.44,.66].map(z=>[.747,.918-.018*(z/.66)**2,z]),.009,M.rubber,40),{...common,parent:'e92:cowl',systems:['system:body'],shift:[0,1.2,0]});
  for(const side of [-1,1]){
   add('e92:cowl:filter-grille-'+side,'Cowl fresh-air grille · '+(side<0?'left':'right'),g=>{
    for(let i=0;i<24;i++)box(g,[.129,.002,.0025],[.65,.941,side*.36+(i-11.5)*.011],dark,.0006);
    for(const x of [.58,.72])for(const z of [side*.36-.14,side*.36+.14]){cylinder(g,.005,.004,[x,.938,z],steel,'y',6);}
   },{...common,parent:'e92:cowl',systems:['system:hvac'],shift:[0,1.3,side*.3]});
  }
  add('doc:breather-can','Observed baffled breather can and filter',g=>{
   cylinder(g,.035,.105,[.86,.737,-.43],dark,'y',36);ring(g,.039,.029,.008,[.86,.793,-.43],steel,'y',32);
   const filter=lathe(g,[[.018,0],[.025,.008],[.030,.050],[.027,.058],[.018,.058]],M.carpet??dark,'y',40);filter.position.set(.86,.798,-.43);
   for(let i=0;i<36;i++){const a=i*Math.PI/18;pin(g,[.86+.024*Math.cos(a),.81,-.43+.024*Math.sin(a)],[.86+.028*Math.cos(a),.849,-.43+.028*Math.sin(a)],.0007,steel,5);}
   tube(g,[[.86,.77,-.46],[.83,.79,-.48],[.76,.81,-.30],[.78,.77,-.14]],.009,M.rubber,30);
  },{parent:'doc:single-turbo',systems:['system:engine','system:lubrication'],sources:['fim-build'],basis:'photo-matched',shift:[0,.85,-.65],description:'Filtered breather assembly visible beside the intake manifold. Brand, internal baffling and exact hose circuit are unconfirmed.'});
  add('e92:brake-master:cap','Brake-fluid reservoir cap and sensor connector',g=>{
   cylinder(g,.022,.013,[.91,.796,-.48],dark,'y',32);box(g,[.025,.015,.015],[.97,.77,-.48],dark,.003);
   tube(g,[[.97,.77,-.48],[.99,.75,-.49],[.98,.69,-.56]],.002,M.wire,18);
  },{...common,parent:'e92:brake-master',systems:['system:brakes','system:electrical'],shift:[0,.9,-.6]});
 }else{
  add('e20:electrical:battery:cell-caps','Six battery cell caps and vent detail',g=>{
   for(let i=0;i<6;i++){cylinder(g,.009,.006,[1.475+i*.033,.674,-.51],dark,'y',16);box(g,[.009,.001,.001],[1.475+i*.033,.678,-.51],steel,.0002);}
  },{...common,parent:'e20:electrical:battery',systems:['system:electrical'],shift:[.2,.85,-.7]});
  for(const side of [-1,1])add('e20:electrical:battery:terminal-'+side,(side<0?'Positive':'Negative')+' battery clamp and terminal boot',g=>{
   const x=side<0?1.49:1.64;ring(g,.012,.007,.010,[x,.684,-.48],steel,'y',20);cylinder(g,.003,.017,[x,.688,-.465],steel,'x',6);
   if(side<0)box(g,[.033,.018,.033],[x,.696,-.48],M.stripeRed,.004);
  },{...common,parent:'e20:electrical:battery',systems:['system:electrical'],shift:[.25,.75,side*.4]});
  add('e20:electrical:washer:cap','Washer filler cap with thumb grip',g=>{
   cylinder(g,.025,.008,[1.35,.680,.49],M.reservoir,'y',32);box(g,[.032,.005,.008],[1.35,.686,.49],M.reservoir,.002);
  },{...common,parent:'e20:electrical:washer',systems:['system:electrical'],shift:[.2,.85,.7]});
  add('e20:electrical:washer:pump','Washer pump motor, grommet and spade terminals',g=>{
   cylinder(g,.012,.043,[1.35,.53,.55],dark,'y',24);ring(g,.015,.009,.004,[1.35,.51,.546],M.rubber,'z',24);
   for(const x of [1.343,1.357])box(g,[.003,.008,.001],[x,.557,.55],steel,.0003);
  },{...common,parent:'e20:electrical:washer',systems:['system:electrical'],shift:[.2,.6,.75]});
  add('e20:cooling:radiator:cap','Radiator pressure cap and locking ears',g=>{
   cylinder(g,.025,.008,[1.77,.792,.15],bright,'y',32);for(const side of [-1,1])box(g,[.014,.005,.011],[1.77+side*.025,.793,.15],bright,.002);
  },{...common,parent:'e20:cooling:radiator',systems:['system:cooling'],shift:[.5,.8,0]});
 }
}

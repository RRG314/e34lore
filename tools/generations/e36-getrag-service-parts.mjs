import {Mesh,SphereGeometry} from 'three';
import {visualMaterials as M,cylinder,ring,tube,box} from '../geometry/525i-visual-details.mjs';
import {addBolt} from './e36-fasteners.mjs';

/** Bench-service hardware, located from the installed shaft and case interfaces. */
export function buildE36GetragServiceParts(add,cad){
  const systems=['transmission','manual-gearbox'],parent='e36assembly:manual-gearbox';
  const housing='housing_mounting_parts_s5d',selector='inner_gear_shifting_parts_s5d',shafts='drive_shaft_output_shaft_s5d';
  const part=(key,name,draw,page=selector,number,internal=true)=>add('e36gearbox:'+key,name,parent,systems,draw,{
    page,number,internal,direction:[-.18,.14,.12],gearbox:{section:false,spread:[-.18,.14,.12]},
  });
  part('output-lockplate','Output-flange nut locking plate',g=>cad.part(g,'GetragOutputLockplate',M.steel),housing,undefined,false);
  part('detent-cover','Three-lobe selector detent cover',g=>cad.part(g,'GetragDetentCover',M.steel),selector,undefined,false);
  for(const [i,at]of [[.038,.3775,.061],[.038,.3945,.039]].entries())addBolt(add,'e36gearbox:detent-cover-bolt-'+(i+1),'Selector detent-cover screw '+(i+1),parent,systems,at,'x',M,{sign:-1,diameter:.006,length:.016,af:.010,page:selector,internal:false});
  for(let i=0;i<3;i++){
    const y=.369+i*.017;
    part('detent-plunger-'+(i+1),'Selector detent cylinder pin '+(i+1),g=>cylinder(g,.0035,.014,[.066,y,.050],M.machined,'x',16));
    part('detent-spring-'+(i+1),'Selector detent compression spring '+(i+1),g=>{
      const points=[];for(let j=0;j<=64;j++){const f=j/64,a=f*10*Math.PI;points.push([.042+f*.016,y+Math.cos(a)*.0027,.050+Math.sin(a)*.0027]);}tube(g,points,.0006,M.steel,64);
    });
  }
  for(let i=0;i<5;i++)part('interlock-'+(i+1),'Selector locking-stop element '+(i+1),g=>{
    const at=[.095+(i%3)*.014,.389,.052+Math.floor(i/3)*.012];
    if(i<2){const mesh=new Mesh(new SphereGeometry(.0032,12,8),M.machined);mesh.position.fromArray(at);g.add(mesh);}
    else cylinder(g,.0032,.012,at,M.machined,'x',16);
  });
  part('selector-lock-pin','Central selector-rod locking pin',g=>cylinder(g,.002,.013,[.24,.386,0],M.steel,'z',16),selector,'23311224142');
  part('reverse-switch','Reverse-light switch and terminal',g=>{
    cylinder(g,.008,.018,[.326,.358,.105],M.machined,'z',6);cylinder(g,.005,.014,[.326,.358,.121],M.plastic,'z',16);
  },housing,undefined,false);
  part('arrester-cap','Selector arrester closing cap',g=>cylinder(g,.008,.003,[.084,.426,-.027],M.steel,'y',16),selector,undefined,false);
  part('arrester-spring','Selector arrester spring',g=>{
    const points=[];for(let j=0;j<=64;j++){const f=j/64,a=f*10*Math.PI;points.push([.084+Math.cos(a)*.004,.399+f*.022,-.027+Math.sin(a)*.004]);}tube(g,points,.0008,M.steel,64);
  });
  part('arrester-bolt','Selector arrester plunger and roller',g=>{cylinder(g,.005,.018,[.084,.389,-.027],M.machined,'y',16);cylinder(g,.0035,.009,[.084,.378,-.027],M.machined,'z',16);});
  for(const [key,at,diameter,length] of [['upper',[.490,.412,.075],.008,.024],['lower',[.490,.220,-.065],.010,.032]])
    part('case-dowel-'+key,'Housing alignment dowel '+key,g=>cylinder(g,diameter/2,length,at,M.machined,'x',16),housing,key==='upper'?'24411218031':'07119942304');
  part('bearing-retainer','Rear bearing retaining plate',g=>cad.part(g,'GetragBearingRetainer',M.steel),shafts);
  part('case-magnet','Transmission case magnet',g=>box(g,[.026,.012,.019],[.397,.221,-.055],M.steel,.002),housing,'23111222678');
  part('selector-pivot-pin','Selector reversing-lever pivot pin',g=>cylinder(g,.004,.024,[.205,.370,-.030],M.machined,'z',16));
  part('selector-pivot-lever','Selector reversing lever',g=>{box(g,[.045,.011,.014],[.205,.370,-.030],M.steel,.003);ring(g,.009,.0045,.012,[.205,.370,-.030],M.machined,'z',20);});
  part('gearshift-rail','Central shift rail and gate',g=>{box(g,[.230,.008,.016],[.192,.395,0],M.steel,.003);box(g,[.014,.015,.044],[.300,.388,0],M.steel,.003);});
  for(let i=0;i<4;i++)part('selector-roller-'+(i+1),'Selector-shaft lower roller '+(i+1),g=>cylinder(g,.0025,.009,[.086+(i%2)*.008,.385,-.009+Math.floor(i/2)*.018],M.machined,'x',16));
  part('input-circlip-outer','Input-shaft outer circlip',g=>cad.part(g,'GetragInputClip',M.steel),shafts);
  part('input-circlip-inner','Input-shaft inner circlip',g=>{const mesh=cad.part(g,'GetragInputClip',M.steel);mesh.position.x=-.006;},shafts);
  part('input-shim','Input-shaft end-float shim · select 2.3–2.65 mm',g=>cad.part(g,'GetragInputShim',M.machined),shafts);
  part('input-closing-ring','Input-shaft closing ring',g=>cad.part(g,'GetragClosingRing',M.steel),shafts,'23221228342');
  for(const [key,at] of [['reverse-shaft-bolt',[.490,.267,-.005]],['bearing-anchor-bolt',[.015,.260,.047]]])
    addBolt(add,'e36gearbox:'+key,key==='reverse-shaft-bolt'?'Reverse-shaft retaining screw':'Countershaft retaining screw',parent,systems,at,'x',M,{diameter:.008,length:.025,af:.013,page:housing,internal:true});
  for(let i=0;i<4;i++){
    const a=(i+.5)*Math.PI/2,at=[-.008,.303+Math.cos(a)*.044,Math.sin(a)*.044];
    addBolt(add,'e36gearbox:bearing-retainer-bolt-'+(i+1),'Rear retaining-plate screw '+(i+1),parent,systems,at,'x',M,{diameter:.006,length:.016,drive:'hex-socket',page:housing,internal:true,gearbox:{section:false,spread:[-.18,.14,.12]}});
    part('bearing-retainer-seal-'+(i+1),'Retaining-plate screw sealing ring '+(i+1),g=>ring(g,.005,.003,.001,[at[0]+.001,at[1],at[2]],M.machined,'x',16),housing);
  }
}

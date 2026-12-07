import {MeshStandardMaterial,Vector3} from 'three';
import {box,cylinder,ring,tube,visualMaterials as M} from '../geometry/525i-visual-details.mjs';
import {patch} from '../geometry/vehicle-surfaces.mjs';
import {boltGeometry,fastenerFrame} from './e36-fasteners.mjs';
import {staticPartSurface} from '../geometry/static-part-surface.mjs';
const black=new MeshStandardMaterial({name:'Compact interior black trim',color:0x1c2123,roughness:.74});
export function buildCompactFittings(add){
 const hatch=staticPartSurface('work/e36-compact/body/exterior.glb','e36body_trunk');
 const glass=staticPartSurface('work/e36-compact/body/exterior.glb','e36body_windshield'),hood=staticPartSurface('work/e36-compact/body/exterior.glb','e36body_hood');
 const glassPoint=(x,z)=>{const p=glass([x,2,z],[0,-1,0]);if(!p)throw Error('Wiper leaves windscreen surface');return [p[0],p[1]+.006,p[2]];};
 for(const [side,s]of [['left',-1],['right',1]]){
  const root='e36body:wiper-'+side,z=s<0?-.37:.30;
  const pivotZ=s<0?-.21:.44,pivot=hood([.85,2,pivotZ],[0,-1,0]);if(!pivot)throw Error('Wiper pivot leaves cowl surface');pivot[1]+=.006;
  add(root,side+' wiper arm and spring hinge','e36assembly:body',['body','electrical'],g=>{
   tube(g,[pivot,glassPoint(.75,z+.04),glassPoint(.72,z)],.0045,black);
   cylinder(g,.013,.010,pivot,black,'y',32);
  },{page:'single_components_for_wiper_arm',exterior:true,direction:[.2,.65,s*.3]});
  add(root+':blade',side+' front wiper blade',root,['body'],g=>{
   const length=s<0?.53:.50;
   tube(g,[-.5,-.25,0,.25,.5].map(t=>glassPoint(.72,z+t*length)),.003,black);
   for(const d of [-.18,.18])box(g,[.014,.009,.04],glassPoint(.72,z+d),black,.003);
  },{page:'single_components_for_wiper_arm',exterior:true,direction:[.1,.8,s*.5]});
 }
 add('e36body:trunk:inner-panel','Hatch inner trim and latch aperture','e36body:trunk',['body','interior'],g=>{
  patch(g,black,(u,v)=>{
   const y=.66+u*.30,t=Math.max(0,Math.min(1,(y-.78)/.15)),z=(v*2-1)*(.42+.13*t*t*(3-2*t)),point=hatch([0,y,z],[-1,0,0]);
   if(!point)throw Error('Hatch trim leaves the outer-panel surface');
   return [point[0]+.012,y,z];
  },32,28);
  for(const y of [.70,.92])for(const s of [-1,1]){const point=hatch([0,y,s*.43],[-1,0,0]);cylinder(g,.004,.005,[point[0]+.015,y,s*.43],black,'x',20);}
 },{page:'trim_panel_luggage_compartment',cabin:true,direction:[-.5,.9,0]});
 add('e36bay:battery','Engine-bay battery case and top cover','e36assembly:cooling',['engine-bay','electrical'],g=>{
  box(g,[.245,.165,.168],[.965,.716,.548],black,.011);
  box(g,[.255,.015,.176],[.965,.805,.548],black,.006);
  for(let i=0;i<6;i++)cylinder(g,.010,.005,[.885+i*.031,.816,.548],black,'y',24);
 },{page:'battery',direction:[.15,.65,.4]});
 for(const [key,x]of [['positive',1.048],['negative',.882]])add('e36bay:battery-'+key,key+' battery terminal and lead','e36bay:battery',['engine-bay','electrical'],g=>{
  cylinder(g,.008,.020,[x,.820,.580],M.machined,'y',24);ring(g,.012,.008,.012,[x,.822,.580],M.steel,'y',32);
  tube(g,[[x,.824,.580],[x,.79,.62],[key==='positive'?1.05:.84,.73,.64]],.0065,M.rubber);
 },{page:'battery_cable',direction:[0,.5,.5]});
 add('e36bay:battery-clamp','Battery base clamp and retaining bolt','e36bay:battery',['engine-bay','electrical'],g=>{
  box(g,[.050,.012,.024],[.96,.64,.635],M.steel,.004);boltGeometry(fastenerFrame(g,[.96,.649,.635]),M,{diameter:.006,length:.030,af:.010});
 },{page:'battery',direction:[0,.3,.6]});
 add('e36bay:dme-enclosure','M42 engine-control enclosure and bulkhead cover','e36assembly:cooling',['engine-bay','electrical'],g=>{
  box(g,[.115,.145,.19],[.801,.746,.56],black,.008);box(g,[.123,.008,.20],[.801,.824,.56],black,.004);
 },{page:'control_unit_box',direction:[.1,.65,.4]});
 for(const s of [-1,1]){
  add('e36body:trunk:hinge-'+s,'Hatch roof hinge '+(s<0?'left':'right'),'e36body:trunk',['body'],g=>{
   box(g,[.060,.012,.035],[-1.25,1.312,s*.43],M.steel,.004);cylinder(g,.005,.050,[-1.25,1.307,s*.43],M.machined,'z',24);
  },{page:'trunk_lid_closing_system',exterior:true,direction:[-.3,.8,s*.3]});
  const fixed=[-1.67,.90,s*.57],moving=[-1.33,1.22,s*.56],axis=new Vector3(...moving).sub(new Vector3(...fixed)).normalize();
  for(const kind of ['barrel','rod']){
   const start=kind==='barrel'?fixed:new Vector3(...fixed).addScaledVector(axis,.20).toArray();
   const end=kind==='barrel'?new Vector3(...fixed).addScaledVector(axis,.22).toArray():moving;
   add('e36body:hatch-support-'+s+'-'+kind,(s<0?'Left':'Right')+' hatch gas-spring '+kind,'e36assembly:body',['body'],g=>tube(g,[start,end],kind==='barrel'?.010:.004,M[kind==='barrel'?'steel':'machined']),{page:'trunk_lid_closing_system',exterior:true,direction:[-.4,.5,s*.6],linkage:{panelId:'e36body:trunk',fixed,moving,kind,barrelLength:.22,overlap:.02}});
  }
 }
}

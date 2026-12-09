import * as T from 'three';
import {box,cylinder,ring,tube,lathe,surface} from './525i-visual-details.mjs';
import {pin,loft,along} from './525i-fabrication.mjs';
import {patch,bead} from './vehicle-surfaces.mjs';
export {T,box,cylinder,ring,tube,lathe,surface,pin,loft,along,patch,bead};
/** Orient an open sheet toward its visible face before compacting it. */
export function outward(mesh,direction){
 const geometry=mesh.geometry,index=geometry.index,normal=geometry.attributes.normal;
 const expected=new T.Vector3(...direction),sample=new T.Vector3();
 for(let i=0;i<normal.count;i++)sample.add(new T.Vector3().fromBufferAttribute(normal,i));
 if(sample.dot(expected)<0){for(let i=0;i<index.count;i+=3){const b=index.getX(i+1);index.setX(i+1,index.getX(i+2));index.setX(i+2,b);}geometry.computeVertexNormals();}
 return mesh;
}
const material=(name,color,metalness=.1,roughness=.5,extra={})=>new T.MeshPhysicalMaterial({name,color,metalness,roughness,...extra});
export const M={
 paint:material('E20_Body_Paint','#e3e5df',.05,.26,{clearcoat:1,clearcoatRoughness:.08}),
 iron:material('M10 cast iron','#343a3c',.68,.63), alloy:material('Cast aluminium','#a3a7a7',.72,.48),
 machined:material('Machined aluminium','#c5c9c9',.88,.27), steel:material('Zinc plated steel','#8b9698',.78,.38),
 chrome:material('Polished brightwork','#d8e0e1',1,.14), dark:material('Black enamel','#24292b',.45,.36),
 wheelSteel:material('Pressed steel wheel finish','#555d62',.74,.32,{clearcoat:.35}),
 rubber:material('Rubber','#151819',0,.87), trim:material('Black vinyl','#181a1b',0,.69), cloth:material('Seat cloth','#222323',0,.91),
 stitch:material('Dark upholstery stitching','#4c4c47',0,.85),
 carpet:material('Anthracite carpet','#262725',0,.98), glass:material('Clear automotive glass','#aec3c3',0,.07,{transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide}),
 amber:material('Amber lens','#da6009',.05,.18,{clearcoat:1}), red:material('Red lens','#9b111a',.05,.19,{clearcoat:1}),
 lens:material('Headlamp lens','#d4e0df',.12,.15,{clearcoat:1,transparent:true,opacity:.7}),
 white:material('Reverse lamp','#e4e0d4',.05,.25), rotor:material('Brake swept face','#92989b',.85,.32),
 copper:material('Copper tubing','#9f6f47',.75,.45), hot:material('Turbine iron','#554e47',.75,.74),
 gasket:material('Compressed gasket','#5b625d',.16,.9), paper:material('Filter paper','#bea576',0,.93),
 blue:material('Motorsport light blue','#287abd',.04,.28,{clearcoat:.8}), navy:material('Motorsport dark blue','#302a69',.04,.28,{clearcoat:.8}),
 stripeRed:material('Motorsport red','#c12c29',.04,.28,{clearcoat:.8}), fascia:material('Turbo red instrument panel','#a72224',.08,.46),
 reservoir:material('Reservoir polymer','#c5c3a8',0,.46), wire:material('Harness wrapping','#252723',0,.8),
};
for(const key of ['alloy','iron','dark','trim','rubber'])M[key].userData.e34LoreFinish=key;
M.cloth.userData.e34LoreFinish='cloth';
export function hardware(g,at,axis='y',radius=.005,length=.014){
 cylinder(g,radius*.59,length,at,M.steel,axis,12);
 const head=[...at];head[{x:0,y:1,z:2}[axis]]+=length*.5;
 cylinder(g,radius,radius*.65,head,M.steel,axis,6);
 ring(g,radius*1.08,radius*.61,.0016,head,M.steel,axis,16);
}
export function spring(g,from,to,radius,wire=.003,turns=7){
 along(g,from,to,(frame,length)=>{
  const points=[];for(let i=0;i<=turns*24;i++){const t=i/(turns*24),a=t*turns*2*Math.PI;points.push([radius*Math.cos(a),length*t,radius*Math.sin(a)]);}
  tube(frame,points,wire,M.steel,Math.min(180,turns*24));
 });
}
export function gear(g,radius,width,at,axis='x',teeth=28,material=M.steel){
 const shape=new T.Shape();
 for(let i=0;i<teeth*4;i++){
  const angle=i/(teeth*4)*Math.PI*2,r=radius*(i%4===1||i%4===2?1:.91),x=r*Math.cos(angle),y=r*Math.sin(angle);
  if(!i)shape.moveTo(x,y);else shape.lineTo(x,y);
 }
 shape.closePath();const hole=new T.Path();hole.absarc(0,0,radius*.25,0,Math.PI*2,true);shape.holes.push(hole);
 const geo=new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:true,bevelSize:.0007,bevelThickness:.0007,bevelSegments:1,steps:1});geo.translate(0,0,-width/2);
 if(axis==='x')geo.rotateY(Math.PI/2);if(axis==='y')geo.rotateX(-Math.PI/2);
 const mesh=new T.Mesh(geo,material);mesh.position.fromArray(at);g.add(mesh);return mesh;
}
export function volute(g,center,hand,material){
 const [x,y,z]=center;
 patch(g,material,(u,v)=>{
  const theta=u*Math.PI*2,section=.013+u*.015,r=.047+u*.023;
  return [x+Math.sin(v*Math.PI*2)*section*.87,y+Math.cos(theta)*(r+Math.cos(v*Math.PI*2)*section),z+hand*Math.sin(theta)*(r+Math.cos(v*Math.PI*2)*section)];
 },72,16);
 ring(g,.049,.028,.009,[x+.018,y,z],M.machined,'x',40);
}
export function impeller(g,at,radius,hand=1){
 const [x,y,z]=at;cylinder(g,.009,.033,at,M.machined,'x',20,.004);
 for(let blade=0;blade<12;blade++)patch(g,M.machined,(u,v)=>{
  const r=.008+u*(radius-.008),a=blade*Math.PI/6+hand*(.20+u*.8)+v*.05;
  return [x+.018*(1-u)+Math.sin(v*Math.PI)*.0015,y+r*Math.cos(a),z+r*Math.sin(a)];
 },10,3);
}
export function roundel(g,at,axis='x',radius=.022){
 cylinder(g,radius,.003,at,M.chrome,axis,40);const p=[...at];p[{x:0,y:1,z:2}[axis]]+=.002;
 cylinder(g,radius*.9,.003,p,M.dark,axis,40);
 for(let i=0;i<4;i++){
  const s=new T.Shape();s.moveTo(0,0);s.absarc(0,0,radius*.67,i*Math.PI/2,(i+1)*Math.PI/2,false);s.closePath();
  const geo=new T.ShapeGeometry(s,12);if(axis==='x')geo.rotateY(Math.PI/2);if(axis==='y')geo.rotateX(-Math.PI/2);
  const o=new T.Mesh(geo,i%2?M.white:M.blue);o.position.fromArray(p);o.position[{x:'x',y:'y',z:'z'}[axis]]+=.002;g.add(o);
 }
}

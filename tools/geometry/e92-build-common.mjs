import * as T from 'three';
import {box,cylinder,ring,tube,lathe,surface} from './525i-visual-details.mjs';
import {pin,loft,along} from './525i-fabrication.mjs';
import {patch,bead} from './vehicle-surfaces.mjs';
export {T,box,cylinder,ring,tube,lathe,surface,pin,loft,along,patch,bead};
export function formedLine(g,points,r,material,segments=48){
 const path=new T.CurvePath();for(let i=1;i<points.length;i++)path.add(new T.LineCurve3(new T.Vector3(...points[i-1]),new T.Vector3(...points[i])));
 const mesh=new T.Mesh(new T.TubeGeometry(path,segments,r,8,false),material);g.add(mesh);return mesh;
}
const mat=(name,color,metalness=.1,roughness=.5,extra={})=>new T.MeshPhysicalMaterial({name,color,metalness,roughness,...extra});
export const M={
 paint:mat('E92_Body_Paint','#5f6061',.34,.27,{clearcoat:1,clearcoatRoughness:.065}),
 alloy:mat('N54 cast aluminium','#989e9d',.72,.49),machined:mat('Machined aluminium','#c4cccc',.92,.24),
 iron:mat('Iron and steel castings','#454a4b',.72,.64),steel:mat('Zinc plated fasteners','#929c9d',.82,.34),
 polished:mat('Polished compressor and wheel lips','#d4dadb',1,.12),dark:mat('Black coated metal','#141819',.10,.48),
 glossBlack:mat('Gloss black kidney blades','#080c0d',.05,.15,{clearcoat:.85,clearcoatRoughness:.10}),
 trim:mat('Graphite cabin moulding','#171a1b',0,.70),rubber:mat('Rubber','#141719',0,.9),
 leather:mat('Red leather upholstery','#913329',0,.43,{clearcoat:.15,clearcoatRoughness:.55}),
 stitch:mat('Red-brown upholstery stitching','#b35c48',0,.78),screen:mat('Unlit display glass','#080f13',.08,.14,{clearcoat:1}),
 carpet:mat('Anthracite carpet','#222525',0,.97),suede:mat('Black suede','#202222',0,.98),
 glass:mat('Automotive glass','#354248',0,.075,{transparent:true,opacity:.52,depthWrite:false,side:T.DoubleSide}),
 projectorLens:mat('Convex projector optics','#607786',.12,.08,{transparent:true,opacity:.88,clearcoat:1}),
 lens:mat('Clear polycarbonate lamp lens','#718087',.08,.12,{transparent:true,opacity:.22,depthWrite:false,clearcoat:1}),
 lamp:mat('White LED light guides','#e4e7d9',.04,.23,{emissive:'#444b42',emissiveIntensity:.25}),
 blue:mat('Roundel blue','#2673ae',.08,.25),white:mat('Roundel white','#e2e6e4',.08,.25),
 redLed:mat('Red LED light guides','#d51b2c',.02,.28,{emissive:'#5e0710',emissiveIntensity:.35}),
 red:mat('Red LED lamp lenses','#970f19',.05,.2,{clearcoat:1}),amber:mat('Amber indicator','#d47c14',.05,.24),
 hot:mat('Turbine cast iron','#5d5147',.7,.74),gasket:mat('Composite seals','#505d52',.1,.95),
 copper:mat('Copper conductors','#a77547',.8,.4),gold:mat('Warm wheel centre finish','#9d8b53',.8,.26),
 reservoir:mat('Fluid reservoir polymer','#bfc6b7',0,.55),rotor:mat('Brake friction surface','#909899',.85,.35),
 carbon:mat('Carbon fibre twill','#252b2c',.05,.38,{clearcoat:1,clearcoatRoughness:.12}),
 blanket:mat('Woven turbine blanket','#494235',.18,.94),wire:mat('Harness cloth wrap','#242622',0,.95),
};
for(const key of ['alloy','iron','dark','trim','leather','rubber'])M[key].userData.e34LoreFinish=key;
M.suede.userData.e34LoreFinish='cloth';
M.carbon.userData.e34LoreSurface='carbon-twill';M.blanket.userData.e34LoreSurface='heat-blanket';
export function hardware(g,at,axis='y',r=.005,length=.018){
 cylinder(g,r*.58,length,at,M.steel,axis,10);const head=[...at];head[{x:0,y:1,z:2}[axis]]+=length*.5;
 cylinder(g,r,r*.63,head,M.steel,axis,6);ring(g,r*1.07,r*.58,.0013,head,M.steel,axis,16);
}
export function flange(g,at,axis='x',radius=.045,inner=.033,count=6,material=M.machined){
 ring(g,radius,inner,.009,at,material,axis,32);
 for(let i=0;i<count;i++){const a=i*2*Math.PI/count,p=[...at],j={x:[1,2],y:[0,2],z:[0,1]}[axis];p[j[0]]+=Math.cos(a)*radius*.88;p[j[1]]+=Math.sin(a)*radius*.88;hardware(g,p,axis,.0035,.018);}
}
export function spring(g,from,to,r,wire=.003,turns=7){along(g,from,to,(frame,length)=>{
 tube(frame,Array.from({length:turns*20+1},(_,i)=>{const a=i*Math.PI/10;return[r*Math.cos(a),length*i/(turns*20),r*Math.sin(a)];}),wire,M.steel,turns*20);
});}
export function gear(g,r,w,at,axis='x',teeth=28){
 const shape=new T.Shape();for(let i=0;i<teeth*4;i++){const a=i*Math.PI/(teeth*2),rr=r*(i%4===1||i%4===2?1:.91);if(i)shape.lineTo(rr*Math.cos(a),rr*Math.sin(a));else shape.moveTo(rr*Math.cos(a),rr*Math.sin(a));}
 shape.closePath();const hole=new T.Path();hole.absarc(0,0,r*.25,0,Math.PI*2,true);shape.holes.push(hole);
 const geo=new T.ExtrudeGeometry(shape,{depth:w,bevelEnabled:false,curveSegments:12});geo.translate(0,0,-w/2);if(axis==='x')geo.rotateY(Math.PI/2);if(axis==='y')geo.rotateX(-Math.PI/2);
 const mesh=new T.Mesh(geo,M.steel);mesh.position.fromArray(at);g.add(mesh);
}
export function wheelImpeller(g,at,r,hand=1){
 cylinder(g,r*.16,.026,at,M.machined,'x',20,r*.07);
 for(let i=0;i<12;i++)patch(g,M.machined,(u,v)=>{const rr=r*(.15+.85*u),a=i*Math.PI/6+hand*(u*.9+v*.09);return[at[0]+.025*(1-u)+.002*Math.sin(v*Math.PI),at[1]+rr*Math.cos(a),at[2]+rr*Math.sin(a)];},12,3);
}
export function volute(g,at,r,material,hand=1){
 patch(g,material,(u,v)=>{const a=u*Math.PI*2,section=r*(.19+.24*u),radius=r*(.70+.30*u);return[at[0]+Math.sin(v*Math.PI*2)*section,at[1]+Math.cos(a)*(radius+Math.cos(v*Math.PI*2)*section),at[2]+hand*Math.sin(a)*(radius+Math.cos(v*Math.PI*2)*section)];},64,14);
}
export function facing(mesh,direction){
 const n=mesh.geometry.attributes.normal,sum=new T.Vector3();for(let i=0;i<n.count;i++)sum.add(new T.Vector3().fromBufferAttribute(n,i));
 if(sum.dot(new T.Vector3(...direction))<0){const idx=mesh.geometry.index;for(let i=0;i<idx.count;i+=3){const b=idx.getX(i+1);idx.setX(i+1,idx.getX(i+2));idx.setX(i+2,b);}mesh.geometry.computeVertexNormals();}return mesh;
}
export function roundel(g,at,axis='x',r=.026){
 cylinder(g,r,.003,at,M.polished,axis,36);const offset=axis==='x'?0:1,p=[...at];p[offset]+=.002;cylinder(g,r*.91,.003,p,M.dark,axis,36);
 for(let i=0;i<4;i++){const shape=new T.Shape();shape.moveTo(0,0);shape.absarc(0,0,r*.67,i*Math.PI/2,(i+1)*Math.PI/2,false);shape.closePath();const geometry=new T.ShapeGeometry(shape,12);if(axis==='x')geometry.rotateY(-Math.PI/2);if(axis==='y')geometry.rotateX(-Math.PI/2);const mesh=new T.Mesh(geometry,i%2?M.white:M.blue);mesh.position.fromArray(p);mesh.position.setComponent(offset,p[offset]+(axis==='x'?-.004:.004));g.add(mesh);}
}
export const wheelbase=2.760;
export const engineFrame=new T.Matrix4().makeRotationX(Math.PI/6).setPosition(1.10,.405,0);
export const enginePoint=p=>new T.Vector3(...p).applyMatrix4(engineFrame).toArray();
export const cylinderStations=Array.from({length:6},(_,i)=>(2.5-i)*.091);
export function enginePart(api,id,name,draw,options={}){
 return api.add('n54:'+id,name,g=>{const local=new T.Group();draw(local);local.applyMatrix4(engineFrame);g.add(local);},{parent:'n54:engine',systems:['system:engine'],sources:['bmw-n54'],mount:'engine-bay',...options});
}

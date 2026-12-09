import {TessellateModifier} from 'three/addons/modifiers/TessellateModifier.js';
import {T,M,box,cylinder,ring,tube,pin,patch,bead,hardware,outward} from './2002-turbo-common.mjs';
import {bumperPoint,bumperFace} from './vehicle-surfaces.mjs';

function roundedRect(shape,x,y,width,height,r){
 shape.moveTo(x+r,y);shape.lineTo(x+width-r,y);shape.quadraticCurveTo(x+width,y,x+width,y+r);shape.lineTo(x+width,y+height-r);shape.quadraticCurveTo(x+width,y+height,x+width-r,y+height);shape.lineTo(x+r,y+height);shape.quadraticCurveTo(x,y+height,x,y+height-r);shape.lineTo(x,y+r);shape.quadraticCurveTo(x,y,x+r,y);shape.closePath();
}

const airDamProfile={front:1,x:1.990,width:.785,radius:.12,sideEnd:1.59,yMin:.15,yMax:.51,crown:.008,bow:.012};

/** The face, side returns, stripes and openings share one air-dam surface. */
export function turboAirDam(g){
 const profile=airDamProfile;
 const frontHalf=.665;
 function frontSheet(low,high,material,solid){
  const shape=new T.Shape();roundedRect(shape,-frontHalf,low,frontHalf*2,high-low,.003);
  if(low<.26&&high>.33){const slot=new T.Path();roundedRect(slot,-.29,.26,.58,.07,.010);shape.holes.push(slot);const circle=new T.Path();circle.absarc(.44,.295,.027,0,Math.PI*2,true);shape.holes.push(circle);}
  const base=solid?new T.ExtrudeGeometry(shape,{depth:.003,bevelEnabled:false,curveSegments:12}):new T.ShapeGeometry(shape,12);
  const geo=new TessellateModifier(.055,8).modify(base);base.dispose();const a=geo.attributes.position;
  for(let i=0;i<a.count;i++){
   const y=a.getY(i),v=(y-profile.yMin)/(profile.yMax-profile.yMin),limit=Math.abs(bumperPoint(profile,.18,v)[2]);
   const z=-a.getX(i)*limit/frontHalf,x=bumperFace(profile,y,z)[0]+(solid?a.getZ(i)-.003:.0015);
   a.setXYZ(i,x,y,z);
  }
  geo.computeVertexNormals();g.add(new T.Mesh(geo,material));
 }
 frontSheet(.15,.51,M.paint,true);
 const spans=[[0,.18],[.82,1]];
 const surface=(u,v,lift=0)=>{
  const p=new T.Vector3(...bumperPoint(profile,u,v));
  if(lift){const du=new T.Vector3(...bumperPoint(profile,Math.min(1,u+.001),v)).sub(new T.Vector3(...bumperPoint(profile,Math.max(0,u-.001),v))),dv=new T.Vector3(...bumperPoint(profile,u,Math.min(1,v+.001))).sub(new T.Vector3(...bumperPoint(profile,u,Math.max(0,v-.001))));p.addScaledVector(dv.cross(du).normalize(),lift);}
  return p.toArray();
 };
 for(const [a,b]of spans)outward(patch(g,M.paint,(u,v)=>surface(a+(b-a)*u,v),34,18),[1,0,0]);
 for(const [mat,low,high]of [[M.blue,.373,.392],[M.navy,.252,.373],[M.stripeRed,.235,.252]]){
  frontSheet(low,high,mat,false);
  for(const [a,b]of spans)outward(patch(g,mat,(u,v)=>surface(a+(b-a)*u,(low+(high-low)*v-.15)/.36,.0015),34,4),[1,0,0]);
 }
 // Open cooling slot, with a recessed frame and grille rather than a painted rectangle.
 for(const y of [.263,.327])box(g,[.045,.006,.56],[1.966,y,0],M.dark,.001);
 for(const z of [-.282,.282])box(g,[.045,.06,.006],[1.966,.295,z],M.dark,.001);
 for(let i=0;i<19;i++)pin(g,[1.964,.266,-.27+i*.03],[1.964,.324,-.27+i*.03],.0013,M.dark,6);
 ring(g,.027,.023,.050,[1.965,.295,-.44],M.dark,'x',36);
}

/** Door fittings reference the same skin used to form the inner panel. */
export function turboDoorFittings({add,bodyPoint},door,side){
 const s=side==='left'?-1:1;
 add(door+':exterior-mirror','Exterior mirror, mounting stem and glass',g=>{
  const mount=bodyPoint(.33,.838,s,.003);
  box(g,[.065,.013,.028],mount,M.chrome,.005);
  pin(g,mount,[.33,.907,s*.824],.0065,M.chrome,18);
  box(g,[.075,.073,.126],[.324,.933,s*.825],M.chrome,.012);
  box(g,[.003,.061,.114],[.285,.933,s*.825],M.rubber,.008);
  const mirror=new T.MeshPhysicalMaterial({name:'Rear-view mirror glass',color:'#b8c1c3',metalness:1,roughness:.055});
  box(g,[.002,.053,.106],[.283,.933,s*.825],mirror,.006);
 },{parent:door,systems:['system:body'],shift:[0,.4,s*.5],basis:'photo-matched'});
 add(door+':exterior-door-handle','Exterior door handle and lock',g=>{
  const points=Array.from({length:16},(_,i)=>bodyPoint(-.375+i*.15/15,.818,s,.005+.012*Math.sin(i/15*Math.PI)));
  tube(g,points,.006,M.chrome,24);
  for(const x of [-.375,-.225]){
   const p=bodyPoint(x,.818,s,.004);box(g,[.023,.021,.009],p,M.chrome,.005);
  }
  const lock=bodyPoint(-.208,.815,s,.007);cylinder(g,.0075,.010,lock,M.chrome,'z',20);box(g,[.003,.0015,.001],[lock[0],lock[1],lock[2]+s*.006],M.dark,.0002);
 },{parent:door,systems:['system:body'],shift:[0,.3,s*.6],basis:'photo-matched'});
}

export function turboArch({add,bodyPoint},body,side,axle,x){
 const s=side==='left'?-1:1,id=`e20:body:flare-${axle}-${side}`,roots=new Map();
 const point=(u,v)=>{
  const angle=(.015+u*.97)*Math.PI;let saved=roots.get(u),root=saved?.root,radius=saved?.radius??.405;
  if(!saved){for(;radius<=.49;radius+=.005){root=bodyPoint(x+Math.cos(angle)*radius,.295+Math.sin(angle)*radius,s,.002,false);if(root)break;}
   if(!root&&axle==='front'&&angle<Math.PI/4){
    radius=.405;const xx=x+Math.cos(angle)*radius,yy=.295+Math.sin(angle)*radius,v=(yy-airDamProfile.yMin)/(airDamProfile.yMax-airDamProfile.yMin);let lo=0,hi=.18;
    for(let i=0;i<20;i++){const mid=(lo+hi)/2;if(bumperPoint(airDamProfile,mid,v)[0]<xx)lo=mid;else hi=mid;}
    const p=bumperPoint(airDamProfile,(lo+hi)/2,v);root=[xx,yy,s*(Math.abs(p[2])+.002)];
   }
   if(!root)throw new Error(`Wheel-arch extension has no mounting surface: ${axle} ${side} ${u}`);roots.set(u,{root,radius});}
  const z0=Math.abs(root[2]),lip=Math.min(.806,z0+.028),blend=(1-v)**.7,r=.347+(radius-.347)*v;
  return[x+Math.cos(angle)*r,.295+Math.sin(angle)*r,s*(z0+(lip-z0)*blend)];
 };
 add(id,`${axle==='front'?'Front':'Rear'} bolt-on wheel-arch extension`,g=>{
  outward(patch(g,M.paint,point,64,12),[0,0,s]);
  bead(g,M.rubber,u=>point(u,1),.002,64);bead(g,M.paint,u=>point(u,0),.004,64);
 },{parent:body,systems:['system:body'],shift:[axle==='front'?.2:-.2,.1,s*.65],basis:'photo-matched'});
 for(let i=0;i<9;i++)add(`${id}:screw-${i+1}`,'Wheel-arch extension fixing screw',g=>{
  const p=point(.04+i*.115,.91);p[2]+=s*.002;hardware(g,p,'z',.003,.008);
 },{parent:id,systems:['system:body'],shift:[0,.1,s*.8],basis:'photo-matched'});
}

export function turboRearLamp(g,side,rearPoint){
 const s=side==='left'?-1:1;
 const fitted=(height,width,y,z,depth,thickness,material,r=.003)=>{
  const mesh=box(g,[thickness,height,width],[depth,y,z],material,r),a=mesh.geometry.attributes.position;
  for(let i=0;i<a.count;i++){
   const yy=a.getY(i)+y,zz=a.getZ(i)+z,d=a.getX(i)+depth;
   a.setXYZ(i,rearPoint(yy,zz)[0]-d,yy,zz);
  }
  mesh.position.set(0,0,0);mesh.geometry.computeVertexNormals();
 };
 fitted(.176,.386,.652,s*.501,.007,.014,M.rubber,.009);
 fitted(.176,.386,.652,s*.501,.014,.005,M.chrome,.009);
 for(const [height,width,y,z,material]of [
  [.151,.076,.652,s*.648,M.amber],
  [.054,.273,.700,s*.468,M.red],
  [.032,.273,.653,s*.468,M.white],
  [.056,.273,.606,s*.468,M.red],
 ]){
  fitted(height,width,y,z,.021,.012,material,.004);
  const n=Math.max(5,Math.round(width/.009));
  for(let k=0;k<n;k++){
   const zz=z+(k/(n-1)-.5)*(width-.008),points=Array.from({length:10},(_,i)=>rearPoint(y-height*.45+i*height*.90/9,zz,.028));
   g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),3,.00045,6,false),material));
  }
 }
 for(const z of [s*.321,s*.681]){
  const at=rearPoint(.652,z,.021);hardware(g,at,'x',.002,.007);
 }
}

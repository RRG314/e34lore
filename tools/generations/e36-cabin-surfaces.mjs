import {CylinderGeometry,ExtrudeGeometry,Group,Mesh,Shape,TorusGeometry,Vector3} from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {patch,lerp,smooth,bead} from '../geometry/vehicle-surfaces.mjs';
import fit from '../../data/digital-twin/e36-325i-cabin.json' with {type:'json'};
import {sideWidth} from './e36-325i-body.mjs';

export {fit};
export const radians=degrees=>degrees*Math.PI/180;
export function placed(parent,at,angle=0){const g=new Group();g.position.fromArray(at);g.rotation.z=angle;parent.add(g);return g;}
export function rod(g,a,b,r,material,sides=10){
 const start=new Vector3(...a),end=new Vector3(...b),length=start.distanceTo(end);
 if(length<1e-6)return;
 const mesh=new Mesh(new CylinderGeometry(r,r,length,sides),material);
 mesh.position.copy(start).add(end).multiplyScalar(.5);
 mesh.quaternion.setFromUnitVectors(new Vector3(0,1,0),end.sub(start).normalize());g.add(mesh);return mesh;
}
export function rect(width,height,radius=.008){
 const r=Math.min(radius,width/2,height/2),points=[];
 for(const [z,y,start]of [[width/2-r,height/2-r,0],[-width/2+r,height/2-r,90],[-width/2+r,-height/2+r,180],[width/2-r,-height/2+r,270]]){
  for(let i=0;i<=4;i++){const a=radians(start+i*90/4);points.push([z+r*Math.cos(a),y+r*Math.sin(a)]);}
 }
 return points;
}
export function solid(g,outline,depth,at,material,crown=.002){
 const bevel=Math.min(crown,depth*.24),zs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]),width=Math.max(...zs)-Math.min(...zs),height=Math.max(...ys)-Math.min(...ys),cy=(Math.max(...ys)+Math.min(...ys))/2,cz=(Math.max(...zs)+Math.min(...zs))/2;
 const shape=new Shape();outline.forEach(([z,y],i)=>shape[i?'lineTo':'moveTo'](-(cz+(z-cz)*(1-2*bevel/width)),cy+(y-cy)*(1-2*bevel/height)));shape.closePath();
 let geometry=new ExtrudeGeometry(shape,{depth:Math.max(.0001,depth-2*bevel),bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:5,steps:1});
 geometry.translate(0,0,-depth/2+bevel);geometry.rotateY(Math.PI/2);
 geometry.deleteAttribute('normal');geometry.deleteAttribute('uv');const welded=mergeVertices(geometry,.000001);geometry.dispose();geometry=welded;geometry.computeVertexNormals();
 const mesh=new Mesh(geometry,material);mesh.position.fromArray(at);g.add(mesh);return mesh;
}
export function torus(g,radius,tube,at,material){const geometry=new TorusGeometry(radius,tube,12,80);geometry.rotateY(Math.PI/2);const mesh=new Mesh(geometry,material);mesh.position.fromArray(at);g.add(mesh);return mesh;}
export function doorPoint(u,y,side,inset=.028){
 const d=fit.door,edge=d.frontEdge;
 const found=edge?.findIndex(p=>p[0]>=y),i=edge?(found<0?edge.length-1:Math.max(1,found)):0,a=edge?.[i-1],b=edge?.[i];
 const front=edge?lerp(a[1],b[1],Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])))):d.frontIntercept+d.frontSlope*y;
 const x=lerp(d.rearIntercept+d.rearSlope*y+.004,front-.006,u);
 return[x,y,side*(sideWidth(x,y)-inset)];
}
export function doorTrace(g,material,side,points,inset=.03,r=.002){
 bead(g,material,t=>{
  const index=t*(points.length-1),a=Math.min(points.length-2,Math.floor(index)),f=index-a;
  return doorPoint(lerp(points[a][0],points[a+1][0],f),lerp(points[a][1],points[a+1][1],f),side,inset);
 },r,points.length*10);
}
// The moulding has its own inner surface; it does not inherit the exterior shoulder.
export function doorTrimPoint(u,y,side,depth=0){
 const p=doorPoint(u,y,side,0),inner=.758-.035*smooth((y-.52)/.40)-.006*Math.sin(u*Math.PI);
 p[2]=side*(Math.min(Math.abs(p[2])-.017,inner)-depth);return p;
}
export function doorMoulding(g,material,side,outline,depth,thickness=.008,bevel=.003){
 const length=1.21,shape=new Shape();outline.forEach(([u,y],i)=>shape[i?'lineTo':'moveTo'](u*length,y));shape.closePath();
 const geometry=new ExtrudeGeometry(shape,{depth:Math.max(.001,thickness-2*bevel),bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:5,steps:1});
 const p=geometry.attributes.position;
 for(let i=0;i<p.count;i++)p.setXYZ(i,...doorTrimPoint(p.getX(i)/length,p.getY(i),side,depth+p.getZ(i)));
 geometry.deleteAttribute('normal');geometry.deleteAttribute('uv');const welded=mergeVertices(geometry,.000001);geometry.dispose();welded.computeVertexNormals();g.add(new Mesh(welded,material));
}
export function columnPoint(distance,lateral=0,vertical=0){
 const angle=radians(fit.steeringWheel.tiltDegrees),[x,y,z]=fit.steeringWheel.center;
 return[x+Math.cos(angle)*distance-Math.sin(angle)*vertical,y+Math.sin(angle)*distance+Math.cos(angle)*vertical,z+lateral];
}
export function pillarPoint(y,side,inset=.025){
 const path=fit.bPillar.path,found=path.findIndex(point=>point[0]>=y),index=found<0?path.length-1:Math.max(1,found);
 const a=path[index-1],b=path[index],t=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])));
 return[fit.door.rearIntercept+fit.door.rearSlope*y-fit.bPillar.width/2-.006,y,side*(lerp(a[1],b[1],t)-inset)];
}
export function carpetHeight(x,z){
 const rear=.177*(1-smooth((x+1.20)/.20)),toe=.215*smooth((x-.35)/.33);
 const sill=.054*smooth((Math.abs(z)-.610)/.125);
 return .239+rear+toe+sill;
}
const segments={a:[[0,1],[.6,1]],b:[[.6,1],[.6,.5]],c:[[.6,.5],[.6,0]],d:[[.6,0],[0,0]],e:[[0,0],[0,.5]],f:[[0,.5],[0,1]],g:[[0,.5],[.6,.5]]};
const digits=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abfgcd'];
const glyphs={
 A:[[[0,0],[.3,1],[.6,0]],[[.12,.4],[.48,.4]]],B:[[[0,0],[0,1],[.4,1],[.6,.8],[.4,.5],[0,.5]],[[.4,.5],[.6,.25],[.4,0],[0,0]]],
 C:[[[.6,.9],[.45,1],[.1,1],[0,.85],[0,.15],[.1,0],[.45,0],[.6,.1]]],D:[[[0,0],[0,1],[.35,1],[.6,.8],[.6,.2],[.35,0],[0,0]]],
 E:[[[.6,1],[0,1],[0,0],[.6,0]],[[0,.5],[.5,.5]]],F:[[[0,0],[0,1],[.6,1]],[[0,.5],[.5,.5]]],G:[[[.6,.85],[.45,1],[.1,1],[0,.8],[0,.2],[.1,0],[.6,0],[.6,.5],[.35,.5]]],
 H:[[[0,0],[0,1]],[[.6,0],[.6,1]],[[0,.5],[.6,.5]]],I:[[[.3,0],[.3,1]]],K:[[[0,0],[0,1]],[[.6,1],[0,.45],[.6,0]]],L:[[[0,1],[0,0],[.6,0]]],
 M:[[[0,0],[0,1],[.3,.5],[.6,1],[.6,0]]],N:[[[0,0],[0,1],[.6,0],[.6,1]]],O:[[[.1,0],[0,.15],[0,.85],[.1,1],[.5,1],[.6,.85],[.6,.15],[.5,0],[.1,0]]],
 P:[[[0,0],[0,1],[.45,1],[.6,.8],[.6,.6],[.45,.5],[0,.5]]],R:[[[0,0],[0,1],[.45,1],[.6,.8],[.6,.6],[.45,.5],[0,.5]],[[.3,.5],[.6,0]]],
 S:[[[.6,.85],[.4,1],[.1,1],[0,.75],[.1,.55],[.5,.45],[.6,.2],[.5,0],[.15,0],[0,.15]]],T:[[[0,1],[.6,1]],[[.3,1],[.3,0]]],U:[[[0,1],[0,.15],[.1,0],[.5,0],[.6,.15],[.6,1]]],
 V:[[[0,1],[.3,0],[.6,1]]],W:[[[0,1],[.1,0],[.3,.5],[.5,0],[.6,1]]],X:[[[0,1],[.6,0]],[[.6,1],[0,0]]],Y:[[[0,1],[.3,.5],[.6,1]],[[.3,.5],[.3,0]]],
 '-':[[[0,.5],[.6,.5]]],'/':[[[0,0],[.6,1]]],'.':[[[.25,0],[.30,0]]],':':[[[.28,.25],[.3,.25]],[[.28,.75],[.3,.75]]]
};
export function text(g,value,at,height,material){
 const total=value.length*.82*height;
 for(let i=0;i<value.length;i++){
  const ch=value[i].toUpperCase(),strokes=/\d/.test(ch)?[...digits[Number(ch)]].map(k=>segments[k]):glyphs[ch]||[];
  for(const stroke of strokes)for(let j=0;j<stroke.length-1;j++){
   const p=([z,y])=>[at[0],at[1]+y*height-height/2,at[2]+total/2-i*.82*height-z*height];
   rod(g,p(stroke[j]),p(stroke[j+1]),height*.045,material,5);
  }
 }
}
function seamDepth(z){return .0045*Math.exp(-(((Math.abs(z)-.152)/.009)**2));}
export function frontCushion(g,leather,insert,seam){
 const top=(u,v)=>{
  const lateral=2*v-1,z=lateral*(.236-.012*Math.abs(2*u-1)**6),x=lerp(-.245,.245,u)-.016*Math.abs(lateral)**8*(2*u-1);
  const y=.040+.048*smooth((Math.abs(lateral)-.60)/.34)-.015*Math.abs(2*u-1)**6+.010*u-seamDepth(z);
  return[x,y,z];
 };
 patch(g,leather,top,42,36);
 const edge=t=>{const s=t*4,k=Math.min(3,Math.floor(s)),f=s-k;return k===0?top(0,f):k===1?top(f,1):k===2?top(1,1-f):top(1-f,0);};
 patch(g,leather,(u,v)=>{const[x,y,z]=edge(u);return[x*(1-.04*v),lerp(y,-.061,v),z*(1-.065*v)];},88,12);
 patch(g,leather,(u,v)=>{const[x,,z]=edge(u);return[x*.96*v,-.061,z*.935*v];},72,6);
 patch(g,insert,(u,v)=>{const p=top(.06+.88*u,.19+.62*v);return[p[0],p[1]+.001,p[2]];},38,28);
 for(const u of [.34,.68])bead(g,seam,v=>{const p=top(u,.19+.62*v);return[p[0],p[1]+.0018,p[2]];},.0008,28);
 for(const v of [.19,.81])bead(g,seam,u=>{const p=top(.045+.91*u,v);return[p[0],p[1]+.0015,p[2]];},.0010,36);
 bead(g,seam,u=>{const[x,y,z]=edge(u);return[x,y-.012,z*1.003];},.0012,88);
}
export function frontBackrest(g,leather,insert,seam){
 const outline=[[-.191,-.041],[-.216,-.022],[-.225,.035],[-.222,.310],[-.211,.433],[-.193,.480],[-.168,.490],[.168,.490],[.193,.480],[.211,.433],[.222,.310],[.225,.035],[.216,-.022],[.191,-.041]];
 solid(g,outline,.106,[-.014,0,0],leather,.009);
 const face=(u,v)=>{
  const lateral=2*v-1,width=.217-.025*smooth((u-.70)/.30),z=width*lateral;
  const roll=Math.sin(Math.PI*u)**.45*Math.cos(lateral*Math.PI/2)**.5;
  const bolster=.043*Math.exp(-(((Math.abs(lateral)-.77)/.18)**2));
  return[.039+roll*(.008+bolster)-seamDepth(z),lerp(-.023,.479,u),z];
 };
 patch(g,leather,face,44,48);
 patch(g,insert,(u,v)=>{const p=face(.08+.80*u,.18+.64*v);return[p[0]+.0007,p[1],p[2]];},36,30);
 for(const u of [.34,.66])bead(g,seam,v=>{const p=face(u,.18+.64*v);return[p[0]+.0013,p[1],p[2]];},.00065,28);
 for(const v of [.18,.82])bead(g,seam,u=>{const p=face(.07+.82*u,v);return[p[0]+.0012,p[1],p[2]];},.00085,36);
}
export function headrest(g,leather,seam){
 const outline=rect(.270,.180,.035);
 solid(g,outline,.103,[0,0,0],leather,.014);
 for(const side of [-1,1])bead(g,seam,t=>[-.043,lerp(-.057,.057,t),side*.131],.0008,20);
}
export function rearCushion(g,leather,seam){
 const cushion=fit.rearSeat.cushion;
 const p=(u,v)=>{const z=lerp(-.635,.635,v),x=lerp(cushion.rearX,cushion.frontX,u),bucket=Math.exp(-(((Math.abs(z)-.34)/.18)**4));return[x,.493-.032*Math.sin(u*Math.PI)*bucket+.020*(Math.abs(z)/.635)**8,z];};
 patch(g,leather,p,40,64);
 for(const end of [0,1])patch(g,leather,(u,v)=>{const[x,y,z]=p(end,u);return[x,lerp(y,.419,v),z];},64,9);
 for(const end of [0,1])patch(g,leather,(u,v)=>{const[x,y,z]=p(u,end);return[x,lerp(y,.419,v),z];},40,9);
 patch(g,leather,(u,v)=>[lerp(cushion.rearX,cushion.frontX,u),.419,lerp(-.635,.635,v)],30,42);
 for(const z of [-.49,-.18,.18,.49])bead(g,seam,u=>{const[x,y]=p(.06+.88*u,(z+.635)/1.27);return[x,y+.0015,z];},.001,36);
 for(const side of [-1,1])for(const u of [.34,.68])bead(g,seam,v=>{const z=side*lerp(.18,.49,v),[x,y]=p(u,(z+.635)/1.27);return[x,y+.0015,z];},.0008,28);
}
export function rearBackrest(g,leather,seam,halfWidth=.304,backing=leather){
 const p=(u,v)=>{const z=lerp(-halfWidth,halfWidth,v),y=u*.454-.022,pad=.006*Math.sin(u*3*Math.PI)**2;return[.042+.022*(Math.abs(z)/halfWidth)**6+.015*Math.sin(u*Math.PI)+pad,y,z];};
 patch(g,leather,p,36,40);
 for(const side of [0,1])patch(g,leather,(u,v)=>{const[x,y,z]=p(u,side);return[lerp(x,-.035,v),y,z];},36,8);
 for(const end of [0,1])patch(g,leather,(u,v)=>{const[x,y,z]=p(end,u);return[lerp(x,-.035,v),y,z];},40,8);
 patch(g,backing,(u,v)=>[-.035,u*.454-.022,lerp(-halfWidth,halfWidth,v)],24,30);
 for(const z of [-halfWidth*.53,halfWidth*.53])bead(g,seam,u=>{const[x,y]=p(.04+.92*u,(z+halfWidth)/(halfWidth*2));return[x+.0015,y,z];},.001,34);
 for(const h of [.35,.68])bead(g,seam,v=>{const[x,y,z]=p(h,lerp(.24,.76,v));return[x+.0015,y,z];},.0008,28);
}

import {CatmullRomCurve3,CylinderGeometry,Group,Mesh,TorusGeometry,Vector3} from 'three';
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
 const curve=new CatmullRomCurve3(outline.map(([z,y])=>new Vector3(0,y,z)),true,'centripetal');
 const edge=u=>curve.getPoint(u%1),[x,y,z]=at;
 patch(g,material,(u,v)=>{const p=edge(u);return[x-depth/2-crown*(1-v*v),y+p.y*v,z+p.z*v];},Math.max(40,outline.length*2),10);
 patch(g,material,(u,v)=>{const p=edge(u);return[x+depth/2,y+p.y*v,z+p.z*v];},40,6);
 patch(g,material,(u,v)=>{const p=edge(u);return[lerp(x-depth/2,x+depth/2,v),y+p.y,z+p.z];},Math.max(40,outline.length*2),3);
 return curve;
}
export function torus(g,radius,tube,at,material){const geometry=new TorusGeometry(radius,tube,12,80);geometry.rotateY(Math.PI/2);const mesh=new Mesh(geometry,material);mesh.position.fromArray(at);g.add(mesh);return mesh;}
export function doorPoint(u,y,side,inset=.028){
 const d=fit.door,x=lerp(d.rearIntercept+d.rearSlope*y+.004,d.frontIntercept+d.frontSlope*y-.004,u);
 return[x,y,side*(sideWidth(x,y)-inset)];
}
export function doorTrace(g,material,side,points,inset=.03,r=.002){
 bead(g,material,t=>{
  const index=t*(points.length-1),a=Math.min(points.length-2,Math.floor(index)),f=index-a;
  return doorPoint(lerp(points[a][0],points[a+1][0],f),lerp(points[a][1],points[a+1][1],f),side,inset);
 },r,points.length*10);
}
export function pillarPoint(y,side,inset=.025){
 const path=fit.bPillar.path,found=path.findIndex(point=>point[0]>=y),index=found<0?path.length-1:Math.max(1,found);
 const a=path[index-1],b=path[index],t=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])));
 return[fit.door.rearIntercept+fit.door.rearSlope*y-fit.bPillar.width/2-.006,y,side*(lerp(a[1],b[1],t)-inset)];
}
export function carpetHeight(x,z){
 const floor=.239+.177*(1-smooth((x+1.15)/.12))+Math.max(0,(Math.abs(z)-.600)/.135)*.080;
 const toe=.239+.218*smooth((x-.39)/.245);
 return Math.max(floor,toe);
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
 const surface=(u,v)=>{
  const a=v*Math.PI*2,c=Math.cos(a),s=Math.sin(a),h=u*(.49-.013*Math.abs(s)**4);
  const round=.85+.15*smooth(Math.min(u/.08,(1-u)/.08));
  const width=(.224-.018*smooth((u-.72)/.28)) * round;
  const z=width*Math.sign(s)*Math.abs(s)**.60;
  const x=.009+(.053+.022*smooth((Math.abs(z)-.12)/.085))*Math.sign(c)*Math.abs(c)**.60+.010*Math.sin(u*Math.PI)-seamDepth(z)*Math.max(0,c);
  return[x,h,z];
 };
 patch(g,leather,surface,42,64);
 for(const h of [0,1])patch(g,leather,(u,v)=>{const p=surface(h,u);return[p[0]*v,p[1],p[2]*v];},60,7);
 patch(g,insert,(u,v)=>{const p=surface(.06+.87*u,lerp(-.12,.12,v));return[p[0]+.001,p[1],p[2]];},38,30);
 for(const h of [.35,.68])bead(g,seam,v=>{const p=surface(h,lerp(-.12,.12,v));return[p[0]+.002,p[1],p[2]];},.0008,28);
 for(const v of [-.12,.12])bead(g,seam,u=>{const p=surface(.04+.91*u,v);return[p[0]+.0015,p[1],p[2]];},.0010,38);
}
export function headrest(g,leather,seam){
 const power=(n,p)=>Math.sign(n)*Math.abs(n)**p;
 const surface=(u,v)=>{const a=u*Math.PI*2,b=v*Math.PI,y=.074*power(Math.cos(b),.6),r=Math.sin(b)**.55;return[.050*power(Math.cos(a),.58)*r,y,.135*power(Math.sin(a),.42)*r];};
 patch(g,leather,surface,48,32);
 for(const u of [.25,.75])bead(g,seam,v=>{const p=surface(u,.06+.88*v);return[p[0],p[1],p[2]*1.008];},.0011,32);
}
export function rearCushion(g,leather,seam){
 const p=(u,v)=>{const z=lerp(-.635,.635,v),x=lerp(-1.385,-.870,u),bucket=Math.exp(-(((Math.abs(z)-.34)/.18)**4));return[x,.493-.032*Math.sin(u*Math.PI)*bucket+.020*(Math.abs(z)/.635)**8,z];};
 patch(g,leather,p,40,64);
 for(const end of [0,1])patch(g,leather,(u,v)=>{const[x,y,z]=p(end,u);return[x,lerp(y,.419,v),z];},64,9);
 for(const end of [0,1])patch(g,leather,(u,v)=>{const[x,y,z]=p(u,end);return[x,lerp(y,.419,v),z];},40,9);
 patch(g,leather,(u,v)=>[lerp(-1.385,-.870,u),.419,lerp(-.635,.635,v)],30,42);
 for(const z of [-.49,-.18,.18,.49])bead(g,seam,u=>{const[x,y]=p(.06+.88*u,(z+.635)/1.27);return[x,y+.0015,z];},.001,36);
 for(const side of [-1,1])for(const u of [.34,.68])bead(g,seam,v=>{const z=side*lerp(.18,.49,v),[x,y]=p(u,(z+.635)/1.27);return[x,y+.0015,z];},.0008,28);
}
export function rearBackrest(g,leather,seam){
 const p=(u,v)=>{const z=lerp(-.304,.304,v),y=u*.454-.022;return[.042+.022*(Math.abs(z)/.304)**6+.015*Math.sin(u*Math.PI),y,z*(1-.025*u)];};
 patch(g,leather,p,36,40);
 for(const side of [0,1])patch(g,leather,(u,v)=>{const[x,y,z]=p(u,side);return[lerp(x,-.035,v),y,z];},36,8);
 for(const end of [0,1])patch(g,leather,(u,v)=>{const[x,y,z]=p(end,u);return[lerp(x,-.035,v),y,z];},40,8);
 patch(g,leather,(u,v)=>[-.035,u*.454-.022,lerp(-.304,.304,v)],24,30);
 for(const z of [-.16,.16])bead(g,seam,u=>{const[x,y]=p(.04+.92*u,(z+.304)/.608);return[x+.0015,y,z];},.001,34);
 for(const h of [.35,.68])bead(g,seam,v=>{const[x,y,z]=p(h,lerp(.24,.76,v));return[x+.0015,y,z];},.0008,28);
}

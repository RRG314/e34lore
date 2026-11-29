import {Group,Mesh,Shape,Path,ExtrudeGeometry,MeshStandardMaterial} from 'three';
import {lathe,cylinder,ring,tube} from '../geometry/525i-visual-details.mjs';
import {patch} from '../geometry/vehicle-surfaces.mjs';
import {fastenerFrame,boltGeometry} from './e36-fasteners.mjs';

const paint=new MeshStandardMaterial({name:'BMW_Style18_Silver',color:0xb9bec1,metalness:.82,roughness:.24});
const black=new MeshStandardMaterial({name:'BMW_Wheel_Cap_Black',color:0x12191b,roughness:.42});
const blue=new MeshStandardMaterial({name:'BMW_Wheel_Cap_Blue',color:0x176aa2,roughness:.34});
const white=new MeshStandardMaterial({name:'BMW_Wheel_Cap_White',color:0xe0e4df,roughness:.34});
const polar=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
function style18(g){
 lathe(g,[[.178,-.101],[.194,-.101],[.198,-.096],[.198,-.087],[.191,-.084],[.181,-.077],[.179,.071],[.188,.086],[.198,.091],[.198,.099],[.194,.102],[.181,.100],[.176,.084],[.174,-.078],[.178,-.101]],paint,'z',96);
 const face=new Shape();face.absarc(0,0,.185,0,Math.PI*2,false);
 const center=new Path();center.absarc(0,0,.028,0,Math.PI*2,true);face.holes.push(center);
 for(let i=0;i<5;i++){
  const a=Math.PI/2+(i+.5)*Math.PI*2/5;
  const hole=new Path(),p=(r,d)=>polar(r,a+d);
  hole.moveTo(...p(.092,-.14));hole.bezierCurveTo(...p(.119,-.19),...p(.156,-.42),...p(.173,-.43));
  hole.absarc(0,0,.173,a-.43,a+.43,false);
  hole.bezierCurveTo(...p(.156,.42),...p(.119,.19),...p(.092,.14));
  hole.quadraticCurveTo(...p(.086,0),...p(.092,-.14));hole.closePath();face.holes.push(hole);
  const bolt=new Path(),[x,y]=polar(.060,a);bolt.ellipse(x,y,.0105,.0145,0,Math.PI*2,true,a-Math.PI/2);face.holes.push(bolt);
 }
 const geometry=new ExtrudeGeometry(face,{depth:.026,steps:1,curveSegments:30,bevelEnabled:true,bevelSegments:4,bevelThickness:.005,bevelSize:.005});
 const positions=geometry.getAttribute('position'),normals=geometry.getAttribute('normal');
 for(let i=0;i<positions.count;i++){
  const r=Math.hypot(positions.getX(i),positions.getY(i)),z=positions.getZ(i);
  positions.setZ(i,.050+z+.015*(r/.185)**2-.005*Math.sin(Math.PI*Math.min(1,r/.185)));
  const slope=.030*r/(.185*.185)-.005*Math.PI/.185*Math.cos(Math.PI*Math.min(1,r/.185));
  const nz=normals.getZ(i),nx=normals.getX(i)-slope*positions.getX(i)/Math.max(r,.0001)*nz,ny=normals.getY(i)-slope*positions.getY(i)/Math.max(r,.0001)*nz,length=Math.hypot(nx,ny,nz);
  normals.setXYZ(i,nx/length,ny/length,nz/length);
 }
 g.add(new Mesh(geometry,paint));
 ring(g,.039,.028,.021,[0,0,.048],paint,'z',64);
 for(let i=0;i<5;i++){const a=Math.PI/2+(i+.5)*Math.PI*2/5;ring(g,.0125,.0063,.003,[.060*Math.cos(a),.060*Math.sin(a),.0595],paint,'z',32);}
}
export function buildE36Wheel(add,id,parent,axle,side,s,at,M){
 const place=draw=>g=>{const f=new Group();f.position.fromArray(at);if(s<0)f.rotation.y=Math.PI;g.add(f);draw(f);};
 const page='round_spoke_styling',direction=[axle==='front'?.30:-.30,0,s*1.15];
 add(id,axle+' '+side+' BMW Style 18 wheel · 7J×15 ET47',parent,['suspension'],place(style18),{page,number:'36111092968',direction});
 add(id+':tire',axle+' '+side+' tyre · 205/60 R15',id,['suspension'],place(g=>{
  const profile=[[.1905,-.091],[.207,-.100],[.271,-.1025],[.300,-.089],[.3135,-.071]];
  for(const z of [-.060,-.025,.025,.060])profile.push([.3135,z-.003],[.3095,z-.002],[.3095,z+.002],[.3135,z+.003]);
  profile.push([.3135,.071],[.300,.089],[.271,.1025],[.207,.100],[.1905,.091]);
  lathe(g,profile,M.rubber,'z',112);
  for(const z of [-.094,.094]){ring(g,.286,.283,.001,[0,0,z],M.rubber,'z',96);ring(g,.221,.219,.001,[0,0,z],M.rubber,'z',96);}
  for(let i=0;i<64;i++){const a=i*Math.PI/32;for(const s of [-1,1])tube(g,[-.068,-.047].map(z=>{const angle=a+z*.9;return[Math.cos(angle)*.3137,Math.sin(angle)*.3137,s*Math.abs(z)];}),.0006,black,4);}
 }),{page,direction:[0,.1,s*1.65]});
 add(id+':center-cap',axle+' '+side+' wheel centre cap and emblem',id,['suspension'],place(g=>{
  cylinder(g,.028,.008,[0,0,.083],black,'z',64);ring(g,.0245,.0225,.001,[0,0,.088],paint,'z',64);
  for(let q=0;q<4;q++)patch(g,q%2?white:blue,(u,v)=>{const a=(q+1-u)*Math.PI/2,r=.017*v;return[Math.cos(a)*r,Math.sin(a)*r,.089];},14,6);
 }),{page,direction:[0,.12,s*1.85]});
 for(let i=0;i<5;i++)add(id+':bolt-'+(i+1),axle+' '+side+' wheel bolt M12×1.5 · '+(i+1),id,['suspension'],place(g=>{
  const a=Math.PI/2+(i+.5)*Math.PI*2/5;
  boltGeometry(fastenerFrame(g,[.060*Math.cos(a),.060*Math.sin(a),.061],'z'),M,{diameter:.012,length:.026,af:.017,headHeight:.010,pitch:.0015});
 }),{page,number:'36136781150',direction:[0,.08,s*(2.0+i*.04)]});
 add(id+':valve',axle+' '+side+' tyre valve and cap',id,['suspension'],place(g=>{
  const p=polar(.181,-Math.PI/2+.34),f=fastenerFrame(g,[...p,.098],[p[0]*.3,p[1]*.3,.8]);
  cylinder(f,.0035,.019,[0,.0095,0],M.rubber,'y',20);cylinder(f,.004,.007,[0,.023,0],black,'y',16);
 }),{page,direction:[.05,.12,s*1.95]});
}

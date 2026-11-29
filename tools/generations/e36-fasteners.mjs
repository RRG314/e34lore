import {Group,Mesh,Shape,Path,ExtrudeGeometry,Vector3} from 'three';
import {cylinder,ring,tube} from '../geometry/525i-visual-details.mjs';

// Nominal thread sizes follow the catalog. Thread flanks are display geometry.
export function fastenerFrame(group,at,axis='y',sign=1){
 const f=new Group();f.position.fromArray(at);
 const direction=typeof axis==='string'?{x:[1,0,0],y:[0,1,0],z:[0,0,1]}[axis]:axis;
 f.quaternion.setFromUnitVectors(new Vector3(0,1,0),new Vector3(...direction).normalize().multiplyScalar(sign));
 group.add(f);return f;
}
export function boltGeometry(g,M,{diameter=.006,length=.020,af=diameter*1.6,headHeight=diameter*.65,drive='hex',pitch=diameter*.16}={}){
 cylinder(g,diameter*.44,length,[0,-length/2,0],M.machined,'y',20);
 if(drive==='sheared')cylinder(g,diameter*.75,headHeight,[0,headHeight/2,0],M.machined,'y',24);
 else if(drive==='hex')cylinder(g,af/Math.sqrt(3),headHeight,[0,headHeight/2,0],M.machined,'y',6);
 else {
  ring(g,diameter*.78,diameter*.28,headHeight,[0,headHeight/2,0],M.machined,'y',32);
  cylinder(g,diameter*.27,headHeight*.86,[0,headHeight*.43,0],M.iron??M.plastic,'y',drive==='torx'?12:6);
 }
 const turns=Math.min(12,Math.floor(length/pitch)),start=-length+.001,end=-.001;
 if(turns>1){const p=[];for(let i=0;i<=turns*12;i++){const t=i/(turns*12),a=t*turns*Math.PI*2;p.push([Math.cos(a)*diameter*.46,start+(end-start)*t,Math.sin(a)*diameter*.46]);}tube(g,p,diameter*.038,M.machined,p.length);}
}
export function nutGeometry(g,M,{diameter=.008,af=diameter*1.6,height=diameter*.8,flange=false}={}){
 const shape=new Shape();for(let i=0;i<6;i++){const a=i*Math.PI/3,r=af/Math.sqrt(3);if(i)shape.lineTo(Math.cos(a)*r,Math.sin(a)*r);else shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);}shape.closePath();
 const hole=new Path();hole.absarc(0,0,diameter*.47,0,Math.PI*2,true);shape.holes.push(hole);
 const mesh=new Mesh(new ExtrudeGeometry(shape,{depth:height,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.0003,bevelThickness:.0003,curveSegments:20}),M.machined);mesh.rotation.x=-Math.PI/2;g.add(mesh);
 if(flange)ring(g,af*.64,diameter*.48,.0018,[0,.0009,0],M.machined,'y',32);
}
export function addBolt(add,id,name,parent,systems,at,axis,M,options={}){
 const {sign=1,direction=[0,.18,.12],page,number,internal=false,behindTrim=false,...geometry}=options;
 return add(id,name,parent,systems,g=>boltGeometry(fastenerFrame(g,at,axis,sign),M,geometry),{page,number,internal,behindTrim,direction});
}
export function addNut(add,id,name,parent,systems,at,axis,M,options={}){
 const {sign=1,direction=[0,.22,.16],page,number,internal=false,behindTrim=false,...geometry}=options;
 return add(id,name,parent,systems,g=>nutGeometry(fastenerFrame(g,at,axis,sign),M,geometry),{page,number,internal,behindTrim,direction});
}
export function addWasher(add,id,name,parent,systems,at,axis,M,{outer=.016,inner=.0084,thickness=.0016,...options}={}){
 return add(id,name,parent,systems,g=>ring(g,outer/2,inner/2,thickness,at,M.machined,axis,32),options);
}

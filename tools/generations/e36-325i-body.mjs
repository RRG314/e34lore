import fs from 'node:fs';
import {MeshPhysicalMaterial,MeshStandardMaterial,DoubleSide} from 'three';
export const E36 = Object.freeze({frontAxle:1.35,rearAxle:-1.35,axleHeight:.3135,front:2.098,rear:-2.335,width:1.710,height:1.366});
export const bodyMaterials = {
  paint:new MeshPhysicalMaterial({name:'E36_Body_Paint',color:0x101820,metalness:.15,roughness:.21,clearcoat:1,clearcoatRoughness:.065,side:DoubleSide}),
  rubber:new MeshStandardMaterial({name:'E36_Trim_Rubber',color:0x171a1b,roughness:.79,side:DoubleSide}),
  chrome:new MeshStandardMaterial({name:'E36_Brightwork',color:0xbec6ca,metalness:.92,roughness:.19}),
  glass:new MeshPhysicalMaterial({name:'E36_Glass',color:0x90a7ac,metalness:.05,roughness:.08,transparent:true,opacity:.27,depthWrite:false,side:DoubleSide}),
  lens:new MeshPhysicalMaterial({name:'E36_Clear_Lens',color:0xd4e0df,roughness:.16,transparent:true,opacity:.49,depthWrite:false,side:DoubleSide}),
  red:new MeshPhysicalMaterial({name:'E36_Red_Lens',color:0x9f0914,roughness:.21,clearcoat:1,side:DoubleSide}),
  amber:new MeshPhysicalMaterial({name:'E36_Amber_Lens',color:0xd56508,roughness:.23,clearcoat:1,side:DoubleSide}),
};
const fit=JSON.parse(fs.readFileSync('work/e36/donor/body-reference.json','utf8')).shape;
function bracket(values,value){
 const reverse=values[0]>values.at(-1),ordered=reverse?values.map(v=>-v):values,query=reverse?-value:value;
 const next=ordered.findIndex(v=>v>=query),high=next<0?values.length-1:Math.max(1,next),low=high-1;
 return [low,high,Math.max(0,Math.min(1,(value-values[low])/(values[high]-values[low])))];
}
function sample(grid,x,z){
 const[a,b,t]=bracket(grid.x,x),[c,d,u]=bracket(grid.z,z);
 const value=(row,column)=>{
   const v=grid.values[row][column];if(v!==null)return v;
   const candidates=grid.values[row].map((value,i)=>({value,d:Math.abs(i-column)})).filter(v=>v.value!==null).sort((a,b)=>a.d-b.d);
   if(!candidates.length)throw Error('The E36 surface does not cover this point');return candidates[0].value;
 };
 const left=value(a,c)*(1-u)+value(a,d)*u,right=value(b,c)*(1-u)+value(b,d)*u;
 return left*(1-t)+right*t;
}
export const sideWidth=(x,y)=>sample(fit.side,x,y);
export const hoodPoint=(x,z)=>[x,sample(fit.hood,x,z),z];
export const trunkPoint=(x,z)=>[x,sample(fit.trunk,x,z),z];
export const roofPoint=(x,z)=>[x,sample(fit.roof,x,z),z];
export function windshieldBase(z){
 const edge=fit.windshieldBase,query=Math.max(edge[0][2],Math.min(edge.at(-1)[2],z));
 const high=Math.max(1,edge.findIndex(p=>p[2]>=query)),a=edge[high-1],b=edge[high],t=(query-a[2])/(b[2]-a[2]);
 return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z];
}

import {lerp,smooth} from '../geometry/vehicle-surfaces.mjs';
import {windshieldBase} from './e36-325i-body.mjs';
import {placed} from './e36-cabin-surfaces.mjs';

// Shared installed surfaces for the fascia, console, controls and duct mouths.
const profile=[[.428,.245],[.475,.179],[.525,.179],[.640,.232],[.780,.305],[.829,.330]];
export function stackX(y){
 const next=profile.findIndex(p=>p[0]>=y),i=next<0?profile.length-2:Math.max(0,next-1),a=profile[i],b=profile[i+1];
 const t=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0]))),span=b[0]-a[0];
 const tangent=k=>{const low=profile[Math.max(0,k-1)],high=profile[Math.min(profile.length-1,k+1)];return(high[1]-low[1])/(high[0]-low[0]);};
 return(2*t**3-3*t*t+1)*a[1]+(t**3-2*t*t+t)*span*tangent(i)+(-2*t**3+3*t*t)*b[1]+(t**3-t*t)*span*tangent(i+1);
}
export const stackPoint=(y,z=0)=>[stackX(y)-.11*z,y,z+.028];
export function stackFrame(g,y){const f=placed(g,stackPoint(y));f.rotation.y=-.11;return f;}
export const consoleTop=x=>.397+.032*smooth((x+.42)/.665);
export const dashLeadingX=z=>.305-.063*Math.exp(-(((z+.385)/.225)**6));
export function dashboardTop(x,z){
 const base=windshieldBase(z),leading=dashLeadingX(z),t=Math.max(0,Math.min(1,(x-leading)/(base[0]-.010-leading)));
 const pod=.078*Math.sqrt(Math.max(0,1-((z+.385)/.224)**2))*(1-smooth((t-.08)/.65));
 return lerp(.814,base[1]-.010,smooth(t))+pod-.020*(1-t)*(Math.abs(z)/.748)**6;
}
export function dashboardSurface(u,v){
 const width=lerp(.748,.700,u),z=lerp(-width,width,v),x=lerp(dashLeadingX(z),windshieldBase(z)[0]-.010,u);
 return[x,dashboardTop(x,z),z];
}
export const dashFront=(y,z)=>.304-.018*Math.sin(Math.PI*smooth((y-.55)/.27))+.009*(Math.abs(z)/.75)**4;

import {lerp,smooth} from '../geometry/vehicle-surfaces.mjs';
import {windshieldBase} from './e36-325i-body.mjs';
import {placed} from './e36-cabin-surfaces.mjs';
import {Matrix4,Vector3} from 'three';
import cockpit from '../../data/digital-twin/e36-325i-cockpit.json' with {type:'json'};
export {cockpit};

// Shared installed surfaces for the fascia, console, controls and duct mouths.
const stackRotation=new Matrix4().makeRotationY(cockpit.stack.yawDegrees*Math.PI/180).multiply(new Matrix4().makeRotationZ(cockpit.stack.rakeDegrees*Math.PI/180));
export const stackPoint=(y,z=0)=>new Vector3(0,y-.640,z).applyMatrix4(stackRotation).add(new Vector3(...cockpit.stack.origin.map(n=>n*.001))).toArray();
export function stackFrame(g,y){const f=placed(g,stackPoint(y));f.quaternion.setFromRotationMatrix(stackRotation);return f;}
export function clusterFrame(g){return placed(g,cockpit.cluster.origin.map(n=>n*.001),cockpit.cluster.tiltDegrees*Math.PI/180);}
export function clusterPoint(at){return new Vector3(...at).applyMatrix4(new Matrix4().makeRotationZ(cockpit.cluster.tiltDegrees*Math.PI/180)).add(new Vector3(...cockpit.cluster.origin.map(n=>n*.001))).toArray();}
export function storageFrame(g){const f=placed(g,[0,0,0]);f.matrix.fromArray(cockpit.storage.matrix);f.matrix.decompose(f.position,f.quaternion,f.scale);return f;}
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

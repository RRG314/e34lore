import {MathUtils, MOUSE, TOUCH, Vector3, type PerspectiveCamera} from 'three';
import type {OrbitControls} from 'three/addons/controls/OrbitControls.js';

export type CameraMode='orbit'|'pan'|'look';
export type CameraMove='forward'|'back'|'left'|'right'|'up'|'down';

export function configureCameraControls(controls:OrbitControls,mode:CameraMode){
 controls.enabled=mode!=='look';
 controls.enablePan=true;
 controls.enableRotate=mode==='orbit';
 controls.enableZoom=true;
 controls.screenSpacePanning=true;
 controls.zoomToCursor=true;
 controls.minPolarAngle=0;
 controls.maxPolarAngle=Math.PI;
 controls.mouseButtons.LEFT=mode==='pan'?MOUSE.PAN:MOUSE.ROTATE;
 controls.mouseButtons.RIGHT=MOUSE.PAN;
 controls.touches.ONE=mode==='pan'?TOUCH.PAN:TOUCH.ROTATE;
 controls.touches.TWO=TOUCH.DOLLY_PAN;
}

export function moveCamera(camera:PerspectiveCamera,target:Vector3,moves:Iterable<CameraMove>,distance:number){
 const forward=target.clone().sub(camera.position).normalize();
 camera.updateMatrixWorld();
 const right=new Vector3().setFromMatrixColumn(camera.matrixWorld,0).normalize();
 const delta=new Vector3();
 for(const move of moves){
  if(move==='forward')delta.add(forward);
  if(move==='back')delta.sub(forward);
  if(move==='left')delta.sub(right);
  if(move==='right')delta.add(right);
  if(move==='up')delta.y++;
  if(move==='down')delta.y--;
 }
 delta.normalize().multiplyScalar(distance);
 camera.position.add(delta);target.add(delta);
}

export function lookCamera(camera:PerspectiveCamera,target:Vector3,dx:number,dy:number){
 const direction=target.clone().sub(camera.position),distance=Math.max(direction.length(),.01);
 direction.normalize();
 const yaw=Math.atan2(direction.x,direction.z)-dx*.003;
 const pitch=MathUtils.clamp(Math.asin(MathUtils.clamp(direction.y,-1,1))+dy*.003,-Math.PI/2+.01,Math.PI/2-.01);
 direction.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
 target.copy(camera.position).addScaledVector(direction,distance);
 camera.lookAt(target);
}

export function cameraPixelSize(camera:PerspectiveCamera,target:Vector3,height:number){
 return 2*Math.max(.005,camera.position.distanceTo(target))*Math.tan(MathUtils.degToRad(camera.fov)/2)/Math.max(height,1);
}

export function lookTouchGesture(camera:PerspectiveCamera,target:Vector3,before:readonly {x:number;y:number}[],after:readonly {x:number;y:number}[],height:number){
 if(before.length<2||after.length<2)return;
 const mid=(points:typeof before)=>({x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2});
 const a=mid(before),b=mid(after),distance=(points:typeof before)=>Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y);
 panCamera(camera,target,b.x-a.x,b.y-a.y,height);
 moveCamera(camera,target,['forward'],(distance(after)-distance(before))*cameraPixelSize(camera,target,height));
}

export function panCamera(camera:PerspectiveCamera,target:Vector3,dx:number,dy:number,height:number){
 camera.updateMatrixWorld();
 const delta=new Vector3().setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(-dx)
  .addScaledVector(new Vector3().setFromMatrixColumn(camera.matrixWorld,1),dy)
  .multiplyScalar(cameraPixelSize(camera,target,height));
 camera.position.add(delta);target.add(delta);
}

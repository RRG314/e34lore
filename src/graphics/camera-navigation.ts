import {MathUtils, MOUSE, TOUCH, Vector3, type PerspectiveCamera} from 'three';
import type {OrbitControls} from 'three/addons/controls/OrbitControls.js';

export type CameraMode='orbit'|'pan'|'look';
export type CameraMove='forward'|'back'|'left'|'right'|'up'|'down';

/** Keep a short, wide cabin viewport from becoming a fisheye view. */
export function cabinFieldOfView(vertical:number,aspect:number){
 const ratio=Number.isFinite(aspect)&&aspect>0?aspect:1;
 const horizontalLimit=MathUtils.degToRad(110);
 return Math.min(vertical,MathUtils.radToDeg(2*Math.atan(Math.tan(horizontalLimit/2)/ratio)));
}

export function configureCameraControls(controls:OrbitControls,mode:CameraMode){
 controls.enabled=true;
 controls.enablePan=true;
 controls.enableRotate=mode==='orbit';
 controls.enableZoom=true;
 controls.screenSpacePanning=true;
 controls.zoomToCursor=false;
 controls.minPolarAngle=0;
 controls.maxPolarAngle=Math.PI;
 controls.mouseButtons.LEFT=mode==='pan'?MOUSE.PAN:MOUSE.ROTATE;
 controls.mouseButtons.RIGHT=MOUSE.PAN;
 controls.touches.ONE=mode==='pan'?TOUCH.PAN:TOUCH.ROTATE;
 controls.touches.TWO=TOUCH.DOLLY_PAN;
}

// A pinch changes distance only. Moving the centre point uses a separate drag.
export function setCameraTouchCount(controls:OrbitControls,count:number){
 controls.enablePan=count<2;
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

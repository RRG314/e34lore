import {describe,it,expect,afterEach} from 'vitest';
import {PerspectiveCamera,Vector3} from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {configureCameraControls,setCameraTouchCount,cabinFieldOfView,moveCamera,lookCamera,type CameraMode} from '../src/graphics/camera-navigation';

const cameraAt=(position:number[],target:number[])=>{
 const camera=new PerspectiveCamera(60,1,.003,150),aim=new Vector3(...target);
 camera.position.fromArray(position);camera.lookAt(aim);return {camera,aim};
};
describe('Inspection camera movement',()=>{
 it('keeps cabin perspective bounded in short windows while preserving portrait and square views',()=>{
  for(const aspect of [390/396,1])expect(cabinFieldOfView(64,aspect)).toBe(64);
  for(const aspect of [1280/414,1280/146,844/180]){
   const vertical=cabinFieldOfView(64,aspect)*Math.PI/180;
   expect(2*Math.atan(Math.tan(vertical/2)*aspect)*180/Math.PI).toBeCloseTo(110,8);
  }
  expect(cabinFieldOfView(64,0)).toBe(64);
 });
 it.each([
  ['E30',[-.45,1.05,-.36],[.25,.8,0]],
  ['E34',[-.43,1.10,-.41],[.26,.98,-.13]],
  ['E36',[-.50,1.045,-.36],[.25,.79,-.11]],
 ])('can travel from the %s cabin through the target and underneath the car',(_name,position,target)=>{
  const {camera,aim}=cameraAt(position as number[],target as number[]);
  const start=camera.position.clone(),direction=aim.clone().sub(start).normalize(),distance=aim.distanceTo(start);
  moveCamera(camera,aim,['forward'],5);
  expect(camera.position.distanceTo(start.clone().addScaledVector(direction,5))).toBeLessThan(1e-8);
  expect(camera.position.distanceTo(aim)).toBeCloseTo(distance,10);
  moveCamera(camera,aim,['down'],3);
  expect(camera.position.y).toBeLessThan(0);
  expect(camera.fov).toBe(60);
 });
 it('looks around from the current position without orbiting it',()=>{
  const {camera,aim}=cameraAt([0,1,0],[1,1,0]),start=camera.position.clone();
  lookCamera(camera,aim,600,-180);
  expect(camera.position.equals(start)).toBe(true);
  expect(aim.distanceTo(start)).toBeCloseTo(1,10);
  expect(aim.z).not.toBeCloseTo(0);
 });
 it('can move sideways from a straight overhead view',()=>{
  const {camera,aim}=cameraAt([0,3,0],[0,0,0]),start=camera.position.clone();
  moveCamera(camera,aim,['right'],1);
  expect(camera.position.distanceTo(start)).toBeCloseTo(1,8);
  expect(camera.position.toArray().every(Number.isFinite)).toBe(true);
  expect(camera.position.distanceTo(aim)).toBeCloseTo(3,8);
 });
 it('keeps diagonal movement at the same speed and opposite directions cancel',()=>{
  const a=cameraAt([0,1,3],[0,1,0]),start=a.camera.position.clone();
  moveCamera(a.camera,a.aim,['forward','right'],1);
  expect(a.camera.position.distanceTo(start)).toBeCloseTo(1,10);
  const b=cameraAt([0,1,3],[0,1,0]);
  moveCamera(b.camera,b.aim,['forward','back'],1);
  expect(b.camera.position.equals(start)).toBe(true);
 });
});

class ControlSurface extends EventTarget {
 ownerDocument=new EventTarget();
 style={touchAction:'',cursor:''};
 clientWidth=800;clientHeight=600;
 setPointerCapture(){}
 releasePointerCapture(){}
 getBoundingClientRect(){return {left:0,top:0,width:800,height:600};}
}
const disposals:OrbitControls[]=[];
afterEach(()=>{for(const controls of disposals.splice(0))controls.dispose();});
function controlledCamera(mode:CameraMode){
 const {camera,aim}=cameraAt([0,1,3],[0,1,0]),surface=new ControlSurface(),pointers=new Set<number>();
 surface.addEventListener('pointerdown',event=>{pointers.add((event as PointerEvent).pointerId);setCameraTouchCount(controls,pointers.size);},{capture:true});
 const release=(event:Event)=>{pointers.delete((event as PointerEvent).pointerId);setCameraTouchCount(controls,pointers.size);};
 surface.ownerDocument.addEventListener('pointerup',release,{capture:true});
 surface.addEventListener('pointercancel',release,{capture:true});
 const controls=new OrbitControls(camera,surface as unknown as HTMLElement);disposals.push(controls);
 controls.target.copy(aim);controls.minDistance=.002;controls.maxDistance=100;
 configureCameraControls(controls,mode);controls.update();
 const send=(target:EventTarget,type:string,values:Record<string,unknown>)=>target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),values));
 const wheel=(deltaY:number,x=400,y=300)=>send(surface,'wheel',{deltaY,deltaMode:0,clientX:x,clientY:y});
 const pointer=(type:string,id:number,x:number,y:number,touch=true)=>send(type==='pointerdown'?surface:surface.ownerDocument,type,
  {pointerId:id,pointerType:touch?'touch':'mouse',button:0,clientX:x,clientY:y,pageX:x,pageY:y});
 return {camera,controls,surface,wheel,pointer};
}
describe.each(['orbit','pan','look'] as const)('%s zoom',mode=>{
 it('zooms toward one fixed point regardless of the wheel position',()=>{
  const {camera,controls,wheel}=controlledCamera(mode),target=controls.target.clone(),start=camera.position.distanceTo(target);
  wheel(-100,740,60);
  expect(controls.target.distanceTo(target)).toBeLessThan(1e-9);
  expect(camera.position.distanceTo(target)).toBeLessThan(start);
  expect(camera.position.x).toBeCloseTo(0,10);
  wheel(100,60,550);
  expect(controls.target.distanceTo(target)).toBeLessThan(1e-9);
  expect(camera.position.distanceTo(target)).toBeCloseTo(start,9);
  expect(camera.fov).toBe(60);
 });
 it('pinches toward the fixed point without moving or passing through it',()=>{
  const {camera,controls,pointer}=controlledCamera(mode),target=controls.target.clone(),start=camera.position.distanceTo(target);
  pointer('pointerdown',1,300,300);pointer('pointerdown',2,500,300);
  pointer('pointermove',1,250,300);pointer('pointermove',2,550,300);
  expect(controls.target.distanceTo(target)).toBeLessThan(1e-9);
  expect(camera.position.distanceTo(target)).toBeCloseTo(start*2/3,8);
  pointer('pointermove',1,300,300);pointer('pointermove',2,500,300);
  expect(camera.position.distanceTo(target)).toBeCloseTo(start,8);
  pointer('pointerup',1,300,300);pointer('pointerup',2,500,300);
  expect(controls.enablePan).toBe(true);
  expect(camera.fov).toBe(60);
 });
});
it('moves the centre point with a drag, then keeps that new point fixed while zooming',()=>{
 const {camera,controls,pointer,wheel}=controlledCamera('pan'),position=camera.position.clone(),target=controls.target.clone();
 pointer('pointerdown',1,400,300,false);pointer('pointermove',1,480,340,false);pointer('pointerup',1,480,340,false);
 const moved=controls.target.clone();
 expect(moved.distanceTo(target)).toBeGreaterThan(.1);
 expect(camera.position.clone().sub(position).distanceTo(moved.clone().sub(target))).toBeLessThan(1e-8);
 const distance=camera.position.distanceTo(moved);wheel(-100,730,80);
 expect(controls.target.distanceTo(moved)).toBeLessThan(1e-9);
 expect(camera.position.distanceTo(moved)).toBeLessThan(distance);
});
it('uses small wheel deltas for small zoom adjustments',()=>{
 const a=controlledCamera('look'),b=controlledCamera('look');
 a.wheel(-1);b.wheel(-100);
 const small=3-a.camera.position.distanceTo(a.controls.target),large=3-b.camera.position.distanceTo(b.controls.target);
 expect(small).toBeGreaterThan(0);expect(small).toBeLessThan(large/10);
});
it('resumes one-finger panning in Move after releasing a pinch',()=>{
 const {controls,pointer}=controlledCamera('pan');
 pointer('pointerdown',1,300,300);pointer('pointerdown',2,500,300);
 pointer('pointermove',2,550,300);pointer('pointerup',2,550,300);
 const target=controls.target.clone();pointer('pointermove',1,340,330);pointer('pointerup',1,340,330);
 expect(controls.target.distanceTo(target)).toBeGreaterThan(.1);
});

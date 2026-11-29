import {describe,it,expect} from 'vitest';
import {PerspectiveCamera,Vector3} from 'three';
import {moveCamera,lookCamera,panCamera,lookTouchGesture} from '../src/graphics/camera-navigation';

const cameraAt=(position:number[],target:number[])=>{
 const camera=new PerspectiveCamera(60,1,.003,150),aim=new Vector3(...target);
 camera.position.fromArray(position);camera.lookAt(aim);return {camera,aim};
};
describe('Inspection camera movement',()=>{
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
 it('moves the camera and target together when panning a tilted view',()=>{
  const {camera,aim}=cameraAt([3,2,4],[0,.5,0]);
  const position=camera.position.clone(),target=aim.clone();
  panCamera(camera,aim,100,50,600);
  expect(camera.position.distanceTo(position)).toBeGreaterThan(.1);
  expect(camera.position.clone().sub(position).distanceTo(aim.clone().sub(target))).toBeLessThan(1e-8);
 });
 it('keeps diagonal movement at the same speed and opposite directions cancel',()=>{
  const a=cameraAt([0,1,3],[0,1,0]),start=a.camera.position.clone();
  moveCamera(a.camera,a.aim,['forward','right'],1);
  expect(a.camera.position.distanceTo(start)).toBeCloseTo(1,10);
  const b=cameraAt([0,1,3],[0,1,0]);
  moveCamera(b.camera,b.aim,['forward','back'],1);
  expect(b.camera.position.equals(start)).toBe(true);
 });
 it('lets two-finger gestures pan and travel through a look target',()=>{
  const {camera,aim}=cameraAt([0,1,1],[0,1,0]),start=camera.position.clone();
  lookTouchGesture(camera,aim,[{x:0,y:0},{x:100,y:0}],[{x:20,y:30},{x:120,y:30}],600);
  expect(camera.position.x).toBeLessThan(start.x);
  expect(camera.position.y).toBeGreaterThan(start.y);
  const distance=camera.position.distanceTo(aim);
  lookTouchGesture(camera,aim,[{x:0,y:0},{x:100,y:0}],[{x:-600,y:0},{x:700,y:0}],600);
  expect(camera.position.z).toBeLessThan(0);
  expect(camera.position.distanceTo(aim)).toBeCloseTo(distance,10);
 });
});

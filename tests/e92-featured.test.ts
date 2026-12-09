import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {beforeAll,describe,expect,it} from 'vitest';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'meshoptimizer';
import release from '../data/digital-twin/e92-eddie-reference.json';
import sources from '../data/digital-twin/e92-eddie-sources.json';
import {defaultView,members,parseReference,toggleOpening,visibleNodes,type ReferenceModel} from '../src/digital-twin/public/model';
import {installedBounds,offsets,openingPose,openingTransformForNode,referenceFrame} from '../src/digital-twin/public/layout';
import {heroShowcases} from '../src/hero/showcases';
import {isModelAssetPath} from '../src/graphics/model-asset-path';
import {applyVehicleMaterials} from '../src/graphics/vehicle-materials';
import platforms from '../data/series/catalog-platforms.json';
import {nativeCapabilities} from '../src/driving/native-vehicle';

let model:ReferenceModel;
const objects=new Map<string,T.Group>();
const node=(id:string)=>model.nodes.find(n=>n.id===id)!;
beforeAll(async()=>{
 const encoded=await fs.readFile('public'+release.manifestUrl);expect(createHash('sha256').update(encoded).digest('hex')).toBe(release.sha256);model=parseReference(JSON.parse(encoded.toString()));
 for(const asset of model.assets){
  const bytes=await fs.readFile('public'+asset.url);expect(bytes.length).toBe(asset.bytes);expect(createHash('sha256').update(bytes).digest('hex')).toBe(asset.sha256);
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');applyVehicleMaterials(gltf.scene);gltf.scene.updateMatrixWorld(true);
  for(const n of model.nodes.filter(n=>n.assetId===asset.id)){
   const group=new T.Group();group.applyMatrix4(new T.Matrix4().fromArray(n.matrix));
   gltf.scene.traverse(o=>{if(!(o instanceof T.Mesh))return;let p:T.Object3D|null=o;while(p&&!n.meshNames.includes(p.name))p=p.parent;if(p){const mesh=o.clone();mesh.matrixAutoUpdate=false;mesh.matrix.copy(o.matrixWorld);group.add(mesh);}});
   expect(group.children.length,n.id).toBeGreaterThan(0);group.updateMatrixWorld(true);objects.set(n.id,group);
  }
 }
});
describe('E92 featured customer-build reference',()=>{
 it('loads every hash-pinned component within the delivery budget',()=>{
  expect(objects.size).toBe(release.renderableCount);expect(objects.size).toBeGreaterThan(500);expect(release.assetBytes).toBeLessThan(12*1024*1024);
  for(const n of model.nodes.filter(n=>n.assetId)){
   const actual=new T.Box3().setFromObject(objects.get(n.id)!,true),expected=installedBounds(n);expect(actual.min.distanceTo(expected.min),n.id).toBeLessThan(.00002);expect(actual.max.distanceTo(expected.max),n.id).toBeLessThan(.00002);
   expect(n.evidence?.sourceIds.length,n.id).toBeGreaterThan(0);
  }
 });
 it('does not register an E92 as an E30 platform or imply catalog fitment',()=>{
  const showcase=heroShowcases.find(s=>s.id===release.id)!;expect(showcase.landingSeries).toBe('e30');expect(showcase.home).toBe(true);expect(showcase.title).toContain('E92');expect(showcase.year).toBeUndefined();
  expect(Object.values(platforms).some(p=>p.id==='e92')).toBe(false);expect(model.vehicleReference).toBeUndefined();expect(model.catalog).toBeUndefined();expect(model.nodes.every(n=>!n.oem&&!n.canonicalId&&!n.guideIds.length)).toBe(true);
  expect(isModelAssetPath(model.assets[0].url,'glb')).toBe(true);expect(isModelAssetPath('/models/e92-lore/r1/../../private.glb','glb')).toBe(false);
 });
 it('retains uncertainty, source provenance and excludes unverified downloaded meshes',async()=>{
  expect(sources.publication.status).toBe('private-review');expect(sources.photoInventory.length).toBeGreaterThan(15);expect(model.assets.every(a=>a.id.startsWith('authored:')||a.id==='body:e92-mikepan')).toBe(true);
  const notice=await fs.readFile('public/models/e92-lore/r1/NOTICE.txt','utf8');expect(notice).toContain('No customer photograph');expect(notice).toContain('Mike Pan');expect(notice).toContain('CC BY-SA 4.0');expect(notice).toContain('MgOpen');
  expect(model.limits).toContain('Undocumented');expect(node('e92:transmission').description).toContain('unconfirmed');
 });
 it('represents N54 direct injection and 24 valves without a second factory turbo system',()=>{
  expect(model.nodes.filter(n=>/^n54:piston-\d$/.test(n.id))).toHaveLength(6);expect(model.nodes.filter(n=>/^n54:valve--?1-\d-\d$/.test(n.id))).toHaveLength(24);
  expect(model.nodes.filter(n=>/^n54:injector-\d$/.test(n.id))).toHaveLength(6);
  for(const id of ['n54:crankshaft','n54:camshaft--1','n54:camshaft-1','n54:vanos--1','n54:vanos-1','n54:high-pressure-pump','n54:electric-water-pump','precision:compressor-wheel','precision:turbine-wheel','precision:shaft'])expect(node(id)?.assetId,id).toBeTruthy();
  expect(model.nodes.some(n=>/m50|m52|m54|factory twin turbo/i.test(n.name))).toBe(false);
 });
 it('keeps each documented modification inspectable and individually separable',()=>{
  const showcase=heroShowcases.find(s=>s.id===release.id)!;
  for(const part of showcase.featured!){expect(node(part.id),part.id).toBeDefined();expect(model.nodes.some(n=>n.assetId&&members(model,part.id).has(n.id)),part.id).toBe(true);}
  for(const id of ['doc:wastegate-1','doc:wastegate-2'])expect(model.nodes.filter(n=>n.assetId&&members(model,id).has(n.id))).toHaveLength(5);
  expect(members(model,'xclutch:twin-disc').has('xclutch:disc-1')).toBe(true);expect(members(model,'xclutch:twin-disc').has('xclutch:disc-2')).toBe(true);
 });
 it('carries cards, mirrors and glass with doors and rear lamp halves with the trunk',()=>{
  const index=new Map(model.nodes.map(n=>[n.id,n]));
  for(const side of ['left','right']){
   const id='e92:door:'+side,panel=model.openingPanels!.find(p=>p.id===id)!,pose=openingPose(panel,1).transform;
   for(const suffix of ['card','glass','mirror','pull','clips','belt-trim'])expect(openingTransformForNode(node(id+':'+suffix),index,new Map([[id,pose]]))?.equals(pose)).toBe(true);
  }
  const trunk=model.openingPanels!.find(p=>p.id==='e92:trunk')!,pose=openingPose(trunk,1).transform;
  expect(openingTransformForNode(node('e92:tail-lamp:inner1'),index,new Map([[trunk.id,pose]]))?.equals(pose)).toBe(true);expect(openingTransformForNode(node('e92:tail-lamp:outer1'),index,new Map([[trunk.id,pose]]))).toBeNull();
  expect(visibleNodes(model,toggleOpening(model,defaultView(),'e92:trunk')).some(n=>n.id==='e92:luggage-trim')).toBe(true);
  for(const panel of model.openingPanels!){const open=toggleOpening(model,defaultView(),panel.id),closed=toggleOpening(model,open,panel.id);expect(closed.openPanels).toEqual([]);expect(openingPose(panel,0).transform.equals(new T.Matrix4())).toBe(true);}
 });
 it('fits the hollow cam cover to the cylinder-head rail and retains six open cylinder bores',()=>{
  const frame=new T.Matrix4().makeRotationX(Math.PI/6).setPosition(1.10,.325,0),inverse=frame.clone().invert();
  const localBounds=(id:string)=>{const result=new T.Box3();objects.get(id)!.traverse(o=>{if(!(o instanceof T.Mesh))return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)result.expandByPoint(new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).applyMatrix4(inverse));});return result;};
  const head=localBounds('n54:cylinder-head'),cover=localBounds('n54:valve-cover');
  expect(Math.abs(cover.min.y-head.max.y)).toBeLessThan(.003);
  const axis=new T.Vector3(0,-1,0).transformDirection(frame),ray=new T.Raycaster();
  for(let i=0;i<6;i++){
   const x=(i-2.5)*.091;ray.set(new T.Vector3(x,.27,0).applyMatrix4(frame),axis);expect(ray.intersectObject(objects.get('n54:block')!,true),String(i)).toHaveLength(0);
   ray.set(new T.Vector3(x,.27,.047).applyMatrix4(frame),axis);const rim=ray.intersectObject(objects.get('n54:block')!,true)[0];expect(rim,String(i)).toBeDefined();expect(rim.point.clone().applyMatrix4(inverse).y).toBeCloseTo(.253,4);
  }
 });
 it('keeps the hood and roof front faces outward after coordinate conversion',()=>{
  for(const id of ['e92:hood:skin','e92:roof']){let sum=0,count=0;objects.get(id)!.traverse(o=>{if(o instanceof T.Mesh){const n=o.geometry.attributes.normal;for(let i=0;i<n.count;i++){sum+=n.getY(i);count++;}}});expect(sum/count,id).toBeGreaterThan(.5);}
 });
 it('keeps wheel centres on the same axle datums as the drivetrain and brakes',()=>{
  const driving=nativeCapabilities(model);expect(driving.wheels).toHaveLength(4);expect(driving.dynamics.wheelbase).toBeCloseTo(2.76,3);expect(driving.dynamics.powertrain?.ratios).toHaveLength(6);
  const center=(id:string)=>installedBounds(node(id)).getCenter(new T.Vector3());
  expect(center('e92:wheel:front-left:tire').x-center('e92:wheel:rear-left:tire').x).toBeCloseTo(2.76,4);
  for(const axle of ['front','rear'])for(const side of ['left','right']){
   const wheel=center(`e92:wheel:${axle}-${side}:tire`),hub=center(`e92:brake:${axle}-${side}:hub`);expect(Math.abs(wheel.x-hub.x)).toBeLessThan(.001);expect(Math.abs(wheel.y-hub.y)).toBeLessThan(.003);
  }
 });
 it('keeps seals and roof fittings inside the complete body envelope',()=>{
  for(const side of ['left','right'])expect(installedBounds(node('e92:door-aperture:'+side)).max.y).toBeLessThan(1.34);
  for(const s of [-1,1])expect(installedBounds(node('e92:roof-fittings-'+s)).max.y).toBeLessThan(1.35);
 });
 it('retains separate photo-matched upholstery and articulated cabin fittings',()=>{
  for(const side of ['left','right']){
   for(const suffix of ['base:insert','back:insert','base:thigh-support','headrest:posts','map-pocket'])expect(node('e92:seat:'+side+':'+suffix)?.assetId,suffix).toBeTruthy();
   expect(node('e92:door:'+side+':insert').parentId).toBe('e92:door:'+side);
  }
  for(const id of ['e92:dashboard:display','e92:dashboard:display-hood','e92:radio','e92:climate-controls','e92:console:insert'])expect(node(id)?.assetId,id).toBeTruthy();
  const index=new Map(model.nodes.map(n=>[n.id,n])),panel=model.openingPanels!.find(p=>p.id==='e92:dashboard:glovebox')!,pose=openingPose(panel,1).transform;
  expect(openingTransformForNode(node(panel.id+':hardware'),index,new Map([[panel.id,pose]]))?.equals(pose)).toBe(true);
  expect(visibleNodes(model,{...toggleOpening(model,defaultView(),panel.id),cabin:'driver'}).some(n=>n.id==='e92:dashboard:glovebox-bin')).toBe(true);
  const roof=toggleOpening(model,defaultView(),'e92:sunroof');expect(roof.openPanels).toContain('e92:sunroof');
  expect(model.openingPanels!.find(p=>p.id==='e92:roof:sunshade')?.follows).toBe('e92:sunroof');
 });
 it('fits the front seat covers to their own cushion and backrest datums',()=>{
  for(const side of ['left','right']){
   const seat='e92:seat:'+side,base=installedBounds(node(seat+':base')),back=installedBounds(node(seat+':back'));
   expect(back.min.y-base.max.y,seat+' cushion/back gap').toBeLessThan(.012);
   expect(back.min.x,seat+' fore/aft overlap').toBeLessThan(base.max.x);
   expect(back.max.x,seat+' fore/aft overlap').toBeGreaterThan(base.min.x);
   const head=installedBounds(node(seat+':headrest')),posts=installedBounds(node(seat+':headrest:posts'));
   expect(posts.min.y,seat+' post attachment').toBeLessThan(back.max.y);
   expect(posts.max.y,seat+' headrest attachment').toBeGreaterThan(head.min.y);
   expect(node(seat+':back:insert').parentId).toBe(seat+':back');
  }
 });
 it('closes both sill gaps and keeps the inner door fittings on their opening panel',()=>{
  for(const side of ['left','right']){
   const door='e92:door:'+side,skin=installedBounds(node(door+':skin')),card=installedBounds(node(door+':card'));
   expect(card.min.y).toBeGreaterThan(skin.min.y);expect(card.max.y).toBeLessThan(skin.max.y);
   for(const suffix of ['card','insert','pull','pocket','inner-shell'])expect(node(door+':'+suffix).parentId).toBe(door);
   const sill=installedBounds(node('e92:sill:'+side));expect(sill.min.y).toBeLessThan(.33);expect(sill.max.y).toBeGreaterThan(.32);
  }
 });
 it('supports isolated, nested and whole-car explosion with exact reassembly',()=>{
  for(const id of ['precision:6466','doc:wastegate-1','xclutch:twin-disc','n54:engine','e92:transmission','e92:front-axle','e92:rear-axle','e92:interior']){
   const view={...defaultView(),scope:id,internals:true,explosion:3};const visible=visibleNodes(model,view);expect(visible.length,id).toBeGreaterThan(2);expect(visible.every(n=>members(model,id).has(n.id)),id).toBe(true);
   const moved=offsets(model,view);expect([...moved.values()].some(v=>Math.hypot(...v)>.05),id).toBe(true);
   for(const aspect of [.46,1.6])expect(referenceFrame(model,view,[1.2,.7,1.3],aspect,42)).toBeTruthy();
  }
  const closed=offsets(model,defaultView());expect([...closed.values()].every(v=>Math.hypot(...v)===0)).toBe(true);
  expect(visibleNodes(model,{...defaultView(),hidden:['e92:hood']} ).some(n=>members(model,'e92:hood').has(n.id))).toBe(false);
 });
});

import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {beforeAll,describe,expect,it} from 'vitest';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'meshoptimizer';
import {nativeCapabilities} from '../src/driving/native-vehicle';
import release from '../data/digital-twin/2002-turbo-reference.json';
import coverage from '../data/digital-twin/2002-turbo-coverage.json';
import sources from '../data/digital-twin/2002-turbo-sources.json';
import {defaultView,members,parseReference,toggleOpening,visibleNodes,type ReferenceModel} from '../src/digital-twin/public/model';
import {installedBounds,offsets,openingPose,openingTransformForNode,referenceFrame} from '../src/digital-twin/public/layout';
import {isModelAssetPath} from '../src/graphics/model-asset-path';
import {heroShowcases} from '../src/hero/showcases';
import platforms from '../data/series/catalog-platforms.json';

let model:ReferenceModel;
const objects=new Map<string,T.Group>(),scene=new T.Scene();
const digest=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
const node=(id:string)=>model.nodes.find(part=>part.id===id)!;
beforeAll(async()=>{
 const encoded=await fs.readFile('public'+release.manifestUrl);
 expect(digest(encoded)).toBe(release.sha256);
 model=parseReference(JSON.parse(encoded.toString()));
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 for(const asset of model.assets){
  const bytes=await fs.readFile('public'+asset.url);
  expect(bytes.byteLength).toBe(asset.bytes);expect(digest(bytes)).toBe(asset.sha256);
  const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  gltf.scene.updateMatrixWorld(true);
  for(const part of model.nodes.filter(part=>part.assetId===asset.id)){
   const group=new T.Group();group.applyMatrix4(new T.Matrix4().fromArray(part.matrix));
   gltf.scene.traverse(object=>{
    if(!(object instanceof T.Mesh))return;
    let parent:T.Object3D|null=object,matched=false;
    while(parent){if(part.meshNames.includes(parent.name)){matched=true;break;}parent=parent.parent;}
    if(matched){const mesh=object.clone();mesh.matrixAutoUpdate=false;mesh.matrix.copy(object.matrixWorld);group.add(mesh);}
   });
   expect(group.children.length,part.id).toBeGreaterThan(0);objects.set(part.id,group);scene.add(group);
  }
 }
 scene.updateMatrixWorld(true);
});

describe('2002 Turbo hero reference',()=>{
 it('loads the complete bounded, hash-pinned geometry with a source for every component',()=>{
  const driving=nativeCapabilities(model);expect(driving.wheels).toHaveLength(4);expect(driving.dynamics.wheelbase).toBeCloseTo(2.5,3);expect(driving.dynamics.mass).toBe(1080);expect(driving.dynamics.powertrain?.ratios).toHaveLength(4);
  expect(objects.size).toBe(release.renderableCount);expect(objects.size).toBeGreaterThan(450);
  expect(model.assets).toHaveLength(2);expect(release.assetBytes).toBeLessThan(8*1024*1024);
  expect(coverage.triangles).toBeLessThan(800_000);expect(coverage.textureBytes).toBe(0);
  for(const part of model.nodes.filter(part=>part.assetId)){
   expect(part.evidence?.sourceIds.length,part.id).toBeGreaterThan(0);
   const actual=new T.Box3().setFromObject(objects.get(part.id)!,true),expected=installedBounds(part);
   expect(actual.min.distanceTo(expected.min),part.id).toBeLessThan(.00002);
   expect(actual.max.distanceTo(expected.max),part.id).toBeLessThan(.00002);
  }
 });
 it('keeps the demonstration outside supported catalog and account vehicle platforms',()=>{
  expect(Object.values(platforms).some(platform=>platform.id==='e20')).toBe(false);
  expect(heroShowcases.some(vehicle=>vehicle.id===model.id)).toBe(true);
  expect(model.catalog).toBeUndefined();expect(model.nodes.every(part=>!part.oem&&!part.canonicalId&&!part.guideIds.length)).toBe(true);
  expect(isModelAssetPath(model.assets[0].url,'glb')).toBe(true);
  expect(isModelAssetPath('/models/e20-lore/r1/../../private.glb','glb')).toBe(false);
  expect(isModelAssetPath('https://example.org/private.glb','glb')).toBe(false);
 });
 it('retains the reviewed attribution and excludes the unverified Turbo candidate',async()=>{
  expect(model.credits?.some(credit=>credit.author==='Kemal Çolak'&&credit.license==='CC BY 4.0')).toBe(true);
  expect(sources.assetReview[0].decision).toBe('Not used');
  expect(model.assets.some(asset=>asset.id.includes('72a33f'))).toBe(false);
  const notice=await fs.readFile('public/models/e20-lore/r1/NOTICE.txt','utf8');
  expect(notice).toContain('Kemal Çolak');expect(notice).toContain('MgOpen');
 });
 it('matches the published envelope, wheelbase and nominal tire diameter',()=>{
  const bounds=new T.Box3();for(const part of model.nodes.filter(part=>part.assetId))bounds.union(installedBounds(part));
  const size=bounds.getSize(new T.Vector3());expect(size.x).toBeCloseTo(4.220,2);expect(size.y).toBeCloseTo(1.410,2);
  const tire=(id:string)=>installedBounds(node(`wheel:${id}:tire`)).getCenter(new T.Vector3());
  expect(tire('front-left').x-tire('rear-left').x).toBeCloseTo(2.5,5);
  expect(tire('front-right').z-tire('front-left').z).toBeCloseTo(1.375,5);
  expect(tire('rear-right').z-tire('rear-left').z).toBeCloseTo(1.362,5);
  expect(installedBounds(node('wheel:front-left:tire')).getSize(new T.Vector3()).y).toBeCloseTo(.5892,4);
  expect(installedBounds(node('wheel:front-left:tire')).getSize(new T.Vector3()).z).toBeCloseTo(.185,3);
 });
 it('represents a four-cylinder eight-valve M10 and separate period turbo internals',()=>{
  expect(model.nodes.filter(part=>/^m10:piston-\d$/.test(part.id))).toHaveLength(4);
  expect(model.nodes.filter(part=>/^m10:valve--?1-\d$/.test(part.id))).toHaveLength(8);
  for(const id of ['m10:crankshaft','m10:camshaft','m10:timing-chain','m10:oil-pump','m10:mechanical-injection-pump','m10:turbo:compressor-wheel','m10:turbo:turbine-wheel','m10:turbo:shaft'])expect(node(id)?.assetId,id).toBeTruthy();
  expect(model.nodes.some(part=>/intercooler|fuel rail|ABS/.test(part.name))).toBe(false);
  for(const side of ['left','right']){
   expect(node(`e20:brake:rear-${side}:drum`).name).toContain('250 mm');
   expect(node(`e20:brake:front-${side}:disc`).name).toContain('256 mm');
   expect(members(model,`e20:brake:rear-${side}`)).toContain(`e20:brake:rear-${side}:springs`);
  }
 });
 it('carries door glass, mirror, cards and stripes with each actual hinge and restores closed poses',()=>{
  const index=new Map(model.nodes.map(part=>[part.id,part]));
  expect(model.openingPanels?.map(panel=>panel.label)).toEqual(['Hood','Left door','Right door','Glove box','Trunk']);
  for(const side of ['left','right']){
   const id='e20:body:door-'+side,panel=model.openingPanels!.find(panel=>panel.id===id)!;
   const pose=openingPose(panel,1).transform;
   for(const suffix of ['card','exterior-mirror','door-glass']){
    const part=node(`${id}:${suffix}`);expect(part).toBeDefined();
    expect(openingTransformForNode(part,index,new Map([[id,pose]]))?.equals(pose)).toBe(true);
   }
   const p=new T.Vector3(.1,.57,side==='left'?-.74:.74);
   expect(p.clone().applyMatrix4(pose).applyMatrix4(pose.clone().invert()).distanceTo(p)).toBeLessThan(1e-12);
   const opened=toggleOpening(model,defaultView(),id);expect(opened.openPanels).toContain(id);
   expect(toggleOpening(model,opened,id).openPanels).toEqual([]);
  }
 });
 it('provides reversible independent system and nested assembly separation',()=>{
  const scopes=['vehicle','system:engine','m10:turbo','getrag-242:assembly','system:driveline','system:suspension','e20:brake:rear-left','system:interior','system:hvac'];
  const before=JSON.stringify(model);
  for(const scope of scopes){
   const view={...defaultView(),scope,internals:true,explosion:4},separated=offsets(model,view);
   const parts=visibleNodes(model,view);expect(parts.length,scope).toBeGreaterThan(3);
   expect(new Set(parts.map(part=>JSON.stringify(separated.get(part.id)))).size,scope).toBeGreaterThan(3);
   for(const part of parts)expect(separated.get(part.id)?.every(Number.isFinite),part.id).toBe(true);
   expect([...offsets(model,{...view,explosion:0}).values()].every(value=>value.every(v=>v===0)),scope).toBe(true);
  }
  expect(JSON.stringify(model)).toBe(before);
 });
 it('keeps the full engine explosion inside the fitted desktop and phone cameras',()=>{
  const view={...defaultView(),scope:'m10:engine',internals:true,explosion:4},spread=offsets(model,view);
  for(const aspect of [1100/778,390/300]){
   const frame=referenceFrame(model,view,[1.2,.7,1.3],aspect,42)!;
   const target=new T.Vector3(...frame.target),axis=new T.Vector3(...frame.position).sub(target).normalize(),distance=new T.Vector3(...frame.position).distanceTo(target);
   const right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),axis).normalize(),up=new T.Vector3().crossVectors(axis,right).normalize(),tan=Math.tan(42*Math.PI/360);
   for(const part of visibleNodes(model,view)){
    const box=installedBounds(part).translate(new T.Vector3(...spread.get(part.id)!));
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
     const p=new T.Vector3(x,y,z).sub(target),depth=distance-p.dot(axis);
     expect(Math.max(Math.abs(p.dot(right))/(depth*tan*aspect),Math.abs(p.dot(up))/(depth*tan)),part.id).toBeLessThanOrEqual(1.001);
    }
   }
  }
 });
 it('keeps sampled installed under-hood components below the closed hood',()=>{
  const hood=objects.get('e20:body:hood')!;hood.traverse(object=>{if(object instanceof T.Mesh){object.material=(object.material as T.Material).clone();(object.material as T.Material).side=T.DoubleSide;}});
  const ray=new T.Raycaster(),violations:string[]=[];
  for(const [id,group]of objects){
   if(id.startsWith('e20:body:')||id.startsWith('e20:livery:')||id.startsWith('wheel:')||id.startsWith('e20:interior:'))continue;
   group.traverse(object=>{
    if(!(object instanceof T.Mesh))return;const a=object.geometry.attributes.position;
    for(let i=0;i<a.count;i+=Math.max(1,Math.floor(a.count/240))){
     const v=new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(object.matrixWorld);
     if(v.y<.73||v.x<.75||v.x>1.9||Math.abs(v.z)>.64)continue;
     ray.set(new T.Vector3(v.x,1.6,v.z),new T.Vector3(0,-1,0));const hit=ray.intersectObject(hood,true)[0];
     if(hit&&v.y>hit.point.y+.002){violations.push(id);break;}
    }
   });
  }
  expect(violations).toEqual([]);
 });
 it('keeps roof-mounted cabin fittings inside the body roof',()=>{
  const roof=objects.get('e20:body:shell')!;roof.traverse(o=>{if(o instanceof T.Mesh){o.material=(o.material as T.Material).clone();(o.material as T.Material).side=T.DoubleSide;}});
  const ray=new T.Raycaster(),violations:string[]=[];
  for(const [id,part]of objects){
   if(!/e20:interior:(headliner|visor-|grab-handle-|rearview-mirror)/.test(id))continue;
   part.traverse(o=>{if(!(o instanceof T.Mesh))return;const a=o.geometry.attributes.position;
    for(let i=0;i<a.count;i+=Math.max(1,Math.floor(a.count/120))){const p=new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);ray.set(new T.Vector3(p.x,2,p.z),new T.Vector3(0,-1,0));const hit=ray.intersectObject(roof,true)[0];if(hit&&p.y>hit.point.y-.002){violations.push(id);break;}}
   });
  }
  expect([...new Set(violations)]).toEqual([]);
 });
 it('keeps fitted inner-door surfaces behind the outer door skin',()=>{
  const ray=new T.Raycaster();
  for(const side of [-1,1]){
   const name=side<0?'left':'right',outer=objects.get(`e20:body:door-${name}`)!;
   outer.traverse(o=>{if(o instanceof T.Mesh){o.material=(o.material as T.Material).clone();(o.material as T.Material).side=T.DoubleSide;}});
   for(const id of [`e20:body:door-${name}:inner-shell`,`e20:body:door-${name}:card`]){
    let tested=0;
    objects.get(id)!.traverse(o=>{
     if(!(o instanceof T.Mesh))return;const a=o.geometry.attributes.position;
     for(let i=0;i<a.count;i+=13){
      const p=new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);
      ray.set(new T.Vector3(p.x,p.y,side*2),new T.Vector3(0,0,-side));const hit=ray.intersectObject(outer,true)[0];
      if(hit){expect(p.z*side,id).toBeLessThan(hit.point.z*side-.006);tested++;}
     }
    });expect(tested,id).toBeGreaterThan(10);
   }
  }
 });
 it('fits the cam-cover rail and keeps all four wheel rims inside the tire sidewalls',()=>{
  const inverse=new T.Matrix4().makeRotationX(Math.PI/6).setPosition(1.17,.40,0).invert();
  const bounds=(id:string)=>{const result=new T.Box3();objects.get(id)!.traverse(o=>{if(!(o instanceof T.Mesh))return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)result.expandByPoint(new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).applyMatrix4(inverse));});return result;};
  expect(Math.abs(bounds('m10:valve-cover').min.y-bounds('m10:cylinder-head').max.y)).toBeLessThan(.003);
  for(const axle of ['front','rear'])for(const side of ['left','right']){
   const rim=installedBounds(node(`wheel:${axle}-${side}:rim`)),tire=installedBounds(node(`wheel:${axle}-${side}:tire`));
   expect(rim.min.z).toBeGreaterThan(tire.min.z);expect(rim.max.z).toBeLessThan(tire.max.z);
  }
 });
 it('uses the existing rigid pivot transform for wheel, brake and steering-wheel articulation',()=>{
  expect(model.steering?.groups).toHaveLength(3);
  for(const group of model.steering!.groups){
   const pose=openingPose({id:'steering',label:'Steering',...group,slide:[0,0,0],angle:28*group.ratio},1);
   const pivot=new T.Vector3(...group.pivot);expect(pivot.clone().applyMatrix4(pose.transform).distanceTo(pivot)).toBeLessThan(1e-12);
   for(const id of group.ids)expect(members(model,id).size).toBeGreaterThan(0);
  }
 });
 it('rejects invalid source identities and articulation targets',()=>{
  expect(()=>parseReference({...model,sources:[...model.sources!,model.sources![0]]})).toThrow('Invalid geometry source');
  expect(()=>parseReference({...model,sources:[{id:'unsafe',title:'Unsafe source',url:'javascript:alert(1)'}]})).toThrow('Geometry sources must use public HTTPS URLs');
  expect(()=>parseReference({...model,steering:{maxAngle:28,groups:[{ids:['missing'],pivot:[0,0,0],axis:[0,1,0],ratio:1}]}})).toThrow('Invalid steering component');
 }); it('fits the front seat covers to their own cushion and backrest datums',()=>{
  for(const side of ['left','right']){
   const seat='e20:seat:'+side,base=installedBounds(node(seat+':cushion')),back=installedBounds(node(seat+':backrest'));
   expect(back.min.y-base.max.y,seat+' cushion/back gap').toBeLessThan(.012);
   expect(back.min.x,seat+' fore/aft overlap').toBeLessThan(base.max.x);
   expect(back.max.x,seat+' fore/aft overlap').toBeGreaterThan(base.min.x);
   const head=installedBounds(node(seat+':headrest')),posts=installedBounds(node(seat+':headrest:posts'));
   expect(posts.min.y,seat+' post attachment').toBeLessThan(back.max.y);
   expect(posts.max.y,seat+' headrest attachment').toBeGreaterThan(head.min.y);
   expect(node(seat+':backrest:insert').parentId).toBe(seat+':backrest');
  }
 });
 it('keeps the period rear backrest ahead of the parcel shelf and the exhaust tucked under the rear valance',()=>{
  expect(installedBounds(node('e20:interior:rear-backrest')).min.x).toBeGreaterThan(-1.13);
  let lowest=Infinity;objects.get('e20:exhaust:rear')!.traverse(o=>{if(o instanceof T.Mesh){const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){const p=new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);if(p.x< -1.60)lowest=Math.min(lowest,p.y);}}});expect(lowest).toBeGreaterThan(.225);
 });

});

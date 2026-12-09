import {describe,it,expect} from 'vitest';
import {Box3,BufferGeometry,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,Vector3} from 'three';
import {touringCabin,e34FrontRoofFittings} from '../tools/geometry/e34-touring-cabin.mjs';
import {engineConnections} from '../tools/geometry/e34-engine-connections.mjs';
import {openingPose,openingTransformForNode} from '../src/digital-twin/public/layout';
import {compactPart} from '../tools/geometry/local-cabin-glb.mjs';
import {touringLevelControl,touringStrutMounts,touringLevelLinkPoint} from '../tools/geometry/e34-touring-suspension.mjs';
import {touringServices} from '../src/digital-twin/public/e34-touring-service';
import {assemblyScene} from '../src/digital-twin/public/assembly-service';
import {defaultView,toggleOpening,openingIsActive,openingMotion,type ReferenceModel,type OpeningPanel} from '../src/digital-twin/public/model';

type Part={id:string;name:string;object:Group;parent:string;systems:string[];cabin?:boolean;behind?:boolean};
function collect(build:(add:(id:string,name:string,draw:(group:Group)=>void,options:Omit<Part,'id'|'name'|'object'>)=>void)=>unknown) {
 const parts:Part[]=[];
 build((id,name,draw,options)=>{const object=new Group();draw(object);parts.push({id,name,object,...options});});
 return parts;
}
describe('Touring cabin fittings',()=>{
 const parts=collect(add=>{touringCabin(add);e34FrontRoofFittings(add);});
 it('keeps the cargo floor, inner tailgate, wheelhouse trims, roof and split seats separate',()=>{
  expect(new Set(parts.map(p=>p.id)).size).toBe(parts.length);
  for(const id of ['e34trim:luggage-floor-carpet','touring:tailgate-inner-panel','touring:cargo-side-left','touring:cargo-side-right',
   'touring:rear-backrest-left','touring:rear-backrest-right','touring:headliner-rear','touring:sunroof-front-liner'])
   expect(parts.find(p=>p.id===id)?.object.children.length,id).toBeGreaterThan(0);
 });
 it('keeps interior components within the cabin construction bounds',()=>{
  for(const part of parts) {
   const b=new Box3().setFromObject(part.object,true);
   expect(b.isEmpty(),part.id).toBe(false);
   expect(b.min.x,part.id).toBeGreaterThan(-2.45);expect(b.max.x,part.id).toBeLessThan(.9);
   expect(b.min.z,part.id).toBeGreaterThan(-.86);expect(b.max.z,part.id).toBeLessThan(.86);
   expect(b.min.y,part.id).toBeGreaterThan(.28);expect(b.max.y,part.id).toBeLessThan(1.375);
  }
 });
 it('places grab-handle mounts inboard of the Touring roof edge',()=>{
  for(const part of parts.filter(part=>part.id.startsWith('touring:grab-handle-'))){
   const b=new Box3().setFromObject(part.object,true);
   expect(Math.max(Math.abs(b.min.z),Math.abs(b.max.z)),part.id).toBeLessThan(.56);
  }
 });
 it('moves the rear headrest and sunroof lining with their actual opening panel',()=>{
  for(const [id,parent]of [['touring:rear-headrest--1','touring:rear-backrest-left'],['touring:rear-headrest-1','touring:rear-backrest-right'],
   ['touring:sunroof-front-liner','touring:sunroof-front'],['touring:tailgate-inner-panel','touring:tailgate']]) {
   const part=parts.find(p=>p.id===id)!;expect(part.parent).toBe(parent);
   const nodes=new Map(parts.map(p=>[p.id,{id:p.id,parentId:p.parent}]));
   nodes.set(parent,{id:parent,parentId:'vehicle'});
   const pose=openingPose({id:parent,label:'Panel',pivot:[-1.014,.52,0],axis:[0,0,1],angle:-75,slide:[0,0,0]},1).transform;
   const transform=openingTransformForNode({id,parentId:part.parent},nodes,new Map([[parent,pose]]));
   expect(transform?.elements).toEqual(pose.elements);
  }
 });
 it('provides independent clips and screws under the corresponding trims',()=>{
  const clips=parts.filter(p=>p.behind);expect(clips.length).toBeGreaterThan(10);
  for(const clip of clips)expect(parts.some(p=>p.id===clip.parent),clip.id).toBe(true);
 });
});
describe('coordinated double roof',()=>{
 const front:OpeningPanel={id:'front',label:'Front roof',pivot:[-.103,1.384,0],axis:[0,0,1],angle:-8,
  slide:[-.55,.038,0],liftBeforeSlide:true,exclusiveWith:['rear'],coupled:{whenOpen:'rear',angle:-8,slide:[0,.038,0]}};
 const rear:OpeningPanel={id:'rear',label:'Rear roof',pivot:[0,0,0],axis:[0,1,0],angle:0,slide:[.50,-.015,0],dropBeforeSlide:true,exclusiveWith:['front']};
 const model={openingPanels:[front,rear]} as ReferenceModel;
 it('opens the front roof rearward and raises it before sliding',()=>{
  const view=toggleOpening(model,defaultView(),'front'),motion=openingMotion(front,view.openPanels!);
  const point=new Vector3(-.618,1.40,0),vent=point.clone().applyMatrix4(openingPose(motion,.30).transform),opened=point.clone().applyMatrix4(openingPose(motion,1).transform);
  expect(vent.y).toBeGreaterThan(point.y+.06);expect(vent.x).toBeCloseTo(point.x,1);
  expect(opened.x).toBeLessThan(point.x-.5);
 });
 it('moves the rear roof forward under the raised front roof and excludes the opposite control',()=>{
  const view=toggleOpening(model,toggleOpening(model,defaultView(),'front'),'rear');
  expect(view.openPanels).toEqual(['rear']);expect(openingIsActive(model,front,view.openPanels!)).toBe(true);
  const supported=openingMotion(front,view.openPanels!);expect(supported.slide[0]).toBe(0);
  const opened=new Vector3(-.625,1.40,0).applyMatrix4(openingPose(rear,1).transform);
  expect(opened.x).toBeCloseTo(-.125);expect(opened.y).toBeCloseTo(1.385);
  const back=toggleOpening(model,view,'front');expect(back.openPanels).toEqual(['front']);
  const closed=toggleOpening(model,back,'front');expect(closed.openPanels).toEqual([]);
  for(const panel of [front,rear])expect(openingIsActive(model,panel,closed.openPanels!)).toBe(false);
 });
});
describe('Touring hydraulic chassis and repair sequence',()=>{
 const parts=collect(add=>touringLevelControl(add));
 it('routes the underfloor hydraulic clips below the molded carpet level',()=>{
  const clips=parts.filter(part=>part.id.startsWith('touringsls:pipe-clip-'));
  expect(clips).toHaveLength(4);
  for(const clip of clips)expect(new Box3().setFromObject(clip.object,true).max.y,clip.id).toBeLessThan(.27);
 });
 it('seats the height-control clamp and both mounting bushes on the 15 mm stabilizer',()=>{
  const bar=parts.find(p=>p.id==='e34sys:rear-antiroll-bar')!,clamp=parts.find(p=>p.id==='touringsls:stabilizer-clamp')!;
  const point=new Vector3(...touringLevelLinkPoint);
  expect(new Box3().setFromObject(bar.object).containsPoint(point)).toBe(true);
  expect(new Box3().setFromObject(clamp.object).containsPoint(point)).toBe(true);
  const middle=bar.object.children[0] as Mesh,p=middle.geometry.getAttribute('position');
  for(let i=0;i<p.count;i++)expect(Math.hypot(p.getX(i)+1.05,p.getY(i)-.255)).toBeCloseTo(.0075,5);
  expect(parts.filter(p=>/^touringsls:stabilizer-support-[-1]+-bolt$/.test(p.id))).toHaveLength(2);
 });
 it('keeps the hydraulic struts at the rear axle and joined to both mounts',()=>{
  for(const sign of [-1,1]){
   const side=sign<0?'left':'right',suffix=sign<0?'1':'-1',{lower,upper}=touringStrutMounts(sign),
    body=new Box3().setFromObject(parts.find(p=>p.id==='e34sys:rear-damper-'+suffix)!.object),
    rod=new Box3().setFromObject(parts.find(p=>p.id==='touringsls:strut-'+side+'-rod')!.object);
   expect(body.min.x).toBeGreaterThan(-1.7);expect(body.max.x).toBeLessThan(-1.3);
   expect(body.min.y).toBeGreaterThan(.28);expect(body.containsPoint(new Vector3(...lower))).toBe(true);
   expect(rod.expandByScalar(.00001).containsPoint(new Vector3(...upper))).toBe(true);
   for(const key of ['boot','bump-stop','upper-seat','lower-seat','mount','rod-nut','lower-bolt'])
    expect(parts.some(p=>p.id==='touringsls:strut-'+side+'-'+key)).toBe(true);
  }
 });
 it('supplies equal repair families for both gearboxes and returns every completed job to its installed pose',()=>{
  for(const transmission of ['auto','manual']){
   const jobs=Object.values(touringServices).filter(job=>job.id.startsWith('e34-touring-'+transmission+'-'));
   expect(jobs).toHaveLength(10);expect(jobs.every(job=>job.engines?.join()==='M60')).toBe(true);
   for(const job of jobs){
    const done=assemblyScene({id:job.id,completed:job.steps.length});
    expect([...done.offsets.values()].every(v=>v.every(c=>c===0)),job.id).toBe(true);
    expect([...done.scaleY.values()].every(value=>value===1),job.id).toBe(true);
    expect(job.modelId).toBe('e34-530i-touring-'+(transmission==='auto'?'automatic':'manual'));
    expect(job.manuals.length).toBeGreaterThan(0);
   }
  }
 });
 it('releases stored hydraulic pressure before disconnecting a pressure component',()=>{
  for(const job of Object.values(touringServices).filter(job=>job.scope==='system:touring-level-control')){
   expect(job.steps[1].description).toContain('Switching the engine off does not release hydraulic pressure');
   expect(job.steps[1].move).toBeUndefined();
   expect(job.steps.findIndex(step=>step.move?.some(([id])=>/strut-hose|accumulator|pressure-line/.test(id)))).toBeGreaterThan(1);
  }
 });
});
it('keeps reflected brake faces outward when the mirror transform is baked',()=>{
 const geometry=new BufferGeometry();geometry.setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
 geometry.computeVertexNormals();const group=new Group(),mesh=new Mesh(geometry,new MeshBasicMaterial());
 mesh.scale.x=-1;group.add(mesh);compactPart(group);
 const result=(group.children[0] as Mesh).geometry.toNonIndexed(),p=result.getAttribute('position'),n=result.getAttribute('normal');
 const a=new Vector3().fromBufferAttribute(p,0),b=new Vector3().fromBufferAttribute(p,1),c=new Vector3().fromBufferAttribute(p,2);
 expect(b.sub(a).cross(c.sub(a)).dot(new Vector3().fromBufferAttribute(n,0))).toBeGreaterThan(0);
});
describe('engine-specific cable and hose interfaces',()=>{
 for(const engine of ['M50TU','M60B30'])it(engine+' keeps each hose endpoint in its matching connector',()=>{
  let receipt:ReturnType<typeof engineConnections>;
  const parts=collect(add=>receipt=engineConnections(add,engine,{heaterAssemblyId:(engine==='M50TU'?'m50':'m60')+'connection:heater-valve'}));
  for(const endpoint of receipt!.endpoints) {
   const point=new Vector3(...endpoint.point),hose=parts.find(p=>p.id===endpoint.hose)!,connector=parts.find(p=>p.id===endpoint.connector)!;
   expect(connector.parent).toBe(hose.id);
   const a=new Box3().setFromObject(hose.object).expandByScalar(.0001),b=new Box3().setFromObject(connector.object).expandByScalar(.0001);
   expect(a.containsPoint(point),hose.id).toBe(true);expect(b.containsPoint(point),connector.id).toBe(true);
   expect(a.intersectsBox(b),connector.id).toBe(true);
  }
  const prefix=engine==='M50TU'?'m50connection:':'m60connection:';
  expect(parts.every(p=>p.id.startsWith(prefix))).toBe(true);
  for(const id of ['accelerator-cable','accelerator-inner','cable-bracket','cable-adjuster','cable-bulkhead-grommet'])
   expect(parts.some(p=>p.id===prefix+id)).toBe(true);
 });
});

import {describe,it,expect} from 'vitest';
import {existsSync,readFileSync} from 'node:fs';
import {e36Services} from '../src/digital-twin/public/e36-service';
import {assemblyScene,availableAssemblyServices} from '../src/digital-twin/public/assembly-service';
import {parseReference,defaultView,visibleNodes,toggleOpening,hasCabinOpening} from '../src/digital-twin/public/model';
import {guidesForSeries,repairTopic} from '../src/repair/library';
import {serviceGuide} from '../src/servicing/service';
import {workshopPartService} from '../src/servicing/workshop-service';
import {componentCoverage} from '../src/servicing/component-coverage';
import {communityTagsForSeries} from '../src/community/content';
import {e36Guides} from '../src/series/e36-repairs';
import {wiringAsset,wiringScope,wiringReferences,wiringFor} from '../src/data/wiring-routes';
import {withWiring,wiringGeometry} from '../src/digital-twin/public/wiring-model';
import {offsets,installedBounds} from '../src/digital-twin/public/layout';
import e36Release from '../data/digital-twin/e36-reference.json';

describe('E36 service navigation and source separation',()=>{
 it('pins the production model used by authenticated Build Studio saves',()=>{
  const sql=readFileSync('supabase/migrations/20261130030700_e36_platform_workflows.sql','utf8');
  expect(sql).toContain("('"+e36Release.id+"',"+e36Release.revision+",'"+e36Release.sha256+"')");
  expect(sql).toContain("and revision="+e36Release.revision+" and sha256='"+e36Release.sha256+"'");
  expect(sql).toContain('on conflict(id,revision) do nothing');
  expect(sql).toContain('E36 reference pin differs from the release manifest');
 });
 it('offers E36 model and engine tags without E34-only choices',()=>{
  const tags=communityTagsForSeries('e36');
  expect(tags.find(tag=>tag.family==='Model')?.id).toBe('model:e36-325i');
  expect(tags.filter(tag=>tag.family==='Engine').map(tag=>tag.label)).toEqual(['M50TU']);
  expect(tags.some(tag=>tag.id==='body:coupe')).toBe(true);
  expect(tags.some(tag=>tag.id==='model:525i')).toBe(false);
 });
 it('connects every authored E36 topic, immutable guide and actual tools',()=>{
  for(const job of Object.values(e36Services)){
   expect(repairTopic(job.topic,'e36')?.guide).toBe(job.topic);
   const guide=serviceGuide(job.topic);
   expect(guide?.guide.steps.map(step=>step.title)).toEqual(job.steps.map(step=>step.action));
   expect(guide?.guide.jobSupport?.steps).toHaveLength(job.steps.length);
   expect(guide?.revision).toMatch(/^[a-f0-9]{24}$/);
   expect(guide?.guide.evidence?.every(link=>link.href.startsWith('https://charm.li/BMW/1995/325is'))).toBe(true);
  }
  expect(serviceGuide('e36-clutch')?.tools.some(tool=>tool.name.includes('21 2 130'))).toBe(true);
  expect(guidesForSeries('e36').some(guide=>guide.slug.startsWith('e30-'))).toBe(false);
  expect(repairTopic('e36-water-pump','e30')).toBeUndefined();
 });
 it('keeps the M50 shared geometry on E36 service pages',()=>{
  const service=workshopPartService('e36',{id:'m50:water-pump',systemIds:['system:engine']},'e36-325i-coupe-manual');
  expect(service?.jobs[0].guide).toBe('e36-water-pump');
  expect(service?.jobs[0].manual.href).toContain('/1995/325is');
 });
 it('returns every removed service component to its installed position',()=>{
  for(const job of Object.values(e36Services)){
   const final=assemblyScene({id:job.id,completed:job.steps.length});
   expect([...final.offsets.values()].every(offset=>offset.every(value=>value===0))).toBe(true);
   expect(final.openPanels).toHaveLength(0);
   expect([...final.scaleY.values()].every(scale=>scale===1)).toBe(true);
  }
 });
 it('uses one guide for each repair and keeps independent side selections',()=>{
  expect(Object.keys(e36Services)).toHaveLength(14);
  expect(e36Guides).toHaveLength(9);
  expect(new Set(e36Guides.map(guide=>guide.slug)).size).toBe(e36Guides.length);
  for(const kind of ['front-brakes','rear-brakes','front-strut','rear-shock','front-arms']){
   const left=e36Services[`e36-left-${kind}` as keyof typeof e36Services];
   const right=e36Services[`e36-right-${kind}` as keyof typeof e36Services];
   expect(left.title).toBe(right.title);
   expect(left.topic).toBe(right.topic);
   expect(left.steps.map(step=>step.action)).toEqual(right.steps.map(step=>step.action));
  }
 });
});

const receiptFile='work/e36/model/review.json';
const receipt=existsSync(receiptFile)?JSON.parse(readFileSync(receiptFile,'utf8')):null;
describe.skipIf(!receipt||receipt.release.revision<43)('E36 generated model integration',()=>{
 const model=receipt?parseReference(JSON.parse(readFileSync('work/e36/model'+receipt.release.manifestUrl,'utf8'))):null!;
 it('offers all registered repairs only with their modeled access parts',()=>{
  expect(availableAssemblyServices(model).map(job=>job.id).sort()).toEqual(Object.keys(e36Services).sort());
  const pump=model.nodes.find(node=>node.id==='m50:water-pump')!;
  expect(componentCoverage(pump,model.catalog?.bindings[pump.id],{id:model.id,revision:model.revision}).authoredRepairGuides).toBe(1);
  expect(availableAssemblyServices({...model,revision:42}).some(job=>job.id==='e36-left-front-strut')).toBe(false);
  const missing={...model,nodes:model.nodes.filter(node=>node.id!=='e36bay:fan-screw-1')};
  expect(availableAssemblyServices(missing).some(job=>job.id==='e36-water-pump')).toBe(false);
 });
 it('separates the verified Style 18 wheels, tires and five bolts at every corner',()=>{
  for(const axle of ['front','rear'])for(const side of ['left','right']){
   const root=`wheel:${axle}-${side}`,rim=model.nodes.find(node=>node.id===root)!;
   expect(rim.oem).toBe('36111092968');
   expect(model.nodes.filter(node=>node.id.startsWith(root+':bolt-'))).toHaveLength(5);
   const tire=model.nodes.find(node=>node.id===root+':tire')!;
   expect(tire.parentId).toBe(root);
   expect(Math.abs(tire.bounds!.max[1]-tire.bounds!.min[1]-.627)).toBeLessThan(.002);
   expect(model.nodes.find(node=>node.id===root+':center-cap')?.assetId).toBe(rim.assetId);
  }
 });
 it('provides separately selectable column shells and suspension mounting hardware',()=>{
  const node=(id:string)=>model.nodes.find(node=>node.id===id)!;
  expect(node('e36cabin:column-trim-upper').oem).toBe('32311093251');
  expect(node('e36cabin:column-trim-lower').oem).toBe('32311093274');
  expect(model.nodes.filter(n=>/^e36cabin:column-trim-clip-/.test(n.id))).toHaveLength(3);
  expect(model.nodes.filter(n=>/^e36cabin:column-bracket:bolt-/.test(n.id))).toHaveLength(2);
  for(const side of ['left','right']){
   expect(model.nodes.filter(n=>n.id.startsWith(`e36axle:front-${side}:top-nut-`))).toHaveLength(3);
   expect(model.nodes.filter(n=>n.id.startsWith(`e36axle:rear-${side}:shock-top-nut-`))).toHaveLength(2);
   expect(node(`e36axle:front-${side}:rod-washer`).oem).toBe('31336776760');
   const spring=node(`e36axle:front-${side}:spring`);
   expect(spring.matrix[13]).toBeGreaterThan(.50);
   expect(spring.matrix[13]).toBeLessThan(.60);
   expect(spring.bounds!.min[1]).toBeGreaterThan(-.01);
   expect(spring.bounds!.max[1]).toBeLessThan(.21);
   expect(Math.abs(spring.matrix[4])).toBeGreaterThan(.1);
   expect(node(`e36axle:rear-${side}:shock-tower`).assetId).toBeTruthy();
   expect(node(`e36axle:front-${side}:abs-sensor`).oem).toBe('34521163027');
   expect(node(`e36axle:rear-${side}:abs-sensor`).oem).toBe('34521163028');
  }
 });
 it.skipIf(!receipt||receipt.release.revision<54)('keeps the rear exhaust outlets behind the bumper envelope',()=>{
  const silencer=installedBounds(model.nodes.find(node=>node.id==='e36exhaust:rear-silencer')!)!;
  const bumper=installedBounds(model.nodes.find(node=>node.id==='e36body:rear-bumper')!)!;
  expect(silencer.min.x-bumper.min.x).toBeGreaterThan(.020);
  expect(silencer.min.x-bumper.min.x).toBeLessThan(.040);
  expect(model.catalog!.bindings['e36exhaust:rear-silencer'].assemblyIds.length).toBeGreaterThan(0);
 });
 it('keeps the fan hardware and trunk-trim retainers with their removed assemblies',()=>{
  const fan=assemblyScene({id:'e36-water-pump',completed:2});
  for(let i=1;i<=3;i++){
   expect(fan.offsets.get('e36bay:fan-screw-'+i)).toEqual(fan.offsets.get('e36bay:cooling-fan'));
   expect(fan.offsets.get('e36bay:fan-washer-'+i)).toEqual(fan.offsets.get('e36bay:cooling-fan'));
  }
  const trunk=assemblyScene({id:'e36-left-rear-shock',completed:1});
  expect(trunk.offsets.get('e36luggage:side-trim-left:rivet')).toEqual(trunk.offsets.get('e36luggage:side-trim-left'));
  expect(model.nodes.filter(n=>/^e36gearbox:case-bolt-/.test(n.id))).toHaveLength(9);
 });
 it.skipIf(!receipt||receipt.release.revision<51)('seats both rear springs between their pads and mirrors the native front arms',()=>{
  const part=(id:string)=>model.nodes.find(node=>node.id===id)!;
  for(const side of ['left','right']){
   const root=`e36axle:rear-${side}`,spring=part(root+':spring').bounds!;
   expect(Math.abs(spring.min[1]-part(root+':spring-pad-lower').bounds!.max[1])).toBeLessThan(.0001);
   expect(part(root+':spring-pad-upper').bounds!.min[1]-spring.max[1]).toBeGreaterThan(0);
   expect(part(root+':spring-pad-upper').bounds!.min[1]-spring.max[1]).toBeLessThan(.0003);
  }
  const left=part('e36axle:front-left:control-arm'),right=part('e36axle:front-right:control-arm');
  expect(left.oem).toBe('31126758513');expect(right.oem).toBe('31126758514');
  expect(Math.abs(left.bounds!.min[2]+right.bounds!.max[2])).toBeLessThan(.00005);
  expect(Math.abs(left.bounds!.max[2]+right.bounds!.min[2])).toBeLessThan(.00005);
  expect(model.catalog!.bindings[left.id].guideIds).toContain('e36-control-arm');
 });
 it('connects and independently isolates E36 harness branches with removable sleeves',()=>{
  expect(wiringFor(model)).toBe(wiringReferences.e36);
  const wired=withWiring(model),view={...defaultView(),scope:wiringScope,shell:'hidden' as const};
  const parts=visibleNodes(wired,view);
  expect(wiringReferences.e36.routes).toHaveLength(31);
  expect(parts).toHaveLength(62);
  expect(parts.every(node=>node.assetId===wiringAsset)).toBe(true);
  const half=offsets(wired,{...view,explosion:2});
  for(const node of parts){const geometry=wiringGeometry(wired,node.id)!;
   expect(geometry.points.length).toBeGreaterThan(1);
   expect(half.get(node.id)?.every(Number.isFinite)).toBe(true);
   if(geometry.sleeve)expect(half.get(node.id)).not.toEqual([0,0,0]);
   else expect(half.get(node.id)).toEqual([0,0,0]);
  }
  const routes=wiringReferences.e36.routes,get=(id:string)=>routes.find(route=>route.id===id)!.points;
  expect(get('front-body')[0]).toEqual(get('dashboard')[0]);
  expect(get('right-sill')[0]).toEqual(get('dashboard').at(-1));
  expect(get('left-sill')[0]).toEqual(get('dashboard')[1]);
  expect(get('right-sill').at(-1)).toEqual(get('rear-lamps').at(-1));
  for(let i=1;i<=6;i++)for(const [kind,junction]of [['injector',[.81,.62,.03]],['coil',[.78,.66,.25]]] as const){
   expect(get(kind+'-'+i)[0]).toEqual(junction);
   expect(get('engine-main')).toContainEqual(junction);
  }
  const single=visibleNodes(wired,{...view,scope:'wiring:engine-main'});
  expect(single.map(node=>node.id)).toEqual(['wiring:engine-main','wiring:engine-main:sleeve']);
 });
 it('moves glove-box hardware with the lid and retains its part record',()=>{
  const opened=toggleOpening(model,defaultView(),'e36cabin:glovebox');
  expect(opened.openPanels).toContain('e36cabin:glovebox');
  for(const id of ['hinge-1','hinge-2','latch'])expect(model.nodes.find(node=>node.id==='e36cabin:glovebox:'+id)?.parentId).toBe('e36cabin:glovebox');
  expect(model.catalog?.bindings['e36cabin:glovebox'].manual[0].href).toContain('/Glove%20Compartment/');
 });
 it('can operate the seats, doors and sunroof from within the cabin',()=>{
  for(const id of ['e36cabin:glovebox','e36cabin:rear-backrest-left','e36cabin:seat-right:backrest','e36body:door-left','e36body:sunroof'])expect(hasCabinOpening(model,id)).toBe(true);
  expect(hasCabinOpening(model,'e36body:hood')).toBe(false);
 });
 it('exposes the E36 seat frame and fasteners without keeping the cushion in the way',()=>{
  const nodes=visibleNodes(model,{...defaultView(),scope:'system:front-seat-left',internals:true});
  expect(nodes.some(node=>node.id==='e36cabin:seat-left:frame')).toBe(true);
  expect(nodes.filter(node=>node.id.includes(':mount-bolt-'))).toHaveLength(4);
  expect(nodes.some(node=>node.id==='e36cabin:seat-left:cushion')).toBe(false);
 });
 it('keeps the door regulator with its trim inspection and separates pillar linings',()=>{
  const nodes=visibleNodes(model,{...defaultView(),scope:'system:door-trim-front-left',internals:true});
  expect(nodes.some(node=>node.id==='e36body:door-left:regulator')).toBe(true);
  expect(nodes.some(node=>node.id==='e36body:door-left:door-card')).toBe(false);
  expect(model.nodes.filter(node=>/^e36cabin:pillar-lining-(?:a|c|rail)-(?:left|right)$/.test(node.id)&&node.assetId)).toHaveLength(6);
  expect(model.nodes.filter(node=>/^e36cabin:pillar-lining-a-(?:left|right):clip-/.test(node.id)&&node.assetId)).toHaveLength(6);
  expect(model.nodes.filter(node=>/^e36cabin:grab-handle-.*:screw-/.test(node.id)&&node.assetId)).toHaveLength(6);
 });
 it.skipIf(!receipt||receipt.release.revision<44)('fits the cabin mouldings inside their panels and retains independent opening parts',()=>{
  const part=(id:string)=>model.nodes.find(node=>node.id===id)!;
  for(const side of ['left','right']){
   const door=part('e36body:door-'+side),card=part(door.id+':door-card');
   expect(card.bounds!.min[0]).toBeGreaterThan(door.bounds!.min[0]);
   expect(card.bounds!.max[0]).toBeLessThan(door.bounds!.max[0]);
   expect(card.bounds!.min[1]).toBeGreaterThan(door.bounds!.min[1]);
   expect(card.bounds!.max[1]).toBeLessThan(door.bounds!.max[1]);
   for(const suffix of ['door-card','pull','pocket','latch-handle','speakers'])expect(part(door.id+':'+suffix).parentId).toBe(door.id);
   const back=part(`e36cabin:seat-${side}:backrest`),cover=part(`e36cabin:seat-${side}:back-cover`),cushion=part(`e36cabin:seat-${side}:cushion`);
   expect(cover.bounds!.min[0]).toBeLessThan(back.bounds!.min[0]);
   expect(cover.bounds!.min[2]).toBeGreaterThan(back.bounds!.min[2]);
   expect(cover.bounds!.max[2]).toBeLessThan(back.bounds!.max[2]);
   expect(back.bounds!.min[1]).toBeLessThan(cushion.bounds!.max[1]);
   expect(cover.parentId).toBe(back.id);
   expect(part(`e36cabin:seat-${side}:headrest`).parentId).toBe(back.id);
   expect(part('e36cabin:rear-bolster-'+side).parentId).not.toBe('e36cabin:rear-backrest-'+side);
  }
  expect(part('e36cabin:dashboard-vent-right').parentId).not.toBe('e36cabin:glovebox');
  expect(part('e36cabin:glovebox-liner').parentId).not.toBe('e36cabin:glovebox');
  const leftBack=part('e36cabin:rear-backrest-left').bounds!,rightBack=part('e36cabin:rear-backrest-right').bounds!;
  expect(rightBack.min[2]-leftBack.max[2]).toBeGreaterThan(0);
  expect(rightBack.min[2]-leftBack.max[2]).toBeLessThan(.004);
  expect(leftBack.max[2]-leftBack.min[2]).toBeGreaterThan((rightBack.max[2]-rightBack.min[2])*1.4);
  const rearTrim=part('e36luggage:rear-trim').bounds!,lid=part('e36body:trunk').bounds!;
  expect(rearTrim.min[0]).toBeGreaterThan(lid.min[0]+.060);
  expect(rearTrim.max[1]).toBeLessThan(lid.max[1]-.012);
  expect(model.catalog?.bindings['e36cabin:headliner'].manual.length).toBeGreaterThan(0);
  expect(model.catalog?.bindings['e36cabin:dead-pedal'].assemblyIds.length).toBeGreaterThan(0);
 });
 it('keeps selector-fork information separate from clutch service and reaches the clutch with the input shaft',()=>{
  expect(model.catalog?.bindings['e36gearbox:fork-first-second'].guideIds).not.toContain('e36-clutch');
  const shaft=model.nodes.find(node=>node.id==='e36gearbox:input-shaft')!,disc=model.nodes.find(node=>node.id==='e36gearbox:clutch-disc')!;
  expect(shaft.bounds!.max[0]).toBeGreaterThan(disc.bounds!.max[0]);
  expect(model.nodes.find(node=>node.id==='e36gearbox:pilot-bearing')?.oem).toBe('11211720310');
  expect(Object.values(model.catalog!.bindings).flatMap(binding=>binding.guideIds).every(id=>id.startsWith('e36-'))).toBe(true);
 });
 it.skipIf(!receipt||receipt.release.revision<46)('keeps the sport-seat fittings attached and clears the console between both cushions',()=>{
  const part=(id:string)=>model.nodes.find(node=>node.id===id)!;
  const rearConsole=part('e36cabin:console:rear-shell').bounds!;
  for(const side of ['left','right']){
   const root=`e36cabin:seat-${side}`,back=part(root+':backrest'),cushion=part(root+':cushion');
   expect(part(root+':thigh-extension').parentId).toBe(cushion.id);
   expect(part(root+':headrest').parentId).toBe(back.id);
   expect(part(root+':headrest-post-1').parentId).toBe(root+':headrest');
   expect(part(root+':headrest-guide-1').parentId).toBe(back.id);
   expect(part(root+':headrest').bounds!.max[1]).toBeLessThan(1.28);
   if(side==='left')expect(rearConsole.min[2]-cushion.bounds!.max[2]).toBeGreaterThan(.002);
   else expect(cushion.bounds!.min[2]-rearConsole.max[2]).toBeGreaterThan(.002);
   const binding=model.catalog!.bindings[back.id];
   expect(binding.visualSources?.some(link=>link.url.includes('bmw_sports_seat_frame_electrical'))).toBe(true);
   expect(binding.manual[0].href).toContain('/1995/325is');
   const open=toggleOpening(model,defaultView(),back.id);
   expect(open.openPanels).toContain(back.id);
   expect(toggleOpening(model,open,back.id).openPanels).not.toContain(back.id);
  }
  for(const suffix of ['shift-surround','window-switches','front-ashtray','cup-holder','handbrake']){
   const node=part('e36cabin:console:'+suffix);
   expect(node.assetId).toBeTruthy();
   expect(model.catalog!.bindings[node.id].assemblyIds.length).toBeGreaterThan(0);
  }
 });
 it.skipIf(!receipt||receipt.release.revision<53)('retains cockpit component identities, fitted covers and source links when separating and reassembling',()=>{
  const part=(id:string)=>model.nodes.find(node=>node.id===id)!;
  const children=[
   ['e36cabin:instruments:dial-face','e36cabin:instruments'],
   ['e36cabin:instruments:lens','e36cabin:instruments'],
   ['e36cabin:steering-wheel:frame','e36cabin:steering-wheel'],
   ['e36cabin:steering-airbag','e36cabin:steering-wheel'],
   ['e36cabin:pedal-brake:pad','e36cabin:pedal-brake'],
   ['e36cabin:pedal-clutch:pad','e36cabin:pedal-clutch'],
   ['e36cabin:pedal-accelerator:hinge','e36cabin:pedal-accelerator'],
   ['e36cabin:pedal-accelerator:lever','e36cabin:pedal-accelerator'],
   ['e36cabin:console:storage-pocket','e36cabin:console'],
  ];
  const spread=offsets(model,{...defaultView(),explosion:1});
  const closed=offsets(model,defaultView());
  for(const [id,parent]of children){
   const node=part(id);expect(node?.assetId,id).toBeTruthy();expect(node.parentId).toBe(parent);
   expect(model.catalog!.bindings[id].assemblyIds.length,id).toBeGreaterThan(0);
   expect(model.catalog!.bindings[id].manual[0].href,id).toContain('/1995/325is');
   expect(spread.get(id)?.some(value=>Math.abs(value)>.001),id).toBe(true);
   expect(closed.get(id)?.every(value=>value===0),id).toBe(true);
  }
  const housing=installedBounds(part('e36cabin:instruments'));
  expect(housing.containsBox(installedBounds(part('e36cabin:instruments:lens')))).toBe(true);
  for(const side of ['clutch','brake']){
   const pad=installedBounds(part('e36cabin:pedal-'+side+':pad'));
   expect(pad.intersectsBox(installedBounds(part('e36cabin:pedal-'+side)))).toBe(true);
   expect(pad.min.y).toBeGreaterThan(.34);
  }
  const surround=installedBounds(part('e36cabin:console:shift-surround'));
  const boot=installedBounds(part('e36cabin:shifter-boot'));
  expect(Math.abs(surround.max.y-boot.min.y)).toBeLessThan(.002);
 });
});

import {describe,it,expect} from 'vitest';
import {existsSync,readFileSync} from 'node:fs';
import {e36Services} from '../src/digital-twin/public/e36-service';
import {assemblyScene,availableAssemblyServices} from '../src/digital-twin/public/assembly-service';
import {parseReference,defaultView,visibleNodes,toggleOpening} from '../src/digital-twin/public/model';
import {guidesForSeries,repairTopic} from '../src/repair/library';
import {serviceGuide} from '../src/servicing/service';
import {workshopPartService} from '../src/servicing/workshop-service';
import {componentCoverage} from '../src/servicing/component-coverage';
import {communityTagsForSeries} from '../src/community/content';

describe('E36 service navigation and source separation',()=>{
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
  }
 });
});

const receiptFile='work/e36/model/review.json';
const receipt=existsSync(receiptFile)?JSON.parse(readFileSync(receiptFile,'utf8')):null;
describe.skipIf(!receipt||receipt.release.revision<30)('E36 generated model integration',()=>{
 const model=receipt?parseReference(JSON.parse(readFileSync('work/e36/model'+receipt.release.manifestUrl,'utf8'))):null!;
 it('offers all registered repairs only with their modeled access parts',()=>{
  expect(availableAssemblyServices(model).map(job=>job.id).sort()).toEqual(Object.keys(e36Services).sort());
  const pump=model.nodes.find(node=>node.id==='m50:water-pump')!;
  expect(componentCoverage(pump,model.catalog?.bindings[pump.id],{id:model.id,revision:model.revision}).authoredRepairGuides).toBe(1);
 });
 it('moves glove-box hardware with the lid and retains its part record',()=>{
  const opened=toggleOpening(model,defaultView(),'e36cabin:glovebox');
  expect(opened.openPanels).toContain('e36cabin:glovebox');
  for(const id of ['hinge-1','hinge-2','latch'])expect(model.nodes.find(node=>node.id==='e36cabin:glovebox:'+id)?.parentId).toBe('e36cabin:glovebox');
  expect(model.catalog?.bindings['e36cabin:glovebox'].manual[0].href).toContain('/Glove%20Compartment/');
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
  expect(model.nodes.filter(node=>/^e36cabin:pillar-lining-/.test(node.id)&&node.assetId)).toHaveLength(6);
  expect(model.nodes.filter(node=>/^e36cabin:grab-handle-.*:screw-/.test(node.id)&&node.assetId)).toHaveLength(6);
 });
 it('keeps selector-fork information separate from clutch service and reaches the clutch with the input shaft',()=>{
  expect(model.catalog?.bindings['e36gearbox:fork-first-second'].guideIds).not.toContain('e36-clutch');
  const shaft=model.nodes.find(node=>node.id==='e36gearbox:input-shaft')!,disc=model.nodes.find(node=>node.id==='e36gearbox:clutch-disc')!;
  expect(shaft.bounds!.max[0]).toBeGreaterThan(disc.bounds!.max[0]);
  expect(model.nodes.find(node=>node.id==='e36gearbox:pilot-bearing')?.oem).toBe('11211720310');
  expect(Object.values(model.catalog!.bindings).flatMap(binding=>binding.guideIds).every(id=>id.startsWith('e36-'))).toBe(true);
 });
});

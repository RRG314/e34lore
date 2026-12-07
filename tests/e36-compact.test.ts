import {describe,it,expect,vi} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ModelCredits} from '../src/components/ModelCredits';
import {Box3,Matrix4,Vector3} from 'three';
import {e36CompactId,compactManual} from '../src/series/e36-compact';
import {e36CompactServices} from '../src/digital-twin/public/e36-compact-service';
import {guidesForSeries,guidesForReference,browseRepairTopics} from '../src/repair/library';
import {defaultView,parseReference,visibleNodes,type ReferenceNode} from '../src/digital-twin/public/model';
import {planFor,separationOffset} from '../src/digital-twin/public/explosion';
import {referenceVariantOffsets} from '../src/digital-twin/public/variant-layout';
import {wiringAsset,wiringFor,wiringWorkshopHref} from '../src/data/wiring-routes';
import {wiringCircuitsFor} from '../src/data/wiring';
import {diagnosticFlowsFor} from '../src/domain/diagnostic-flows';
import {workshopPartService,workshopManualForSystem} from '../src/servicing/workshop-service';
import {linkageTransform,openingPose} from '../src/digital-twin/public/layout';
import {reviewCatalogFetch} from '../src/demo/backend';
import {e36CompactPreviewPlugin,validateCompactPublication} from '../scripts/vite/e36-compact-preview-plugin.mjs';
import notices from '../data/model-notices.json';
import {e36CompactMaintenanceGuides,e36CompactMaintenanceSpecs} from '../src/series/e36-compact-maintenance';
import {specsForNode,specsForPart,specsForSelection,repairPartContext} from '../src/servicing/repair-specs';
import {preferredCatalogPosition} from '../src/domain/catalog';
import {catalogPartIdentity} from '../src/domain/part-identity';
import {compactFluids,compactServiceLocations} from '../src/series/e36-compact-quick-reference';
import {compactFusePositions,compactFuseCircuits,filterCompactFuses,compactFuseCircuitHref} from '../src/series/e36-compact-fuses';
import {quickReferenceHighlights,quickReferenceModelHref} from '../src/data/quick-reference-model';

describe('Compact reference',()=>{
 it('displays the creator, source, license and adaptation notice together',()=>{
  const notice=notices[e36CompactId];
  const html=renderToStaticMarkup(createElement(ModelCredits,{referenceId:e36CompactId}));
  for(const text of [notice.title,notice.author,notice.url,notice.license,notice.licenseUrl,'Adapted by E34 Lore','custom trim and lowered suspension']) expect(html).toContain(text);
 });
 it('keeps coupe and Compact repair documents separate',()=>{
  expect(guidesForReference('e36',e36CompactId)).toHaveLength(56);
  expect(guidesForReference('e36','e36-325i-coupe-manual').every(guide=>!guide.slug.startsWith('e36-compact-'))).toBe(true);
 });
 it('exposes and separates native internals on the first mechanical revision',()=>{
  const node=(id:string,parentId:string|null,assetId:string|null)=>({id,parentId,name:id,kind:assetId?'part':'assembly',assetId,systemIds:assetId?['system:m42-engine']:[],meshNames:assetId?[id]:[],matrix:new Matrix4().toArray(),bounds:assetId?{min:[-.1,-.1,-.1],max:[.1,.1,.1]}:null,internal:!!assetId,exterior:false,paintSurface:false,canonicalId:null,oem:null,guideIds:[],thumbnail:null,displayDirection:[0,1,0]});
  const model=parseReference({schemaVersion:2,units:'m',id:e36CompactId,revision:1,reference:'318ti',mechanicalExplosion:true,assets:[{id:'engine',url:'/models/e36-lore/r1/'+'0'.repeat(64)+'.glb',sha256:'0'.repeat(64),bytes:1}],nodes:[node('vehicle',null,null),node('system:m42-engine','vehicle',null),node('m42:piston-1','system:m42-engine','engine'),node('m42:piston-2','system:m42-engine','engine')],credit:{author:'E34 Lore',url:'https://e34lore.com',license:'Apache-2.0',licenseUrl:'https://www.apache.org/licenses/LICENSE-2.0'},limits:'Reference geometry'});
  expect(visibleNodes(model,defaultView())).toHaveLength(0);
  expect(visibleNodes(model,{...defaultView(),explosion:1})).toHaveLength(2);
  const plans=model.nodes.filter(n=>n.assetId).map(n=>planFor(model,'vehicle',n));
  expect(plans[0].path).not.toEqual(plans[1].path);
 });
 it('keeps each written repair aligned with its model sequence',()=>{
  const jobs=Object.values(e36CompactServices),guides=guidesForSeries('e36').filter(g=>g.slug.startsWith('e36-compact-'));
  expect(jobs).toHaveLength(38);expect(guides).toHaveLength(jobs.length+18);
  for(const job of jobs){
   expect(job.modelId).toBe(e36CompactId);
   const guide=guides.find(g=>g.slug===job.guide);expect(guide,job.id).toBeDefined();
   expect(guide!.engines).toEqual(['M42']);
   expect(guide!.steps.map(step=>step.title)).toEqual(job.steps.map(step=>step.action));
   expect(guide!.jobSupport!.steps).toHaveLength(job.steps.length);
  }
 });
 it('uses the Compact shaft, damper and differential specifications',()=>{
  const text=(id:keyof typeof e36CompactServices)=>e36CompactServices[id].steps.map(step=>step.description).join(' ');
  expect(text('e36-compact-left-halfshaft')).toContain('M22×1.5');
  expect(text('e36-compact-left-halfshaft')).toContain('200 N·m');
  expect(text('e36-compact-left-rear-shock')).toContain('77 N·m');
  expect(text('e36-compact-left-rear-shock')).not.toContain('100 Nm');
  expect(text('e36-compact-rear-differential')).toContain('110 N·m');
  expect(text('e36-compact-rear-differential')).not.toContain('95 Nm');
 });
 it('keeps shared component IDs attached to the selected variant’s guide and manual',()=>{
  const node={id:'e36axle:rear-left:shock',systemIds:['system:rear-suspension']};
  const compact=workshopPartService('e36',node,e36CompactId)!;
  expect(compact.jobs.some(job=>job.guide==='e36-compact-left-rear-shock')).toBe(true);
  expect(compact.jobs.every(job=>!job.guide||job.guide.startsWith('e36-compact-'))).toBe(true);
  expect(workshopManualForSystem('e36',node,e36CompactId).href).toContain('/318ti%20');
  expect(workshopManualForSystem('e36',node,'e36-325i-coupe-manual').href).toContain('/325is%20');
 });
 it('preserves slashes within factory manual component names',()=>{
  const url=compactManual('Transmission and Drivetrain/Manual Transmission/Transaxle/Service and Repair/','Manual').href;
  expect(url).toContain('/Manual%20Transmission%2FTransaxle/');
  expect(compactManual('Heating and Air Conditioning/Cabin Air Filter / Purifier/','Filter').href).toContain('/Cabin%20Air%20Filter%20%2F%20Purifier/');
 });
 it('keeps the editable Compact preview local',()=>{
  vi.stubEnv('E34_E36_COMPACT_BUILD','0');vi.stubEnv('E34_E36_COMPACT_PREVIEW','1');vi.stubEnv('E34_SITE_MODE','local');
  try{
   expect(()=>e36CompactPreviewPlugin('build')).toThrow('local only');
   vi.stubEnv('E34_SITE_MODE','production');expect(()=>e36CompactPreviewPlugin('serve')).toThrow('local only');
  }finally{vi.unstubAllEnvs();}
 });
 it('checks source notices without applying a commercial-use build block',()=>{
  const notice=notices[e36CompactId];
  const receipt={publication:'noncommercial-reference',license:notice.license,licenseBasis:'public-license',source:notice.url,release:{id:e36CompactId}};
  expect(()=>validateCompactPublication(receipt)).not.toThrow();
  for(const altered of [{...receipt,publication:'site-authorized'},{...receipt,licenseBasis:'assumed-permission'},{...receipt,source:'https://example.invalid/model'}])
   expect(()=>validateCompactPublication(altered)).toThrow('publication receipt');
 });
});

describe('Compact repair and reference coverage',()=>{
 it('covers every current coupe repair topic with a Compact procedure',()=>{
  const compact=guidesForReference('e36',e36CompactId);
  const topics=new Set(compact.map(guide=>guide.slug.replace('e36-compact-','').replace(/^(?:left|right)-/,'').replace('front-arms','control-arm')));
  for(const guide of guidesForReference('e36','e36-325i-coupe-manual'))expect(topics.has(guide.slug.replace('e36-','')),guide.slug).toBe(true);
  expect(e36CompactMaintenanceGuides).toHaveLength(18);
  for(const guide of e36CompactMaintenanceGuides){
   expect(guide.engines).toEqual(['M42']);expect(guide.tools.length,guide.slug).toBeGreaterThan(0);
   expect(guide.jobSupport!.steps).toHaveLength(guide.steps.length);
   expect(guide.steps.every(step=>!!step.check),guide.slug).toBe(true);
   expect(guide.evidence?.every(link=>!/(?:325is|325i_m50|M50%20)/.test(link.href)),guide.slug).toBe(true);
  }
 });
 it('uses the Compact manual edition except for the identified shared Getrag procedure',()=>{
  for(const job of Object.values(e36CompactServices))for(const manual of [...job.manuals,...job.steps.flatMap(step=>step.manual?[step.manual]:[])]){
   if(/325is|325i_m50|318i_m42_sal/.test(manual.href)){
    expect(manual.href).toContain('/S5D%20250G/');expect(manual.title).toContain('shared transmission procedure');
   }
  }
 });
 it('browses the selected E36 reference without mixing the two repair libraries',()=>{
  const compact=browseRepairTopics({series:'e36',referenceId:e36CompactId});
  expect(compact).toHaveLength(56);
  expect(compact.every(topic=>topic.id.startsWith('e36-compact-')&&topic.engines.includes('M42'))).toBe(true);
  expect(compact.find(topic=>topic.id==='e36-compact-left-front-brakes')?.systems).toEqual(['brakes']);
  expect(compact.find(topic=>topic.id==='e36-compact-air-filter')?.systems).toEqual(['engine']);
  expect(browseRepairTopics({series:'e36',referenceId:'e36-325i-coupe-manual'}).some(topic=>topic.id.startsWith('e36-compact-'))).toBe(false);
 });
 it('preserves shared catalog identities in model generation and guide links',()=>{
  const identity=catalogPartIdentity([{id:'guide-bolt',number:'34 11 1 157 041'},{id:'duplicate',number:'34111157041'}]);
  expect(identity('34111157041')).toBe('guide-bolt');expect(identity('11121721876')).toBe('bmw-11121721876');
  const job=e36CompactMaintenanceSpecs.find(s=>s.guide==='e36-compact-front-stabilizer')!;
  expect(repairPartContext(job,'34111157041',{referenceId:e36CompactId}).partId).toBe('caliper-guide-bolt');
 });
 it('keeps shared-node specifications in the selected model',()=>{
  const node='e36compacthvac:blower-resistor';
  expect(specsForNode('e36',node,e36CompactId).map(s=>s.guide)).toEqual(['e36-compact-blower-resistor']);
  expect(specsForNode('e36',node,'e36-325i-coupe-manual')).toEqual([]);
  const guide=e36CompactMaintenanceSpecs.find(s=>s.id==='e36-compact-spark-plugs')!;
  expect(guide.specs?.[0].value).toBe('31 ± 2 N·m');
  expect(workshopPartService('e36',{id:'m42:spark-plug-1',systemIds:['system:engine']},e36CompactId)?.jobs.some(j=>j.guide===guide.guide)).toBe(true);
 });
 it('keeps shared BMW numbers on the inspected model without overriding chosen source positions',()=>{
  const all=specsForPart('e36','12129064619');
  const compact=specsForPart('e36','12129064619',e36CompactId);
  expect(all.length).toBeGreaterThan(compact.length);
  expect(compact.map(job=>job.guide)).toEqual(['e36-compact-spark-plugs']);
  expect(specsForSelection(all,'e36',{partId:'bmw-12129064619',referenceId:e36CompactId})).toEqual(compact);
  expect(specsForSelection(all.filter(job=>job.modelReferenceId!==e36CompactId),'e36',{referenceId:e36CompactId})).toEqual([]);
  expect(specsForPart('e36','12129064619','e36-325i-coupe-manual').some(job=>job.guide==='e36-compact-spark-plugs')).toBe(false);
  const positions=[{id:'coupe',context_id:'coupe-context',quantity:6},{id:'compact',context_id:'compact-context',quantity:4}];
  const selection={referenceContextId:'compact-context',vehicleContextId:'coupe-context'};
  expect(preferredCatalogPosition(positions,selection)?.quantity).toBe(4);
  expect(preferredCatalogPosition(positions,{...selection,positionId:'coupe'})?.quantity).toBe(6);
  expect(preferredCatalogPosition(positions,{...selection,contextId:'coupe-context'})?.quantity).toBe(6);
 });
 it('keeps Compact capacities and the engine-bay battery in Quick Reference',()=>{
  expect(compactFluids.find(f=>f.id==='engine-oil')?.quantity).toBe('5.0 litres with filter');
  expect(compactFluids.find(f=>f.id==='cooling-system')?.quantity).toBe('6.5 litres total');
  expect(compactFluids.every(f=>!f.guide||f.guide.startsWith('e36-compact-'))).toBe(true);
  expect(compactServiceLocations.find(p=>p.id==='battery-rear')?.group).toBe('Engine bay');
  expect(quickReferenceModelHref('oil-change',e36CompactId)).toContain('reference='+e36CompactId);
  const node=(id:string)=>({id,assetId:'engine',matrix:new Matrix4().toArray()});
  const model={id:e36CompactId,nodes:[node('m42:oil-filter-cap'),node('m42:drain-plug'),node('m50:oil-filler-cap'),node('e36bay:battery')]};
  expect(quickReferenceHighlights(model as never,'oil-change')?.parts.map(p=>p.id)).toEqual(['m42:oil-filter-cap','m42:drain-plug']);
  expect(quickReferenceHighlights(model as never,'battery-rear')?.parts.map(p=>p.id)).toEqual(['e36bay:battery']);
 });
 it('uses the M42 fuse chart and its separate F47 alarm supply',()=>{
  expect(compactFusePositions).toHaveLength(47);expect(filterCompactFuses('F48')).toEqual([]);
  expect(compactFuseCircuits.find(c=>c.title==='M42 DME M1.7')?.fuses).toEqual([16,18,28]);
  expect(compactFuseCircuits.find(c=>c.title==='Starting')?.fuses).toEqual([26,28]);
  expect(filterCompactFuses('sunroof').map(f=>f.number)).toEqual([1]);
  expect(filterCompactFuses('F47')[0]).toMatchObject({amps:15,panel:'dash',circuits:'Alarm'});
  expect(compactFuseCircuitHref('Alarm')).toContain('Anti-Theft%20System');
  expect(compactFuseCircuitHref('Power mirrors')).toContain('manuals.plus');
 });
 it('keeps Compact circuit and harness links on the M42 reference after guide metadata updates',()=>{
  const circuits=wiringCircuitsFor('e36',e36CompactId);
  expect(circuits.length).toBeGreaterThanOrEqual(40);
  expect(circuits.every(c=>c.href.includes('/318ti%20')&&!c.title.includes('M50'))).toBe(true);
  expect(circuits.some(c=>c.title==='M42 injector circuits')).toBe(true);
  for(const title of ['Instrument-cluster pin assignments','Windshield wiper and washer module · US','EWS II drive-away protection','ZKE IV connector pin assignments'])expect(circuits.some(c=>c.title===title),title).toBe(true);
  expect(wiringCircuitsFor('e36','e36-325i-coupe-manual').some(c=>c.title==='M50 injector valves')).toBe(true);
  const model={id:e36CompactId,revision:4},wiring=wiringFor(model)!;
  expect(wiring.name).toBe('1995 318ti Compact · M42');
  expect(wiring.routes.every(route=>route.sources.every(source=>source.href.includes('/318ti%20')))).toBe(true);
  expect(wiringWorkshopHref('e36',e36CompactId)).toContain('reference='+e36CompactId);
 });
 it('keeps all four diagnostic paths on Compact sources and repair targets',()=>{
  const flows=diagnosticFlowsFor('e36',e36CompactId);
  expect(Object.keys(flows)).toHaveLength(4);
  for(const flow of Object.values(flows)){
   const ids=new Set(flow.map(node=>node.id));
   for(const node of flow){
    expect(node.sourceHref).toMatch(/318ti(?:%20|_m42_comp)/);
    expect(JSON.stringify(node)).not.toMatch(/M50|325is|325i_m50/);
    for(const choice of node.choices)expect(ids.has(choice.next)).toBe(true);
    for(const link of node.links??[])expect(link.href).toContain('reference='+e36CompactId);
   }
  }
 });
});

describe('complete component explosion',()=>{
 const part=(id:string,parentId:string|null,min:number[],max:number[],direction:number[],options:Partial<ReferenceNode>={}):ReferenceNode=>({id,parentId,name:id,kind:'part',assetId:'body',systemIds:['system:body'],meshNames:[id],matrix:new Matrix4().toArray(),bounds:{min:min as [number,number,number],max:max as [number,number,number]},internal:false,exterior:true,paintSurface:false,canonicalId:null,oem:null,guideIds:[],thumbnail:null,displayDirection:direction as [number,number,number],...options});
 const fixture=()=>parseReference({schemaVersion:2,units:'m',id:e36CompactId,revision:1,reference:'318ti',mechanicalExplosion:true,explosionLayout:'components',assets:[{id:'body',url:'/models/e36-lore/r1/'+'0'.repeat(64)+'.glb',sha256:'0'.repeat(64),bytes:1}],nodes:[
  part('vehicle',null,[0,0,0],[0,0,0],[0,0,0],{assetId:null,meshNames:[],bounds:null,kind:'assembly',systemIds:[]}),
  part('system:body','vehicle',[0,0,0],[0,0,0],[0,0,0],{assetId:null,meshNames:[],bounds:null,kind:'system',systemIds:[]}),
  part('e36body:door-left','vehicle',[-.6,.28,-.88],[.83,1.35,-.53],[0,.1,-1.15]),
  part('e36body:door-right','vehicle',[-.6,.28,.53],[.83,1.35,.88],[0,.1,1.15]),
  part('e36body:door-left:window','e36body:door-left',[-.56,.83,-.74],[.45,1.30,-.56],[0,.65,-.08]),
  part('e36body:door-left:door-card','e36body:door-left',[-.59,.28,-.74],[.65,.84,-.60],[0,0,.55],{exterior:false,trimCover:true}),
  part('e36body:roof','vehicle',[-1.2,1.30,-.6],[.4,1.39,.6],[0,1.4,0]),
  part('e36body:hood','vehicle',[.77,.62,-.69],[2.02,.93,.69],[.15,1.25,0]),
 ],credit:{author:'E34 Lore',url:'https://e34lore.com',license:'Apache-2.0',licenseUrl:'https://www.apache.org/licenses/LICENSE-2.0'},limits:'Test geometry'});
 const installed=(node:ReferenceNode)=>new Box3(new Vector3(...node.bounds!.min),new Vector3(...node.bounds!.max)).applyMatrix4(new Matrix4().fromArray(node.matrix));
 it('moves both doors clear, carries their glass and separates the removable trim',()=>{
  const model=fixture(),before=JSON.stringify(model),plan=referenceVariantOffsets(model,'vehicle');
  expect(plan.get('e36body:door-left')![2]).toBeLessThan(-1);
  expect(plan.get('e36body:door-right')![2]).toBeGreaterThan(1);
  expect(plan.get('e36body:door-left:window')).toEqual(plan.get('e36body:door-left'));
  expect(plan.get('e36body:door-left:door-card')).not.toEqual(plan.get('e36body:door-left'));
  const groups=new Map<string,Box3>();
  for(const node of model.nodes.filter(n=>n.assetId)){
   const delta=plan.get(node.id)!,moved=installed(node).translate(new Vector3(...delta)),key=delta.join(',');
   if(!groups.has(key))groups.set(key,new Box3());groups.get(key)!.union(moved);
   const motion=planFor(model,'vehicle',node);expect(separationOffset(motion,0)).toEqual([0,0,0]);expect(separationOffset(motion,2)).toEqual(delta.map(n=>n/2));expect(separationOffset(motion,4)).toEqual(delta);
  }
  const boxes=[...groups.values()];for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++)expect(boxes[i].intersectsBox(boxes[j])).toBe(false);
  expect(JSON.stringify(model)).toBe(before);
 });
 it('holds the isolated door while its glass and card separate from it',()=>{
  const model=fixture(),scope='e36body:door-left',plan=referenceVariantOffsets(model,scope),door=installed(model.nodes.find(n=>n.id===scope)!);
  expect(plan.get(scope)).toEqual([0,0,0]);
  for(const id of [scope+':window',scope+':door-card']){const node=model.nodes.find(n=>n.id===id)!;expect(door.intersectsBox(installed(node).translate(new Vector3(...plan.get(id)!)))).toBe(false);}
 });
 it('keeps hidden harness geometry out of the mechanical layout',()=>{
  const model=fixture(),expected=referenceVariantOffsets(model,'vehicle'),withHarness={...model,nodes:[...model.nodes,part('wiring:body','vehicle',[-10,-10,-10],[10,10,10],[0,1,0],{assetId:wiringAsset})]};
  expect(referenceVariantOffsets(withHarness,'vehicle')).toEqual(expected);
 });
 it('preserves the authored movement of models using the existing layout',()=>{
  const model=fixture();delete model.explosionLayout;const door=model.nodes.find(n=>n.id==='e36body:door-left')!;
  expect(separationOffset(planFor(model,'vehicle',door),4)).toEqual(door.displayDirection);
 });
});

describe('telescopic panel supports',()=>{
 const fixed:[number,number,number]=[-1.67,.90,-.57],moving:[number,number,number]=[-1.33,1.22,-.56];
 const closedAxis=new Vector3(...moving).sub(new Vector3(...fixed)).normalize();
 const panel={id:'hatch',label:'Hatch',pivot:[-1.25,1.33,0] as [number,number,number],axis:[0,0,1] as [number,number,number],angle:-75,slide:[0,0,0] as [number,number,number]};
 it.each([0,.1,.25,.5,.75,1])('keeps both anchors connected at opening fraction %s',progress=>{
  const pose=openingPose(panel,progress).transform,end=new Vector3(...moving).applyMatrix4(pose),axis=end.clone().sub(new Vector3(...fixed)).normalize();
  for(const kind of ['barrel','rod'] as const){
   const transform=linkageTransform({panelId:'hatch',fixed,moving,kind,barrelLength:.22,overlap:.02},pose);
   const start=kind==='barrel'?new Vector3(...fixed):new Vector3(...fixed).addScaledVector(closedAxis,.20);
   const stop=kind==='barrel'?new Vector3(...fixed).addScaledVector(closedAxis,.22):new Vector3(...moving);
   const wantedStart=kind==='barrel'?new Vector3(...fixed):new Vector3(...fixed).addScaledVector(axis,.20);
   const wantedStop=kind==='barrel'?new Vector3(...fixed).addScaledVector(axis,.22):end;
   expect(start.clone().applyMatrix4(transform).distanceTo(wantedStart)).toBeLessThan(1e-10);
   expect(stop.clone().applyMatrix4(transform).distanceTo(wantedStop)).toBeLessThan(1e-10);
   if(progress===0)expect(transform.elements.every((n,i)=>Math.abs(n-new Matrix4().elements[i])<1e-10)).toBe(true);
  }
 });
});

it('keeps account, garage, photo and write requests out of the local public-catalog adapter',async()=>{
 const fallback=vi.fn(async()=>new Response('private backend')),request=reviewCatalogFetch(fallback);
 for(const [path,method]of [['/auth/v1/token','POST'],['/rest/v1/garages','GET'],['/storage/v1/object/photos/car.jpg','GET'],['/rest/v1/parts','POST'],['/rest/v1/guide_progress','PATCH']] as const){
  expect(await(await request('http://127.0.0.1:5173/__build-review'+path,{method})).text()).toBe('private backend');
 }
 expect(fallback).toHaveBeenCalledTimes(5);
});

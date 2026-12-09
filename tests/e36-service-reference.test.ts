import {describe,it,expect,vi} from 'vitest';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {resolve} from 'node:path';
import {Box3,Matrix4,Raycaster,Vector3,DoubleSide,Group,Mesh,BoxGeometry,MeshStandardMaterial} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {compressGeometryGlb,repackGeometryGlb} from '../tools/geometry/compress-glb.mjs';
import {pruneModelGlb} from '../tools/geometry/prune-model-glb.mjs';
import {guidedRepairsForTopic} from '../src/digital-twin/public/assembly-links';
import {e36ReleasePlugin} from '../scripts/vite/e36-release-plugin.mjs';
vi.mock('../src/digital-twin/public/local-e36-reference',async()=>({default:(await import('../data/digital-twin/e36-reference.json')).default}));
import {e36Services} from '../src/digital-twin/public/e36-service';
import {assemblyScene,availableAssemblyServices} from '../src/digital-twin/public/assembly-service';
import {parseReference,defaultView,visibleNodes,toggleOpening,hasCabinOpening,openingIsActive} from '../src/digital-twin/public/model';
import {guidesForSeries,repairTopic} from '../src/repair/library';
import {serviceGuide} from '../src/servicing/service';
import {workshopPartService} from '../src/servicing/workshop-service';
import {componentCoverage} from '../src/servicing/component-coverage';
import {communityTagsForSeries} from '../src/community/content';
import {e36Guides} from '../src/series/e36-repairs';
import {wiringAsset,wiringScope,wiringReferences,wiringFor} from '../src/data/wiring-routes';
import {withWiring,wiringGeometry} from '../src/digital-twin/public/wiring-model';
import {offsets,installedBounds,openingPose} from '../src/digital-twin/public/layout';
import e36Release from '../data/digital-twin/e36-reference.json';
import {e36MaintenanceGuides} from '../src/series/e36-maintenance-guides';
import {e36MaintenanceSpecs} from '../src/servicing/e36-maintenance-specs';
import {e36RoutineGuides} from '../src/series/e36-routine-guides';
import {e36RoutineSpecs,e36RoutineSources} from '../src/servicing/e36-routine-specs';
import {specsForNode,repairModelNode,repairPartContext} from '../src/servicing/repair-specs';
import {referenceRelease} from '../src/digital-twin/public/load-reference';
import {componentFamilies,componentFamilySystem} from '../src/scanner/families';
import {scanReferenceFields,savedComponentContext} from '../src/scanner/saved-context';
import {componentHref} from '../src/servicing/context';
import {seriesHref} from '../src/series/registry';
import {e36ClimateGuides,e36ClimateSpecs} from '../src/series/e36-climate';
import climateRoof from '../data/digital-twin/e36-climate-roof.json';

it('removes obsolete geometry without changing retained vertices, normals or placement',async()=>{
 vi.stubGlobal('FileReader',class{
  result:unknown;onloadend?:()=>void;
  async readAsArrayBuffer(blob:Blob){this.result=await blob.arrayBuffer();this.onloadend?.();}
  async readAsDataURL(blob:Blob){this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onloadend?.();}
 });
 try{
  const root=new Group(),keep=new Group();keep.name='retained-part';keep.position.set(1,.3,-.4);keep.rotation.z=.2;
  const originalMesh=new Mesh(new BoxGeometry(.1,.2,.3).rotateX(.17).rotateZ(.23),new MeshStandardMaterial({color:0x627483,roughness:.35}));keep.add(originalMesh);root.add(keep);
  const obsolete=new Mesh(new BoxGeometry(.3,.4,.5),new MeshStandardMaterial());obsolete.name='obsolete-part';root.add(obsolete);
  const raw=Buffer.from(await new GLTFExporter().parseAsync(root,{binary:true}) as ArrayBuffer);
  const compressed=await compressGeometryGlb(raw),pruned=pruneModelGlb(compressed,new Set(['retained-part']));
  expect(pruned.length).toBeLessThan(compressed.length);
  const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
  const load=(bytes:Buffer)=>loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,'');
  const before=await load(compressed),after=await load(pruned);
  expect(after.scene.getObjectByName('obsolete-part')).toBeUndefined();
  const beforePart=before.scene.getObjectByName('retained-part')!,afterPart=after.scene.getObjectByName('retained-part')!;
  expect(afterPart.matrix.elements).toEqual(beforePart.matrix.elements);
  const a=beforePart.children[0] as Mesh,b=afterPart.children[0] as Mesh;
  for(const attribute of ['position','normal','uv'])expect(b.geometry.getAttribute(attribute).array).toEqual(a.geometry.getAttribute(attribute).array);
  expect(b.geometry.index?.array).toEqual(a.geometry.index?.array);
  expect((b.material as MeshStandardMaterial).color.getHex()).toBe((a.material as MeshStandardMaterial).color.getHex());
  const repacked=await repackGeometryGlb(pruned),compact=await load(repacked),compactPart=compact.scene.getObjectByName('retained-part')!,c=compactPart.children[0] as Mesh;
  expect(compactPart.matrix.elements).toEqual(afterPart.matrix.elements);
  for(const name of ['position','uv'])expect(c.geometry.getAttribute(name).array).toEqual(b.geometry.getAttribute(name).array);
  expect(c.geometry.index?.array).toEqual(b.geometry.index?.array);
  const oldNormal=b.geometry.getAttribute('normal'),newNormal=c.geometry.getAttribute('normal');
  for(let i=0;i<oldNormal.count;i++)expect(new Vector3().fromBufferAttribute(oldNormal,i).normalize().dot(new Vector3().fromBufferAttribute(newNormal,i).normalize())).toBeGreaterThan(.999999);
  expect((c.material as MeshStandardMaterial).roughness).toBe((b.material as MeshStandardMaterial).roughness);
  const document=JSON.parse(repacked.subarray(20,20+repacked.readUInt32LE(12)).toString());expect(document.extensionsRequired).toContain('KHR_mesh_quantization');
  expect(document.bufferViews.every((view:{byteOffset:number})=>view.byteOffset%4===0)).toBe(true);
  const repeated=await load(await repackGeometryGlb(repacked)),repeatedMesh=repeated.scene.getObjectByName('retained-part')!.children[0] as Mesh;
  expect(repeatedMesh.geometry.getAttribute('position').array).toEqual(c.geometry.getAttribute('position').array);
  expect(repeatedMesh.geometry.getAttribute('normal').array).toEqual(c.geometry.getAttribute('normal').array);
  for(const scene of [root,before.scene,after.scene,compact.scene,repeated.scene])scene.traverse(object=>{if(object instanceof Mesh){object.geometry.dispose();for(const material of Array.isArray(object.material)?object.material:[object.material])material.dispose();}});
 }finally{vi.unstubAllGlobals();}
});

describe('E36 service navigation and source separation',()=>{
 it('uses the source-guide sequence for roof and microfilter removal and returns every part to its installed pose',()=>{
  for(const id of ['e36-steel-sunroof','e36-cabin-microfilter'] as const){
   const job=e36Services[id],guide=[...e36ClimateGuides,...e36RoutineGuides].find(guide=>guide.slug===id)!;
   expect(job.steps.map(step=>[step.action,step.description,step.manual?.href])).toEqual(guide.steps.map((step,index)=>[step.title,step.body,guide.jobSupport!.steps[index].source.href]));
   expect(guidedRepairsForTopic(id,'e36').some(row=>row.job.id===id)).toBe(true);
   const finished=assemblyScene({id,completed:job.steps.length});
   expect([...finished.offsets.values()].every(offset=>offset.every(value=>value===0))).toBe(true);
   expect(finished.openPanels).toEqual([]);
  }
  const lidRemoved=assemblyScene({id:'e36-steel-sunroof',completed:3});
  expect(lidRemoved.offsets.get('e36roof:lid-seal')).toEqual(lidRemoved.offsets.get('e36body:sunroof'));
  expect(lidRemoved.offsets.get('e36roof:lid-nut-1')).not.toEqual(lidRemoved.offsets.get('e36body:sunroof'));
  expect(lidRemoved.offsets.get('e36body:sunroof:lining')).toEqual([-.505,0,0]);
  const filterRemoved=assemblyScene({id:'e36-cabin-microfilter',completed:4});
  for(const id of ['e36cabin:glovebox','e36cabin:undertray-right','e36climate:footwell-outlet-right','e36climate:filter-cover','e36climate:microfilter'])expect(filterRemoved.offsets.get(id)?.some(value=>value!==0)).toBe(true);
  expect(filterRemoved.offsets.get('e36cabin:glovebox:mount-1')).not.toEqual(filterRemoved.offsets.get('e36cabin:glovebox'));
 });
 it('links the HVAC and roof jobs to their own tools, fasteners and factory specifications',()=>{
  expect(e36ClimateGuides).toHaveLength(3);
  for(const guide of e36ClimateGuides){
   const spec=e36ClimateSpecs.find(spec=>spec.guide===guide.slug)!;
   expect(repairTopic(guide.slug,'e36')?.guide).toBe(guide.slug);
   expect(serviceGuide(guide.slug)?.revision).toMatch(/^[a-f0-9]{24}$/);
   expect(guide.jobSupport?.steps).toHaveLength(guide.steps.length);
   expect(specsForNode('e36',spec.modelNode!)).toContain(spec);
   expect(guide.steps.every(step=>step.check.length>20)).toBe(true);
   expect(spec.catalog?.href).toMatch(/\/(?:heater_and_air_conditioning|sliding_roof_folding_top)\//);
  }
  const roof=e36ClimateSpecs.find(spec=>spec.id==='e36-steel-sunroof')!;
  expect(roof.specs?.find(spec=>spec.item==='Motor drive to cassette')?.value).toBe('2.8 Nm');
  expect(roof.specs?.find(spec=>spec.item.startsWith('M5 cassette'))?.value).toBe('3.5 Nm');
  const matrix=e36ClimateSpecs.find(spec=>spec.id==='e36-heater-matrix')!;
  expect(matrix.specs?.map(spec=>spec.value)).toEqual(['3.5 Nm','2 Nm']);
  const blower=e36RoutineGuides.find(guide=>guide.slug==='e36-blower-motor')!;
  expect(blower.cautions.join(' ')).toContain('Do not cut a wheel you intend to reuse');
 });
 it('keeps the published E36 model available when a saved build requests its earlier revision',()=>{
  const earlier=referenceRelease(54,'e36-325i-coupe-manual');
  expect(earlier?.revision).toBe(54);
  expect(earlier?.sha256).not.toBe(e36Release.sha256);
  expect(referenceRelease(e36Release.revision,e36Release.id)?.sha256).toBe(e36Release.sha256);
 });
 it('connects maintenance guides, component specifications and individual step sources',()=>{
  expect(e36MaintenanceGuides.map(g=>g.slug)).toEqual(['e36-engine-oil','e36-coolant-service','e36-thermostat','e36-differential-oil']);
  for(const guide of e36MaintenanceGuides){
   const spec=e36MaintenanceSpecs.find(row=>row.guide===guide.slug)!;
   expect(repairTopic(guide.slug,'e36')?.guide).toBe(guide.slug);
   expect(guide.jobSupport?.sourceSha256).toMatch(/^[a-f0-9]{64}$/);
   expect(guide.jobSupport?.steps).toHaveLength(guide.steps.length);
   expect(guide.jobSupport?.steps.every(step=>step.source.href?.startsWith('https://'))).toBe(true);
   expect(specsForNode('e36',spec.modelNode!)).toContain(spec);
   expect(specsForNode('e30',spec.modelNode!)).not.toContain(spec);
   expect(specsForNode('e34',spec.modelNode!)).not.toContain(spec);
   expect(spec.specs?.every(value=>value.source?.href.startsWith('https://'))).toBe(true);
  }
 });
 it('separates socket sizes and seal-dependent torques',()=>{
  const oil=e36MaintenanceSpecs.find(row=>row.id==='e36-engine-oil')!;
  expect(oil.tools?.join(' ')).toContain('17 mm');expect(oil.tools?.join(' ')).toContain('13 mm');
  expect(oil.specs?.find(s=>s.item.includes('M12'))?.value).toBe('25 Nm');
  const coolant=e36MaintenanceSpecs.find(row=>row.id==='e36-coolant-service')!;
  expect(coolant.specs?.find(s=>s.item==='Radiator drain plug')?.value).toBe('2.5 Nm');
  expect(coolant.specs?.find(s=>s.item.includes('engine-block'))?.value).toBe('25 Nm');
  const diff=e36MaintenanceSpecs.find(row=>row.id==='e36-differential-oil')!;
  expect(diff.specs?.find(s=>s.item.includes('separate sealing ring'))?.value).toBe('65 Nm');
  expect(diff.specs?.find(s=>s.item.includes('O-ring'))?.value).toBe('60 Nm');
 });
 it('does not carry a housing selection into a different service part',()=>{
  const job=e36MaintenanceSpecs.find(row=>row.id==='e36-thermostat')!;
  const current={partId:'bmw-11531722531',nodeId:'m50:thermostat-housing',positionId:'housing-position',referenceId:'e36-325i-coupe-manual'};
  expect(repairPartContext(job,'11537511580',current)).toMatchObject({partId:'thermostat',nodeId:'m50:thermostat'});
  const seal=repairPartContext(job,'11531265084',current);
  expect(seal).toMatchObject({partId:'thermostat-seal',nodeId:'e36bay:thermostat-seal'});expect(seal.positionId).toBeUndefined();
  expect(repairModelNode(job,{...current,partId:'bmw-11531265084'})).toBe('e36bay:thermostat-seal');
  expect(repairModelNode(job,{...current,partId:'thermostat-seal'})).toBe('e36bay:thermostat-seal');
  expect(repairPartContext(job,'11531722531',current).positionId).toBe('housing-position');
 });
 it('pins the production model used by authenticated Build Studio saves',()=>{
  const sql=readdirSync('supabase/migrations').filter(name=>name.endsWith('.sql')).map(name=>readFileSync(join('supabase/migrations',name),'utf8')).join('\n');
  expect(sql).toContain("('"+e36Release.id+"',"+e36Release.revision+",'"+e36Release.sha256+"')");
  expect(sql).toContain("and revision="+e36Release.revision+" and sha256='"+e36Release.sha256+"'");
  expect(sql).toContain('on conflict(id,revision) do nothing');
  expect(sql).toContain('E36 reference pin differs from the release manifest');
 });
 it('offers E36 model and engine tags without E34-only choices',()=>{
  const tags=communityTagsForSeries('e36');
  expect(tags.filter(tag=>tag.family==='Model').map(tag=>tag.id)).toEqual(['model:e36-318ti','model:e36-325i']);
  expect(tags.filter(tag=>tag.family==='Engine').map(tag=>tag.label).sort()).toEqual(['M42','M44','M50TU']);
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
   expect(guidedRepairsForTopic(job.topic,'e36').map(row=>row.job.topic)).toContain(job.topic);
   expect(guidedRepairsForTopic(job.topic,'e30')).toEqual([]);
   expect(guide?.guide.evidence?.every(link=>/^https:\/\/(?:charm\.li\/BMW\/1995\/325is|workshop-manuals\.com\/bmw\/3_series_e36\/325i|www\.e34chassis\.com\/.*Bentley|www\.bmwpartsdeal\.com\/parts-list\/1995-bmw-325is)/.test(link.href))).toBe(true);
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
   expect([...final.offsets].filter(([,offset])=>offset.some(value=>value!==0)),job.id).toEqual([]);
   expect(final.openPanels).toHaveLength(0);
   expect([...final.scaleY.values()].every(scale=>scale===1)).toBe(true);
  }
 });
 it('uses one guide for each repair and keeps independent side selections',()=>{
  const animatedTopics=new Set(Object.values(e36Services).map(job=>job.topic));
  for(const topic of animatedTopics)expect(e36Guides.some(guide=>guide.slug===topic)).toBe(true);
  expect(e36Guides.filter(guide=>!animatedTopics.has(guide.slug)).map(guide=>guide.slug)).toEqual([...e36RoutineGuides,...e36ClimateGuides].filter(guide=>!animatedTopics.has(guide.slug)).map(guide=>guide.slug));
  expect(new Set(e36Guides.map(guide=>guide.slug)).size).toBe(e36Guides.length);
  for(const kind of ['front-brakes','rear-brakes','front-strut','rear-shock','front-arms','front-hub','rear-bearing','halfshaft','rear-spring','rear-arm','tie-rods','parking-brake']){
   const left=e36Services[`e36-left-${kind}` as keyof typeof e36Services];
   const right=e36Services[`e36-right-${kind}` as keyof typeof e36Services];
   expect(left.title).toBe(right.title);
   expect(left.topic).toBe(right.topic);
   expect(left.steps.map(step=>step.action)).toEqual(right.steps.map(step=>step.action));
  }
 });
 it('connects written routine jobs to sources, specs and saved guide revisions',()=>{
  for(const guide of e36RoutineGuides){
   const spec=e36RoutineSpecs.find(row=>row.guide===guide.slug)!;
   expect(spec).toBeDefined();
   expect(repairTopic(guide.slug,'e36')?.guide).toBe(guide.slug);
   expect(serviceGuide(guide.slug)?.revision).toMatch(/^[a-f0-9]{24}$/);
   expect(guide.steps.length).toBeGreaterThanOrEqual(4);
   expect(guide.jobSupport?.steps).toHaveLength(guide.steps.length);
   expect(guide.jobSupport?.sourceSha256).toMatch(/^[a-f0-9]{64}$/);
   expect(guide.jobSupport?.steps.every(step=>step.source.href?.startsWith('https://'))).toBe(true);
   expect(spec.specs?.every(value=>value.source?.href.startsWith('https://'))??true).toBe(true);
   expect(guide.steps.every(step=>step.check.length>20)).toBe(true);
  }
 });
 it('separates pressure, bleed-screw and dry-plug specifications',()=>{
  const brake=e36RoutineSpecs.find(spec=>spec.id==='e36-brake-fluid')!;
  expect(brake.specs?.find(spec=>spec.item.startsWith('7 mm'))?.value).toBe('3.5–5 Nm');
  expect(brake.specs?.find(spec=>spec.item.startsWith('11 mm'))?.value).toBe('12–16 Nm');
  expect(brake.compare?.some(source=>source.href.includes('ABS%2FASC'))).toBe(true);
  const plugs=e36RoutineSpecs.find(spec=>spec.id==='e36-spark-plugs')!;
  expect(plugs.specs?.[0]).toMatchObject({value:'31 ± 2 Nm',condition:expect.stringContaining('No added oil')});
  expect(plugs.specs?.[0].source?.href).toContain('bmwtechinfo.bmwgroup.com');
 });
});

const modelRoot=process.env.E34_ASSET_PACK?join(process.env.E34_ASSET_PACK,'public'):'private/site-content/public';
const pinnedModel=modelRoot+e36Release.manifestUrl;
const receipt=existsSync(pinnedModel)?{release:e36Release}:null;
describe.skipIf(!receipt||receipt.release.revision<43)('E36 generated model integration',()=>{
 const model=receipt?parseReference(JSON.parse(readFileSync(pinnedModel,'utf8'))):null!;
 it.skipIf(model?.revision<65)('keeps the heater under its trim and binds cabin ducts to HVAC rather than cooling-air guides',()=>{
  expect(model.assets.reduce((total,asset)=>total+asset.bytes,0)).toBeLessThan(21*1024*1024);
  expect(readFileSync(pinnedModel).length).toBeLessThan(4*1024*1024);
  expect(model.nodes.some(node=>node.id.startsWith('e36cabin:rear-footwell-duct-'))).toBe(false);
  for(const id of ['e36cabin:duct-left','e36cabin:duct-right','e36cabin:duct-centre']){
   const binding=model.catalog!.bindings[id];expect(model.catalog!.assemblies[binding.assemblyIds[0]].key).toBe('air_channel');
  }
  const assembled=visibleNodes(model,defaultView());expect(assembled.some(node=>node.id.startsWith('e36climate:'))).toBe(false);
  const housed=visibleNodes(model,{...defaultView(),scope:'system:hvac'});
  expect(housed.some(node=>node.id==='e36climate:case-upper')).toBe(true);
  expect(housed.some(node=>node.id==='e36climate:heater-core')).toBe(false);
  const exposed=visibleNodes(model,{...defaultView(),scope:'system:hvac',internals:true});
  expect(exposed.some(node=>node.id==='e36climate:heater-core')).toBe(true);
  expect(exposed.some(node=>node.id==='e36climate:case-upper')).toBe(false);
  const spread=offsets(model,{...defaultView(),scope:'system:hvac',explosion:4});
  const distance=(a:string,b:string)=>new Vector3(...spread.get(a)!).distanceTo(new Vector3(...spread.get(b)!));
  expect(distance('e36climate:case-lower','e36climate:case-upper')).toBeGreaterThan(.30);
  expect(distance('e36climate:case-lower','e36climate:heater-core')).toBeGreaterThan(.30);
  expect(distance('e36climate:microfilter','e36climate:filter-cover')).toBeGreaterThan(.15);
  const roofSpread=offsets(model,{...defaultView(),scope:'system:sunroof-trim',explosion:4});
  expect(new Vector3(...roofSpread.get('e36roof:storage-pan')!).distanceTo(new Vector3(...roofSpread.get('e36roof:frame-gasket')!))).toBeGreaterThan(.35);
  expect(visibleNodes(model,defaultView()).some(node=>node.id==='e36roof:deflector')).toBe(false);
  const roofOpen={...defaultView(),openPanels:['e36body:sunroof']};
  expect(visibleNodes(model,roofOpen).some(node=>node.id==='e36roof:deflector')).toBe(true);
  expect(visibleNodes(model,{...roofOpen,shell:'hidden'}).some(node=>node.id==='e36roof:deflector')).toBe(false);
  expect(visibleNodes(model,{...roofOpen,cabin:'driver'}).some(node=>node.id==='e36roof:deflector')).toBe(true);
  for(const side of ['left','right'])expect(model.nodes.find(node=>node.id==='e36climate:blower-wheel-'+side)?.parentId).toBe('e36climate:blower');
  expect(model.nodes.filter(node=>/^e36climate:demister-duct-/.test(node.id))).toHaveLength(2);
 });
 it.skipIf(model?.revision<65)('retracts the blind without dropping it into the cabin and raises the deflector with the roof',()=>{
  const lid=model.openingPanels!.find(panel=>panel.id==='e36body:sunroof')!,blind=model.openingPanels!.find(panel=>panel.id==='e36body:sunroof:lining')!,deflector=model.openingPanels!.find(panel=>panel.id==='e36roof:deflector')!;
  const open=toggleOpening(model,defaultView(),lid.id);
  expect(openingIsActive(model,blind,open.openPanels!)).toBe(true);expect(openingIsActive(model,deflector,open.openPanels!)).toBe(true);
  expect(toggleOpening(model,defaultView(),blind.id).openPanels).toEqual([lid.id]);
  expect(blind.slide[1]).toBe(0);expect(lid.slide[1]).toBe(-.025);
  expect(model.nodes.find(node=>node.id===blind.id)?.parentId).toBe('e36assembly:body');
  const start=installedBounds(model.nodes.find(node=>node.id===blind.id)!),end=start.clone().applyMatrix4(openingPose(blind,1).transform);
  expect(end.min.y).toBeCloseTo(start.min.y,8);expect(end.max.x).toBeLessThan(-.72);
  const frontPoint=new Vector3(-.203,1.340,0).applyMatrix4(openingPose(deflector,1).transform);expect(frontPoint.y).toBeGreaterThan(1.37);
  for(const id of ['e36roof:storage-pan','e36roof:drive','e36roof:drain-front-left','e36roof:drain-rear-right'])expect(model.nodes.find(node=>node.id===id)?.parentId).toBe('e36assembly:body');
  const sliders=model.openingPanels!.find(panel=>panel.id==='e36roof:sliders')!;
  for(const side of ['left','right'])for(const end of ['front','rear']){
   const carriage=model.nodes.find(node=>node.id===`e36roof:carriage-${side}-${end}`)!;
   expect(carriage.parentId).toBe(sliders.id);
   const fitted=installedBounds(carriage);
   for(const progress of [0,.25,.5,.75,1])expect(fitted.clone().applyMatrix4(openingPose(sliders,progress).transform).min.y).toBeCloseTo(fitted.min.y,8);
  }
  const invalid=structuredClone(model);invalid.openingPanels!.find(panel=>panel.id===lid.id)!.follows=blind.id;expect(()=>parseReference(invalid)).toThrow('Invalid opening driver');
 });
 it.skipIf(model?.revision<65)('clears the tunnel and keeps the stowed liner below the cassette pan',async()=>{
  const asset=model.assets.find(asset=>asset.id==='e36:service-parts')!,bytes=readFileSync(modelRoot+asset.url),loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const installed=(id:string)=>{const node=model.nodes.find(node=>node.id===id)!,group=gltf.scene.getObjectByName(node.meshNames[0])!.clone(true);group.applyMatrix4(new Matrix4().fromArray(node.matrix));group.updateMatrixWorld(true);group.traverse(child=>{if(child instanceof Mesh){child.material=new MeshStandardMaterial({side:DoubleSide});}});return group;};
  const clearance=(x:number)=>{const p=climateRoof.hvac.tunnelClearance;const i=p.findIndex(point=>point[0]>=x*1000);if(i<=0)return p[0][1]*.001;const a=p[i-1],b=p[i],t=(x*1000-a[0])/(b[0]-a[0]);return(a[1]+t*(b[1]-a[1]))*.001;};
  for(const id of ['e36climate:case-lower','e36climate:case-upper'])installed(id).traverse(child=>{if(child instanceof Mesh){const p=child.geometry.getAttribute('position');for(let i=0;i<p.count;i++){const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(child.matrixWorld);if(Math.abs(v.z)<.167&&v.x>=.32&&v.x<=.68)expect(v.y,id).toBeGreaterThanOrEqual(clearance(v.x)-.0008);}}});
  const pan=installed('e36roof:storage-pan'),blind=model.nodes.find(node=>node.id==='e36body:sunroof:lining')!,stowed=installedBounds(blind).applyMatrix4(openingPose(model.openingPanels!.find(panel=>panel.id===blind.id)!,1).transform);
  const liningAsset=model.assets.find(asset=>asset.id===blind.assetId)!,liningBytes=readFileSync(modelRoot+liningAsset.url);
  // This clearance probe needs the donor mesh, without decoding its embedded photographs in Node.
  const jsonSize=liningBytes.readUInt32LE(12),document=JSON.parse(liningBytes.subarray(20,20+jsonSize).toString());
  document.materials=(document.materials??[]).map(()=>({}));
  const json=Buffer.from(JSON.stringify(document)),padding=Buffer.alloc((4-json.length%4)%4,32),header=Buffer.from(liningBytes.subarray(0,20)),binary=liningBytes.subarray(20+jsonSize);
  header.writeUInt32LE(20+json.length+padding.length+binary.length,8);header.writeUInt32LE(json.length+padding.length,12);
  const geometryBytes=Buffer.concat([header,json,padding,binary]),liningGltf=await loader.parseAsync(geometryBytes.buffer.slice(geometryBytes.byteOffset,geometryBytes.byteOffset+geometryBytes.byteLength),'');
  liningGltf.scene.updateMatrixWorld(true);
  const donorPart=(node:typeof blind,progress=1)=>{
   const root=new Group();root.applyMatrix4(new Matrix4().fromArray(node.matrix));
   liningGltf.scene.traverse(child=>{
    if(!(child instanceof Mesh))return;
    let parent:import('three').Object3D|null=child,matched=false;
    while(parent){if(node.meshNames.includes(parent.name)){matched=true;break;}parent=parent.parent;}
    if(matched){const copy=new Mesh(child.geometry,new MeshStandardMaterial({side:DoubleSide}));copy.matrixAutoUpdate=false;copy.matrix.copy(child.matrixWorld);root.add(copy);}
   });
   root.applyMatrix4(openingPose(model.openingPanels!.find(panel=>panel.id===node.id)!,progress).transform);root.updateMatrixWorld(true);return root;
  };
  const lining=donorPart(blind),lidNode=model.nodes.find(node=>node.id==='e36body:sunroof')!;
  for(const x of [-1.19,-1.05,-.90,-.74])for(const z of [-.36,0,.36]){
   const ray=new Raycaster(new Vector3(x,1.40,z),new Vector3(0,-1,0)),hits=ray.intersectObject(pan,true),liner=ray.intersectObject(lining,true);expect(hits.length).toBeGreaterThan(0);expect(liner.length).toBeGreaterThan(0);
   expect(hits.at(-1)!.point.y-liner[0].point.y,`pan/liner clearance at ${x}, ${z}`).toBeGreaterThan(.002);
   // The centre's highest lining point is conservative for all cross-car samples.
   if(z===0)expect(hits.at(-1)!.point.y-stowed.max.y).toBeGreaterThan(.004);
  }
  for(const progress of [.5,.75,1]){
   const lid=donorPart(lidNode,progress);
   for(const x of [-1.19,-1.05,-.90,-.74])for(const z of [-.36,0,.36]){
    const ray=new Raycaster(new Vector3(x,1.42,z),new Vector3(0,-1,0)),top=ray.intersectObject(lid,true),panTop=ray.intersectObject(pan,true);
    if(top.length&&panTop.length)expect(top.at(-1)!.point.y-panTop[0].point.y,`lid/pan clearance at ${progress}, ${x}, ${z}`).toBeGreaterThan(.002);
   }
  }
  const shield=installed('e36driveshaft:heat-shield'),shaft=installed('e36driveshaft:shaft'),under=new Raycaster(new Vector3(-.4,0,0),new Vector3(0,1,0));
  const sheet=under.intersectObject(shield,true),tube=under.intersectObject(shaft,true);
  expect(sheet.length).toBeGreaterThan(0);expect(tube.length).toBeGreaterThan(0);
  expect(tube[0].point.y-sheet.at(-1)!.point.y).toBeGreaterThan(.015);
  expect(new Box3().setFromObject(shield,true).max.y).toBeLessThan(.26);
  liningGltf.scene.traverse(object=>{if(object instanceof Mesh){object.geometry.dispose();for(const material of Array.isArray(object.material)?object.material:[object.material])material.dispose();}});
  gltf.scene.traverse(object=>{if(object instanceof Mesh){object.geometry.dispose();for(const material of Array.isArray(object.material)?object.material:[object.material])material.dispose();}});
 });
 it('keeps scanner family locations and a saved exact catalog occurrence on the E36 model',()=>{
  for(const family of componentFamilies.filter(item=>!item.negative))expect(model.nodes.some(node=>node.id==='system:'+componentFamilySystem(family.id)),family.id).toBe(true);
  const position=model.catalog!.bindings['m50:spark-plug:1'].positions.find(row=>row.number==='12129063428')!;
  const stored=scanReferenceFields(position.id,model.id,model.revision);
  expect(stored.model_manifest_sha256).toBe(e36Release.sha256);
  const href=seriesHref(componentHref(savedComponentContext(position.partId,stored)),'e36');
  const url=new URL(href,'https://example.invalid');
  expect(url.pathname).toBe('/e36/parts/catalog');expect(url.searchParams.get('position')).toBe(position.id);
  expect(url.searchParams.get('reference')).toBe(model.id);expect(url.searchParams.get('model_revision')).toBe(String(model.revision));
  expect(scanReferenceFields(undefined,model.id,54).model_manifest_sha256).toBe(referenceRelease(54,model.id)?.sha256);
 });
 it('links routine specifications only to components present in the pinned car',()=>{
  const ids=new Set(model.nodes.map(node=>node.id));
  for(const spec of e36RoutineSpecs){
   if(spec.modelNode)expect(ids.has(spec.modelNode),spec.id+' / '+spec.modelNode).toBe(true);
   if(spec.nodes)expect(model.nodes.some(node=>spec.nodes!.test(node.id)),spec.id).toBe(true);
  }
 });
 it('uses the checked-in reference in preview and production',()=>{
  vi.stubEnv('E34_E36_BUILD','1');vi.stubEnv('E34_E36_PREVIEW_ROOT','');
  try{
   for(const command of ['serve','build']){
    const plugin=e36ReleasePlugin(command,{publicDir:resolve(modelRoot),release:true})!;
    const referenceModule=plugin.resolveId('./local-e36-reference','src/digital-twin/public/load-reference.ts');
    expect(JSON.parse(plugin.load(referenceModule)!.replace(/^export default /,'').replace(/;$/,''))).toEqual(e36Release);
   }
  }finally{vi.unstubAllEnvs();}
 });
 it.skipIf(model?.revision<56)('keeps exported service parts at their installed coordinates and fits the bearing journal',async()=>{
  const asset=model.assets.find(a=>a.id==='e36:service-parts')!,bytes=readFileSync(modelRoot+asset.url),loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const objects=new Map<string,import('three').Object3D>();
  for(const node of model.nodes.filter(n=>n.assetId===asset.id)){
   const group=gltf.scene.getObjectByName(node.meshNames[0])!;expect(group,node.id).toBeTruthy();
   const actual=new Box3().setFromObject(group,true);
   for(let axis=0;axis<3;axis++){
    expect(Math.abs(actual.min.getComponent(axis)-node.bounds!.min[axis]),node.id).toBeLessThan(.000002);
    expect(Math.abs(actual.max.getComponent(axis)-node.bounds!.max[axis]),node.id).toBeLessThan(.000002);
   }
   const installed=group.clone(true);installed.applyMatrix4(new Matrix4().fromArray(node.matrix));installed.updateMatrixWorld(true);
   installed.traverse(object=>{if('isMesh' in object&&(object as import('three').Mesh).isMesh){const mesh=object as import('three').Mesh;const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];for(const material of materials)material.side=DoubleSide;}});
   objects.set(node.id,installed);
  }
  const ray=new Raycaster(new Vector3(-.548,.303,0),new Vector3(0,1,0));
  const bore=ray.intersectObject(objects.get('e36driveshaft:center-bearing-inner')!,true)[0].distance;
  const journal=ray.intersectObject(objects.get('e36driveshaft:shaft')!,true)[0].distance;
  expect(Math.abs(bore-.015)).toBeLessThan(.0003);expect(Math.abs(journal-.015)).toBeLessThan(.000003);
  const cap=installedBounds(model.nodes.find(n=>n.id==='e36axle:front-left:hub-cap')!),nut=installedBounds(model.nodes.find(n=>n.id==='e36axle:front-left:hub-nut')!);
  expect(cap.min.x).toBeLessThan(nut.min.x);expect(cap.max.x).toBeGreaterThan(nut.max.x);
  const bearing=installedBounds(model.nodes.find(n=>n.id==='e36axle:rear-left:bearing')!);
  expect(bearing.getSize(new Vector3()).toArray()).toEqual(expect.arrayContaining([expect.closeTo(.075,5),expect.closeTo(.037,5)]));
  if(model.revision>=60){
   const housing=objects.get('e36gearbox:case')!;
   for(let index=1;index<=3;index++){
    const spring=new Box3().setFromObject(objects.get('e36gearbox:detent-spring-'+index)!,true),center=spring.getCenter(new Vector3());
    for(const direction of [new Vector3(0,1,0),new Vector3(0,-1,0)]){
     const hits=new Raycaster(center,direction).intersectObject(housing,true);
     expect(hits.length,'Selector spring '+index+' must be enclosed by its casting').toBeGreaterThan(0);
     expect(hits[0].distance).toBeLessThan(.065);
    }
   }
   const boss=new Raycaster(new Vector3(.091,.450,-.027),new Vector3(0,-1,0)).intersectObject(housing,true);
   expect(boss[0].point.y).toBeCloseTo(.426,4);
   const rails=['first-second','third-fourth','fifth-reverse'].map(pair=>new Box3().setFromObject(objects.get('e36gearbox:selector-rail-'+pair)!,true));
   expect(rails[0].min.x).toBeGreaterThan(.075);
   expect(rails[1].getCenter(new Vector3()).y-rails[0].getCenter(new Vector3()).y).toBeCloseTo(.017,4);
   expect(rails[2].getCenter(new Vector3()).y-rails[1].getCenter(new Vector3()).y).toBeCloseTo(.017,4);
   const shim=new Box3().setFromObject(objects.get('e36gearbox:input-shim')!,true).getCenter(new Vector3());
   expect(shim.y-(.303+(shim.x+.042)*.026/.780)).toBeCloseTo(0,5);
  }
 });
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
  expect(model.catalog?.bindings['e36cabin:glovebox'].manual[0].href).toBe(e36RoutineSources.glovebox.href);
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

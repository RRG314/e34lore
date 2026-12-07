import {wheelFrames,wheelOriginOffset,isRoadWheel} from '../src/build-studio/wheel-transform';
import type {ReferenceModel,ReferenceNode} from '../src/digital-twin/public/model';
import { releasePublic, hasReleasePack } from './release-content';
import{describe,it,expect,vi}from'vitest';import{buildId}from'../src/build-studio/id';
import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import*as T from'three';import{z}from'zod';import{newBuild,newTask,newComponent,buildStateKey,buildStateSchema,buildTotals,defaultAppearance}from'../src/build-studio/schema';import{duplicateState}from'../src/build-studio/service';import{publicProjection,publicTextContainsVin}from'../src/build-studio/public';import{buildCompatibility}from'../src/build-studio/compatibility';import{dependencyTasks,canVerifyTask}from'../src/build-studio/dependencies';import{appearanceRole,applyBuildMaterial}from'../src/build-studio/appearance';import contract from'../data/build-studio/state-contract.json';import targets from'../data/build-studio/appearance-targets.json';import packages from'../data/build-studio/wheel-packages.json';import{validEvent}from'../supabase/functions/_shared/analytics-contract.mjs';
// Browser service import uses the configured SDK but performs no requests in these domain tests.
describe('Build Studio state and privacy',()=>{
 it('starts at the retained 525i automatic without altering a factory baseline',()=>{const s=newBuild();expect(s.reference.id).toBe('e34-525i-sedan-automatic');expect(s.baseConfiguration.transmission).toBe('Automatic');const factory=structuredClone(s.baseConfiguration);s.targetConfiguration.engine='S52';s.appearance.paint.enabled=true;expect(s.baseConfiguration).toEqual(factory);});
 it('pins the same strict bounded JSON contract enforced by Postgres',()=>{expect(z.toJSONSchema(buildStateSchema)).toEqual(contract);const migration=readFileSync(new URL("../supabase/migrations/20261109212217_workshop_build_studio.sql",import.meta.url),"utf8");const embedded=migration.match(/insert into e34_private\.build_contract values\(1,'(.+?)'::jsonb\);/);expect(embedded).not.toBeNull();const original=JSON.parse(embedded![1].replaceAll("''","'"));
 for(const file of ['20261111013300_525i_workshop_reference_and_wheels.sql','20261112012400_e30_build_wheel_packages.sql']){
  const wheelMigration=readFileSync(new URL('../supabase/migrations/'+file,import.meta.url),'utf8');
  const additions=wheelMigration.match(/\|\|\s*'(\[.+?\])'::jsonb/);
  expect(additions).not.toBeNull();
  original.properties.appearance.properties.wheels.properties.packageId.enum.push(...JSON.parse(additions![1]));
 }
 expect(original).toEqual(contract);const s=newBuild();expect(buildStateSchema.safeParse({...s,secret:'unrecognized'}).success).toBe(false);s.appearance.wheels.packageId='remote' as never;expect(buildStateSchema.safeParse(s).success).toBe(false);});
 it('accepts identical database roundtrips without confusing object key order with a newer save',()=>{const s=newBuild(),c=newComponent();s.components=[c];s.tasks=dependencyTasks(c);const parsed=buildStateSchema.parse(s);expect(JSON.stringify(s)).not.toBe(JSON.stringify(parsed));expect(buildStateKey(s)).toBe(buildStateKey(parsed));const changed=structuredClone(s);changed.tasks.reverse();expect(buildStateKey(changed)).not.toBe(buildStateKey(s));changed.tasks=s.tasks;changed.components[0].actual=0;expect(buildStateKey(changed)).not.toBe(buildStateKey(s));});
 it('rejects dangling/cyclic dependencies and foreign component references',()=>{const s=newBuild(),a=newTask('First'),b=newTask('Second');s.tasks=[a,b];a.dependencies=[b.id];b.dependencies=[a.id];expect(buildStateSchema.safeParse(s).success).toBe(false);b.dependencies=[];expect(buildStateSchema.safeParse(s).success).toBe(true);b.componentId='foreign';expect(buildStateSchema.safeParse(s).success).toBe(false);});
 it('keeps unknown expenses distinct from recorded zero and respects quantities',()=>{const s=newBuild(),c=newComponent();c.estimate=0;c.quantity=2;s.components=[c,newComponent()];expect(buildTotals(s).estimate).toEqual({known:0,unknown:1});c.actual=1250;expect(buildTotals(s).actual).toEqual({known:2500,unknown:1});});
 it('creates a whitelisted public snapshot and freezes its nested appearance',()=>{const s=newBuild();s.privateNotes='DO_NOT_PUBLISH';s.description='PRIVATE_DESCRIPTION';s.photoIds=['e34a0000-0000-4000-8000-000000000001'];const c=newComponent();c.privateNotes='PRIVATE_PART';c.estimate=99900;c.publicNotes='Public part note';s.components=[c];const privateTask=newTask('Private task');privateTask.notes='PRIVATE_WORK';s.tasks=[privateTask];s.publicDescription='An owner build';const p=publicProjection(s);expect(JSON.stringify(p)).not.toMatch(/DO_NOT_PUBLISH|PRIVATE_|99900|photoIds|vehicle_id|user_id/);expect(p.photos).toEqual([]);s.appearance.paint.color='#234567';expect(p.appearance.paint.color).not.toBe(s.appearance.paint.color);c.publicCost=true;expect(publicProjection(s).components[0].estimate).toBe(99900);});
 it('blocks full VINs in all public text and never grants mechanical approval from progress',()=>{const s=newBuild();s.publicDescription='VIN WBAHD6310PBJ00001';expect(publicTextContainsVin(publicProjection(s))).toBe(true);const c=newComponent('brakes');c.stage='verified';expect(buildCompatibility(c,s.targetConfiguration).status).toBe('unknown');});
 it('duplicates the plan without carrying actual-car transfer claims or source photo ownership',()=>{const s=newBuild();const t=newTask('Installed item');t.transferred=true;s.tasks=[t];const copy=duplicateState(s);expect(copy.tasks[0].transferred).toBe(false);expect(s.tasks[0].transferred).toBe(true);expect(copy.title).toContain('copy');});
});
describe('Source checks and work dependencies',()=>{
 it('creates the related systems for an engine swap, all initially unresolved',()=>{const tasks=dependencyTasks(newComponent('engine'));expect(tasks).toHaveLength(12);for(const system of ['transmission','driveshaft','differential','cooling','exhaust','electrical','ecu','fuel','brakes','suspension'])expect(tasks.some(t=>t.system===system)).toBe(true);expect(tasks.every(t=>t.status==='planned')).toBe(true);const t=newTask('Final check');t.dependencies=[tasks[0].id];expect(canVerifyTask(t,tasks)).toBe(false);tasks[0].status='verified';expect(canVerifyTask(t,tasks)).toBe(true);});
 it('distinguishes actual negative evidence, conditions, fabrication and missing evidence',()=>{const s=newBuild(),c=newComponent('engine');const row={id:'source',model_id:s.targetConfiguration.model,engine:null,market:null,body:null,production_from:null,production_to:null,status:'incompatible' as const,conditions:'Different documented interface'};expect(buildCompatibility(c,s.targetConfiguration,[row]).status).toBe('incompatible');expect(buildCompatibility(c,s.targetConfiguration,[{...row,status:'confirmed'}]).status).toBe('conditional');c.fabrication='required';expect(buildCompatibility(c,s.targetConfiguration).status).toBe('fabrication-required');c.fabrication='unknown';expect(buildCompatibility(c,s.targetConfiguration,[{...row,model_id:'unrelated'}]).status).toBe('unknown');});
 it('never treats wheel geometry or an owner brake-clearance claim as source verification',()=>{const c=newComponent('wheels');c.wheelFitment={diameterIn:17,widthIn:8,offsetMm:20,centerBoreMm:72.6,boltPattern:'5x120',brakeClearanceConfirmed:true};expect(buildCompatibility(c,newBuild().targetConfiguration).status).toBe('unknown');});
});
describe('Real material isolation and immutable optional assets',()=>{
 it('adjusts the E30 clearcoat for a custom finish and restores the reference paint',()=>{
   const source=new T.MeshPhysicalMaterial({name:'E30_Body_Paint',clearcoat:.74,clearcoatRoughness:.18});
   const paint=source.clone();
   paint.userData={source,buildRole:'paint'};
   const appearance=structuredClone(defaultAppearance);
   appearance.paint={enabled:true,color:'#a92c20',finish:'matte',factoryCode:null};
   applyBuildMaterial(paint,appearance);
   expect(paint.clearcoat).toBe(0);
   expect(source.clearcoat).toBe(.74);
   applyBuildMaterial(paint,null);
   expect(paint.clearcoat).toBe(source.clearcoat);
   expect(paint.clearcoatRoughness).toBe(source.clearcoatRoughness);
 });
 it('tints only the exact source asset/node/material combination',()=>{const selector=targets.targets.paint[0],binding={assetId:selector.assetId,sha256:selector.assetSha256,nodeId:selector.nodeIds[0],materialIndex:selector.materialIndices[0],name:selector.materialNames[0]};expect(appearanceRole(binding)).toBe('paint');expect(appearanceRole({...binding,nodeId:'e34body:front-license-plate'})).toBeNull();expect(appearanceRole({...binding,sha256:'0'.repeat(64)})).toBeNull();});
 it('changes the cloned material/finish, preserves cached originals and resets to baseline',()=>{const source=new T.MeshStandardMaterial({color:'#eeeeee',roughness:.7,metalness:.1}),clone=source.clone();clone.userData={source,buildRole:'paint'};const a=structuredClone(defaultAppearance);a.paint={enabled:true,color:'#aa2222',finish:'matte',factoryCode:null};applyBuildMaterial(clone,a);expect(clone.color.getHexString()).toBe('aa2222');expect(clone.roughness).toBe(.94);expect(source.color.getHexString()).toBe('eeeeee');expect(source.roughness).toBe(.7);applyBuildMaterial(clone,null);expect(clone.color.equals(source.color)).toBe(true);expect(clone.roughness).toBe(.7);});
 it('keeps instruments and lamps unchanged',()=>{const source=new T.MeshStandardMaterial({color:'#abccdd'}),clone=source.clone();clone.userData={source,buildRole:null};const a=structuredClone(defaultAppearance);a.paint.enabled=true;a.trim.enabled=true;applyBuildMaterial(clone,a);expect(clone.color.equals(source.color)).toBe(true);});
 it.skipIf(!hasReleasePack)('validates every optional package byte receipt',()=>{for(const p of packages.flatMap<{url:string;bytes:number;sha256:string}>(p=>p.lodLow?[p,p.lodLow]:[p])){const bytes=readFileSync((releasePublic + p.url));expect(bytes.length).toBe(p.bytes);expect(createHash('sha256').update(bytes).digest('hex')).toBe(p.sha256);expect(bytes.readUInt32LE(0)).toBe(0x46546c67);}});
});
describe('Aggregate-only build measurements',()=>{it('accepts only predefined actions and categories without project payloads',()=>{const event={v:1,id:'e34a0000-0000-4000-8000-000000000001',page:'e34a0000-0000-4000-8000-000000000002',name:'build_customize',resource:'/workshop',at:Date.now(),seq:1,topic:'appearance'};expect(validEvent(event)).toBe(true);expect(validEvent({...event,topic:'private project'})).toBe(false);expect(validEvent({...event,model:'525i'})).toBe(false);expect(validEvent({...event,target:'part:coolant-pump'})).toBe(false);expect(validEvent({...event,resource:'/workshop?project=private'})).toBe(false);});});

describe('Local phone identifiers and factory materials',()=>{it('creates random v4 identifiers without secure-context randomUUID',()=>{const source=globalThis.crypto;vi.stubGlobal('crypto',{getRandomValues:source.getRandomValues.bind(source)});try{expect(buildId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);}finally{vi.unstubAllGlobals();}});it('preserves factory wheel finish until a custom finish is enabled',()=>{const source=new T.MeshStandardMaterial({color:'#353d42'}),clone=source.clone();clone.userData={source,buildRole:'wheelFinish'};const a=structuredClone(defaultAppearance);applyBuildMaterial(clone,a);expect(clone.color.equals(source.color)).toBe(true);a.wheels.finishEnabled=true;a.wheels.color='#aa8877';applyBuildMaterial(clone,a);expect(clone.color.getHexString()).toBe('aa8877');a.wheels.finishEnabled=false;applyBuildMaterial(clone,a);expect(clone.color.equals(source.color)).toBe(true);});});

describe('E36 appearance bindings',()=>{
 it('targets upholstery, console trim and alloy faces without recoloring instruments or hardware',()=>{
  const binding=(nodeId:string,name:string,assetId='e36:cabin')=>({assetId,sha256:'a'.repeat(64),nodeId,materialIndex:0,name});
  expect(appearanceRole(binding('e36cabin:seat-left','E36_Montana_Leather'))).toBe('seatUpholstery');
  expect(appearanceRole(binding('e36cabin:console:shift-surround','E36_Trim_Black'))).toBe('interiorTrim');
  expect(appearanceRole(binding('e36cabin:instrument-cluster','E36_Trim_Black'))).toBeNull();
  expect(appearanceRole(binding('e36cabin:console:mount-1','E36_Zinc_Fasteners'))).toBeNull();
  expect(appearanceRole(binding('wheel:front-left','BMW_Style18_Silver','e36:wheels'))).toBe('wheelFinish');
  expect(appearanceRole(binding('wheel:front-left','BMW_Style18_Silver','e30:cabin'))).toBeNull();
 });
 it('restores E36 reference paint and clearcoat after a custom finish is removed',()=>{
  const source=new T.MeshPhysicalMaterial({name:'E36_Body_Paint',color:'#a82227',metalness:.1,roughness:.19,clearcoat:.9,clearcoatRoughness:.12});
  const material=source.clone();material.userData={source,buildRole:'paint'};const appearance=structuredClone(defaultAppearance);appearance.paint={...appearance.paint,enabled:true,color:'#141414',finish:'matte'};
  applyBuildMaterial(material,appearance);expect(material.clearcoat).toBe(0);
  applyBuildMaterial(material,null);expect(material.color.getHex()).toBe(source.color.getHex());expect(material.clearcoat).toBe(.9);expect(material.clearcoatRoughness).toBe(.12);
 });
});


describe('wheel preview pivots',()=>{
 it('keeps a vehicle-baked wheel and its separate tyre and bolts around one centre',()=>{
  const center=[1.4,.3135,-.74],matrix=new T.Matrix4().toArray();
  const part=(id:string,parentId:string|null,r:number):ReferenceNode=>({id,name:id,parentId,kind:'part',systemIds:[],assetId:'e36:wheels',meshNames:[id],internal:false,canonicalId:null,oem:null,guideIds:[],thumbnail:null,bounds:{min:center.map((n,i)=>n-(i===2?.103:r)) as [number,number,number],max:center.map((n,i)=>n+(i===2?.103:r)) as [number,number,number]},matrix});
  const wheel=part('wheel:front-left',null,.198),tyre=part('wheel:front-left:tire',wheel.id,.3135),bolt=part('wheel:front-left:bolt-1',wheel.id,.01);
  const frames=wheelFrames({nodes:[wheel,tyre,bolt]} as ReferenceModel),frame=frames.get(wheel.id)!;
  expect([...frames.keys()]).toEqual([wheel.id,tyre.id,bolt.id]);expect(frame.radius).toBeCloseTo(.3135);
  expect(isRoadWheel(tyre.id)).toBe(false);expect(isRoadWheel(wheel.id)).toBe(true);
  for(const node of [wheel,tyre,bolt]){
   const p=new T.Vector3(...center).multiply(new T.Vector3(1.2,1.2,1.1)).add(new T.Vector3(...wheelOriginOffset(node,frame,1.2,1.1)));
   p.toArray().forEach((n,i)=>expect(n).toBeCloseTo(center[i]));
   wheelOriginOffset(node,frame,1,1).forEach(n=>expect(Math.abs(n)).toBe(0));
  }
 });
});

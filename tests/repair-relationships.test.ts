import {describe,it,expect} from 'vitest';
import fs from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import {AppProvider} from '../src/components/context';
import {assemblyProcedures,assemblyGeometryParts,assemblyCatalogParts,type AssemblyProcedure} from '../src/digital-twin/public/assembly-service';
import {createRepairRelationshipIndex,repairRelationshipIndex,repairRelationshipQuery} from '../src/repair/relationships';
import {ComponentRepairs} from '../src/repair/ComponentRepairs';
import {searchRepairReferences} from '../src/domain/repair-search';
import {releasePublic,hasReleasePack} from './release-content';
import e34 from '../data/digital-twin/525i-service-release.json';
import e30 from '../data/digital-twin/e30-candidate.json';
import e36 from '../data/digital-twin/e36-reference.json';
import compact from '../data/digital-twin/e36-compact-reference.json';
import variants from '../data/digital-twin/vehicle-references.json';

const pump=assemblyProcedures['e34-water-pump'];
const fixture=(overrides:Partial<AssemblyProcedure>={}):AssemblyProcedure=>({...pump,id:'e34-water-pump',prefix:'part:',parts:['case'],catalogParts:['target'],steps:[{action:'Move the access cover',description:'Move the cover for access. Keep the frame installed.',focus:['cover'],frame:['case'],access:['cover'],componentRoles:[{parts:['cover'],role:'reposition',requirement:'conditional',condition:'Move it if the fitted cover blocks access.'}]}],...overrides});

describe('component repair relationships',()=>{
 it('retains every existing catalog service association and authored occurrence',()=>{
  for(const job of Object.values(assemblyProcedures))for(const id of new Set([...assemblyGeometryParts(job),...assemblyCatalogParts(job)])){
   const results=repairRelationshipIndex.find(job.modelId,Math.max(job.minimumRevision??1,1),[id]);
   expect(results.some(result=>result.procedure.id===job.id),job.id+' / '+id).toBe(true);
  }
 });
 it('separates service links, access actions and components shown only for reference',()=>{
  const index=createRepairRelationshipIndex([fixture()]);
  expect(index.find(pump.modelId,2000,['part:target'])[0].roles).toContain('service');
  const cover=index.find(pump.modelId,2000,['part:cover'])[0];
  expect(cover.roles).toEqual(['reposition']);expect(cover.steps[0]).toMatchObject({number:1,requirement:'conditional',condition:'Move it if the fitted cover blocks access.',source:pump.manuals[0]});
  expect(index.find(pump.modelId,2000,['part:case'])[0].roles).toEqual(['reference']);
 });
 it('does not classify animation or contextual framing as required removal',()=>{
  const index=createRepairRelationshipIndex([fixture({steps:[{action:'Inspect the case',description:'Keep it installed.',focus:['case'],move:[['case',[0,.2,0]]]}]})]);
  const step=index.find(pump.modelId,2000,['part:case'])[0].steps[0];
  expect(step.role).toBe('reference');expect(step.requirement).toBeUndefined();
 });
 it('keeps annotated hood opening distinct from removal',()=>{
  const relation=repairRelationshipIndex.find(pump.modelId,2000,['e34body:hood']).find(r=>r.procedure.id==='e34-water-pump')!;
  expect(relation.steps.some(step=>step.role==='open')).toBe(true);
  expect(relation.steps.some(step=>step.role==='remove')).toBe(false);
 });
 it('finds the water-pump hose disconnection and preserves its actual source and tools',()=>{
  const relation=repairRelationshipIndex.find(pump.modelId,2000,['e34sys:upper-radiator-hose']).find(r=>r.procedure.id===pump.id)!;
  expect(relation.steps.find(step=>step.role==='disconnect')).toMatchObject({number:7,action:'Disconnect both thermostat housing hoses',requirement:'required',source:{href:'/manual/170?pdf=212'}});
 });
 it('does not cross chassis, transmission, Compact engine or immutable revision boundaries',()=>{
  expect(repairRelationshipIndex.find('e30-325i-coupe-automatic',2000,['m50:water-pump'])).toEqual([]);
  expect(repairRelationshipIndex.find('e36-318ti-compact-manual',10,['m50:water-pump'])).toEqual([]);
  expect(repairRelationshipIndex.find(pump.modelId,0,['m50:water-pump'])).toEqual([]);
  const newer=fixture({minimumRevision:20}),index=createRepairRelationshipIndex([newer]);
  expect(index.find(pump.modelId,19,['part:target'])).toEqual([]);expect(index.find(pump.modelId,20,['part:target'])).toHaveLength(1);
 });
 it('merges repeated installed occurrences without conflating different jobs',()=>{
  const step={action:'Inspect both bearings',description:'Inspect the two installed occurrences.',focus:['bearing-left','bearing-right']};
  const index=createRepairRelationshipIndex([fixture({steps:[step]}),fixture({id:'e34-thermostat',steps:[step]})]);
  const result=index.find(pump.modelId,2000,['part:bearing-left','part:bearing-right','part:bearing-left']);
  expect(result).toHaveLength(2);expect(result[0].nodeIds).toHaveLength(2);expect(result[0].steps).toHaveLength(1);
 });
 it('requires a condition and an authored occurrence for specific role annotations',()=>{
  expect(()=>createRepairRelationshipIndex([fixture({steps:[{action:'Move',description:'',focus:['cover'],componentRoles:[{parts:['cover'],role:'remove',requirement:'conditional'}]}]})])).toThrow('needs its condition');
  expect(()=>createRepairRelationshipIndex([fixture({steps:[{action:'Move',description:'',focus:['cover'],componentRoles:[{parts:['not-authored'],role:'remove'}]}]})])).toThrow('no authored component');
  expect(()=>createRepairRelationshipIndex([fixture(),fixture()])).toThrow('Duplicate repair identity');
 });
 it('accepts optional authored access without turning it into required removal',()=>{
  const index=createRepairRelationshipIndex([fixture({steps:[{action:'Move the cover if preferred',description:'Optional access.',focus:['cover'],componentRoles:[{parts:['cover'],role:'reposition',requirement:'optional'}]}]})]);
  expect(index.find(pump.modelId,2000,['part:cover'])[0].steps[0].requirement).toBe('optional');
 });
 it('recognizes repair intent while preserving the existing search vocabulary',()=>{
  expect(repairRelationshipQuery('Procedures requiring the water pump removal')).toEqual({term:'water pump',access:true});
  expect(repairRelationshipQuery('repairs involving 11 51 7 527 799')).toEqual({term:'11 51 7 527 799',access:false});
  expect(repairRelationshipQuery('water pump')).toBeNull();
  expect(searchRepairReferences('repairs involving water pump').map(r=>r.id)).toEqual(searchRepairReferences('water pump').map(r=>r.id));
 });
 it('renders contextual step and manual links without requiring 3D geometry',()=>{
  const html=renderToStaticMarkup(createElement(AppProvider,null,createElement(ComponentRepairs,{referenceId:pump.modelId,revision:2000,nodeIds:['m50:water-pump'],available:[],component:{nodeId:'m50:water-pump'}})));
  expect(html).toContain('Repairs involving this part');expect(html).toContain('#guide-step-10');expect(html).toContain('reference=e34-525i-sedan-automatic');expect(html).not.toContain('Open 3D repair');
 });
 it('shows an honest empty state instead of inventing an electrical or VANOS repair',()=>{
  expect(repairRelationshipIndex.find(pump.modelId,2000,['unknown:vanos'])).toEqual([]);
  const html=renderToStaticMarkup(createElement(AppProvider,null,createElement(ComponentRepairs,{referenceId:pump.modelId,revision:2000,nodeIds:['unknown:vanos'],available:[],component:{}})));
  expect(html).toContain('No guided repair is linked');expect(html).not.toContain('<details');
 });
});

it.skipIf(!hasReleasePack)('validates every applicable relationship against the retained released manifests',()=>{
 for(const pin of [e34,e30,e36,compact,...variants.filter(pin=>pin.body==='Touring')]){
  const model=JSON.parse(fs.readFileSync(releasePublic+pin.manifestUrl,'utf8')),nodes=new Set(model.nodes.map((n:{id:string})=>n.id));
  for(const job of Object.values(assemblyProcedures).filter(job=>job.modelId===pin.id&&(job.minimumRevision??0)<=pin.revision))for(const node of new Set([...assemblyGeometryParts(job),...assemblyCatalogParts(job)]))expect(nodes.has(node),job.id+' / '+node).toBe(true);
 }
});

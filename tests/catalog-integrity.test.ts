import {findSeriesCatalogParts} from '../src/series/catalog';
const {catalogRpc}=vi.hoisted(()=>({catalogRpc:vi.fn()}));
vi.mock('../src/lib/supabase',()=>({db:{rpc:catalogRpc}}));
import {describe,it,expect,vi} from 'vitest';
import {catalogPositionAllowed,catalogOrderingRows,correctedCatalogInventory,catalogNumberIdentity} from '../src/lib/catalog-integrity';
import review from '../data/catalog-position-exclusions.json';
import fullReview from '../data/catalog-applicability.json';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import catalog from '../data/digital-twin/component-catalog.json';
import {rankCatalogSuggestions} from '../src/domain/catalog';
describe('catalog position integrity',()=>{
 it('resolves only exact number-based aliases for older canonical identities',()=>{
  expect(catalogNumberIdentity('bmw-11531265084')).toBe('11531265084');
  for(const id of ['thermostat-seal','bmw-1153','bmw-11531265084-extra','11531265084','bmw-11531265084?other=1'])expect(catalogNumberIdentity(id)).toBeNull();
 });
 it('quarantines source applicability children without discarding canonical BMW identities',()=>{
  expect(review.excludedPositions).toHaveLength(2712);expect(new Set(review.excludedPositions).size).toBe(2712);
  const bad=review.excludedPositions[0];
  expect(catalogOrderingRows([{position_id:bad,part_id:'a'},{position_id:'valid-position',part_id:'b'},{position_id:null,part_id:'canonical-only'}])).toEqual([{position_id:'valid-position',part_id:'b'},{position_id:null,part_id:'canonical-only'}]);
  expect(catalogPositionAllowed(bad)).toBe(false);expect(catalogPositionAllowed()).toBe(true);
 });
 it('updates old inventory counts once and preserves subsequent hosted imports',()=>{
  const c=review.contexts[0];
  const before={id:c.id,position_count:c.beforePositionCount,distinct_parts:999};
  const expected={...before,position_count:c.correctedPositionCount,distinct_parts:c.correctedDistinctNumbers};
  expect(correctedCatalogInventory([before])).toEqual([expected]);
  expect(correctedCatalogInventory([expected])).toEqual([expected]);
  expect(correctedCatalogInventory([{...before,position_count:c.beforePositionCount+1}])[0].position_count).toBe(c.beforePositionCount+1);
 });
 it('pins the correction receipt and preserves a reviewed, reversible data repair',()=>{
  expect(fullReview.unreviewedPages).toEqual([]);expect(fullReview.contexts.reduce((n,c)=>n+c.checkedPages,0)).toBe(3796);
  expect(catalog.applicabilityReviewSha256).toBe(createHash('sha256').update(fs.readFileSync('data/catalog-position-exclusions.json')).digest('hex'));
  const sql=fs.readFileSync('supabase/migrations/20261108011951_catalog_applicability_corrections.sql','utf8');
  expect(sql).toContain('set active=false');expect(sql).not.toMatch(/delete from|drop table/i);
 });
});

describe('scanner catalog scope',()=>{
 it('ranks the requested part before adjacent seals and similarly named tools without claiming fitment',()=>{
  const rows=[{id:'seal',name:'O-ring',number_normalized:'11511711484'},{id:'aux',name:'Additional Water Pump',number_normalized:'64118390063'},{id:'tool',name:'Water pump pliers',number_normalized:'71111179522'},{id:'pump',name:'Coolant pump, mechanical',number_normalized:'11517527799'}];
  expect(rankCatalogSuggestions(rows,'water pump').map(row=>row.id)).toEqual(['pump','aux','tool','seal']);
  expect(rankCatalogSuggestions(rows,'water pump pliers')[0]).toBe(rows[2]);
  expect(rankCatalogSuggestions(rows,'11 51 1 711 484')[0]).toBe(rows[0]);
  expect(rows[0].id).toBe('seal');
 });
 it('keeps the preferred source first and preserves independent source positions',()=>{
  const rows=[{name:'Coolant pump',context_id:'other',position_id:'other'},{name:'Pump seal',context_id:'selected',position_id:'selected'}];
  expect(rankCatalogSuggestions(rows,'coolant pump','selected').map(row=>row.position_id)).toEqual(['selected','other']);
 });
 it('keeps source-scoped searches inside the requested model while allowing deliberate series-wide searches',async()=>{
  const own={part_id:'compact-pump',position_id:'compact-position',number_normalized:'11510393338',name:'Water pump',assembly_id:'compact-assembly',context_id:'compact',context_name:'1995 318ti Compact'};
  const other={...own,part_id:'coupe-pump',position_id:'coupe-position',context_id:'coupe',context_name:'1995 325i Coupe'};
  catalogRpc.mockReturnValue({abortSignal:async()=>({data:[own,other],error:null})});
  const signal=new AbortController().signal;
  expect(await findSeriesCatalogParts('e36','water pump','compact',8,signal,'context')).toEqual([expect.objectContaining({id:'compact-pump',contextId:'compact'})]);
  expect(catalogRpc).toHaveBeenCalledWith('catalog_find_parts',expect.objectContaining({context_filter:'compact'}));
  expect(await findSeriesCatalogParts('e36','water pump','compact',8,signal)).toHaveLength(2);
  expect(catalogRpc).toHaveBeenLastCalledWith('catalog_find_series_parts',expect.objectContaining({context_preference:'compact'}));
  catalogRpc.mockClear();
  expect(await findSeriesCatalogParts('e36','water pump',undefined,8,signal,'context')).toEqual([]);
  expect(catalogRpc).not.toHaveBeenCalled();
 });
});

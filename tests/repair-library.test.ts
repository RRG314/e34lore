import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/digital-twin/public/local-e30-reference',async()=>({default:(await import('../data/digital-twin/e30-candidate.json')).default,localE30Variants:[],localE30Archives:[]}));
vi.mock('../src/digital-twin/public/local-e36-reference',async()=>({default:(await import('../data/digital-twin/e36-reference.json')).default}));
vi.mock('../src/digital-twin/public/local-e36-compact',()=>({default:{id:'e36-318ti-compact-manual',revision:1,label:'318ti Compact · Manual',year:1995,model:'318ti',body:'Hatchback',engine:'M42B18',transmission:'Manual',manifestUrl:'/models/e36-lore/r1/manifest.'+'0'.repeat(64)+'.json',sha256:'0'.repeat(64)}}));
vi.mock('../src/digital-twin/public/local-reference-candidate',async()=>({default:{...(await import('../data/digital-twin/525i-service-release.json')).default,revision:1065},localReferenceArchives:[],localGeometryChecks:[]}));
vi.mock('../src/digital-twin/public/local-e34-detail',async()=>({default:(await import('../data/digital-twin/vehicle-references.json')).default.filter(r=>r.body==='Touring').map(r=>({...r,revision:r.transmission==='Manual'?2125:2126})),localE34DetailArchives:[]}));
import {assemblyScene,assemblyProcedures} from '../src/digital-twin/public/assembly-service';
import {guidedRepairsForTopic} from '../src/digital-twin/public/assembly-links';
import { manualChapters, manualGuides } from '../src/data/manual';
import { manualJobs } from '../src/data/manual-jobs';
import { chapterGuides } from '../src/data/manual-navigation';
import { guidesForSeries } from '../src/repair/library';
import { browseRepairTopics, manualTopicHref, repairTopic, repairTopics, topicForGuide, topicGuide } from '../src/repair/library';
import { attachRepairContext, repairComposeContext, repairComposeDefaults, repairContributionHref, repairDraftKey, repairFromObservations, repairMarker, repairObservationFilter, repairOwnerPostsHref } from '../src/repair/community';
import { communityBoardHref, communityBoardLabel, communityBoardSelection } from '../src/community/boards';
import { seriesHref } from '../src/series/registry';
import { createClient } from '@supabase/supabase-js';
import { repairSources, illustratedRepairSources } from '../src/repair/sources';
import sources from '../src/references/starter-sources.json';
import { externalReferenceUrl } from '../supabase/functions/_shared/external-reference.mjs';

describe('job-based repair library', () => {
  it('finds the current Touring procedures from their actual manual chapters',()=>{
    const guides=guidesForSeries('e34');
    expect(chapterGuides('330',guides).map(g=>g.slug)).toContain('e34-touring-sls-accumulator-left');
    expect(chapterGuides('240',guides).map(g=>g.slug)).toContain('e34-touring-zf-5hp18-pan');
    expect(chapterGuides('230',guides).map(g=>g.slug)).toContain('e34-touring-zf-manual-oil');
    expect(chapterGuides('230',guides).map(g=>g.slug)).not.toContain('e34-touring-zf-5hp18-pan');
  });
  it('connects every guided procedure to a discoverable repair page and its original instructions',()=>{
    for(const job of Object.values(assemblyProcedures)){
      const series=job.modelId.startsWith('e30-')?'e30':job.modelId.startsWith('e36-')?'e36':'e34';
      expect(job.topic,job.id).toBeTruthy();
      expect(repairTopic(job.topic,series),job.id).toBeDefined();
      const links=guidedRepairsForTopic(job.topic!,series);
      expect(links.some(link=>link.job.id===job.id||(job.side==='right'&&link.job.side==='left'&&link.job.title===job.title)),job.id).toBe(true);
      expect(job.steps.every(step=>step.description.length>10),job.id).toBe(true);
      expect(job.manuals[0]?.href,job.id).toBeTruthy();
    }
    expect(guidedRepairsForTopic('e30-front-control-arm','e30')[0].job.side).toBe('right');
    expect(guidedRepairsForTopic('e36-control-arm','e36')[0].job.side).toBe('left');
    expect(browseRepairTopics({series:'e30',query:'water pump'}).some(topic=>topic.id==='e30-water-pump')).toBe(true);
    expect(browseRepairTopics({series:'e34',query:'water pump'}).some(topic=>topic.id==='e34-water-pump')).toBe(true);
  });
  it('makes every manual job discoverable without a search and preserves exact page locators', () => {
    const jobs = browseRepairTopics();
    expect(jobs.length).toBeGreaterThan(280);
    expect(new Set(repairTopics.map(t => t.id)).size).toBe(repairTopics.length);
    for (const chapter of manualChapters) for (const job of manualJobs(chapter.id)) {
      const topic = jobs.find(t => t.id === `${chapter.id}-${job.anchor}`);
      expect(topic, job.title).toBeDefined();
      expect(topic!.manual!.pdfPage).toBe(chapter.pdfStart + job.page - 1);
      expect(manualTopicHref(topic!)).toBe(`/manual/${chapter.id}?pdf=${chapter.pdfStart + job.page - 1}#${job.anchor}`);
    }
  });
  it.each(['head gasket replacement', 'window regulator', 'brake pads', 'water pump', 'automatic transmission fluid'])('finds actual jobs for %s', query => {
    expect(browseRepairTopics({ query }).some(t => t.manual)).toBe(true);
  });
  it('separates standalone conversion plans from repair procedures without losing existing guides', () => {
    expect(browseRepairTopics().some(t => topicGuide(t)?.track === 'swap')).toBe(false);
    expect(browseRepairTopics({ planning: true }).some(t => t.guide === 'e34-525i-five-speed-swap')).toBe(true);
    expect(browseRepairTopics({ planning: true, track: 'swap' }).every(t => topicGuide(t)?.track === 'swap')).toBe(true);
    expect(browseRepairTopics({ planning: true, track: 'mod' }).every(t => topicGuide(t)?.track === 'mod')).toBe(true);
    for (const g of manualGuides) expect(topicForGuide(g.slug)?.guide).toBe(g.slug);
    expect(repairTopic('missing-job')).toBeUndefined();
  });
  it('filters explicit engine titles and systems without inventing applicability for unscoped jobs', () => {
    const jobs = browseRepairTopics({ engine: 'M50', system: 'cooling' });
    expect(jobs.some(t => t.title === 'M50 water pump replacement planning')).toBe(true);
    expect(jobs.some(t => t.title === 'M60 water pump replacement')).toBe(false);
    expect(jobs.every(t => t.systems.includes('cooling'))).toBe(true);
  });
  it('links only canonical supported source URLs and registered jobs', () => {
    for (const source of sources) {
      expect(externalReferenceUrl(source.url), source.url).not.toBeNull();
      for (const target of source.targets.filter(t => t.kind === 'repair')) expect(repairTopic(target.id), target.id).toBeDefined();
      expect('body' in source).toBe(false);
    }
    expect(sources.filter(s => s.targets.some(t => t.kind === 'repair')).length).toBeGreaterThanOrEqual(20);
  });
  it('labels a different-engine external guide rather than silently asserting fitment', () => {
    const topic = repairTopics.find(t => t.title === 'M30 water pump replacement')!;
    expect(repairSources(topic, { engine: 'M50' }).some(s => s.applicabilityMatch === 'different')).toBe(true);
    expect(repairSources(topic, { engine: 'M30B35' }).some(s => s.applicabilityMatch === 'related')).toBe(true);
  });
  it('keeps discussion links out of the photo walkthrough filter', () => {
    const discussionOnly = repairTopics.find(t => t.title === 'M60 water pump replacement')!;
    expect(repairSources(discussionOnly).length).toBeGreaterThan(0);
    expect(illustratedRepairSources(discussionOnly)).toHaveLength(0);
    expect(repairTopics.filter(t => illustratedRepairSources(t).length > 0)).toHaveLength(34);
  });
  it('does not widen external sources into arbitrary URLs or redirectors', () => {
    for (const url of ['https://www.shiftbmw.com/redirect?url=https://evil.example', 'https://www.shiftbmw.com.evil.example/model/e34/test/', 'https://www.exx.se/maintenance/../private/index.shtml', 'https://www.fcpeuro.com/products/anything', 'http://www.shiftbmw.com/model/e34/test/']) expect(externalReferenceUrl(url)).toBeNull();
  });
});

describe('repair comments and owner walkthroughs', () => {
  it('returns a linked discussion to the correct generation and repair section', () => {
    expect(repairOwnerPostsHref(repairTopic('e30-air-filter','e30')!)).toBe('/e30/repairs/e30-air-filter#owner-experience');
    expect(repairOwnerPostsHref(repairTopic('020-job-air-filter-replacement','e34')!)).toBe('/repairs/020-job-air-filter-replacement#owner-experience');
  });
  it('keeps a shared board and its filters when linking to an E30 draft or thread', () => {
    const filter = communityBoardSelection({board:'maintenance',tag:'unknown',q:' air filter & seal '});
    expect(filter).toEqual({board:'maintenance',tag:'',q:'air filter & seal'});
    const href = seriesHref(communityBoardHref(filter,'/community/new'),'e30');
    const url = new URL(href,'https://example.test');
    expect(url.pathname).toBe('/community/new');
    expect(url.searchParams.get('series')).toBe('e30');
    expect(communityBoardSelection(Object.fromEntries(url.searchParams))).toEqual(filter);
    expect(communityBoardLabel('General E34 Community')).toBe('General discussion');
  });
  const topic = repairTopics.find(t => t.title === 'Window regulator and motor')!;
  it('serializes the actual Supabase JSONB containment request rather than a PostgreSQL array', async () => {
    let requested = '';
    const client = createClient('https://example.supabase.co', 'test-public-key', { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: async input => { requested = String(input); return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } }); } } });
    const response = await client.from('threads').select('id').contains('observations', repairObservationFilter(topic));
    expect(response.error).toBeNull();
    expect(new URL(requested).searchParams.get('observations')).toBe('cs.' + JSON.stringify([repairMarker(topic)]));
    expect(requested).not.toContain('object');
  });
  it.each(['repair-comment', 'repair-writeup'] as const)('round-trips the %s handoff with canonical context', intent => {
    const url = new URL(repairContributionHref(topic, intent), 'https://example.test');
    expect(repairComposeContext(url.searchParams)).toEqual({ topic, intent });
    const defaults = repairComposeDefaults(topic, intent);
    expect(defaults.template).toBe(intent === 'repair-writeup' ? 'repair' : 'general');
    expect(repairFromObservations(defaults.observations)?.id).toBe(topic.id);
    if (intent === 'repair-writeup') for (const field of ['Tools', 'time taken', 'Step-by-step', 'Photo or video', 'Manual pages', 'outcome']) expect(defaults.body).toContain(field);
  });
  it('rejects arbitrary topics and unknown compose modes', () => {
    expect(repairComposeContext(new URLSearchParams('repair=made-up&intent=repair-writeup'))).toBeNull();
    expect(repairComposeContext(new URLSearchParams({ repair: topic.id, intent: 'specialist' }))).toBeNull();
    expect(repairFromObservations([{ question: 'E34 Lore repair topic', answer: 'made-up' }])).toBeUndefined();
  });
  it('keeps each job and contribution type in its own draft slot', () => {
    const other = repairTopics.find(t => t.title === 'Caliper removal')!;
    expect(new Set([repairDraftKey(topic, 'repair-comment'), repairDraftKey(topic, 'repair-writeup'), repairDraftKey(other, 'repair-writeup')]).size).toBe(3);
  });
  it('preserves real draft text while clearing stale links and replacing old job markers', () => {
    const restored = { body: 'My actual repair and result', title: 'My window repair', guide: 'another-guide', chapter: '340', part: 'old-part', journal: 'old-journal', observations: [{ question: 'E34 Lore repair topic', answer: 'another-topic' }, { question: 'Observed', answer: 'Teeth worn' }] };
    const attached = attachRepairContext(restored, topic);
    expect(attached.body).toBe(restored.body);
    expect(attached.title).toBe(restored.title);
    expect(attached.chapter).toBe('512');
    expect(attached.part).toBe('');
    expect(attached.journal).toBe('');
    expect(attached.observations).toEqual([repairMarker(topic), restored.observations[1]]);
  });
  it('keeps the canonical topic within existing observation count and byte limits', () => {
    const attached = attachRepairContext({ observations: Array.from({ length: 25 }, () => ({ question: 'q'.repeat(1000), answer: 'a'.repeat(1000) })) }, topic);
    expect(attached.observations.length).toBeLessThanOrEqual(20);
    expect(new TextEncoder().encode(JSON.stringify(attached.observations)).length).toBeLessThanOrEqual(15000);
    expect(repairFromObservations(attached.observations)?.id).toBe(topic.id);
  });
});

describe('guided repair documents',()=>{
 it('keeps every animated job on the same registered written steps and manual references',async()=>{
  const {guidesForSeries}=await import('../src/repair/library');
  const {serviceGuide}=await import('../src/servicing/service');
  for(const job of Object.values(assemblyProcedures)){
   const series=job.modelId.split('-')[0] as 'e30'|'e34'|'e36';
   const guide=guidesForSeries(series).find(g=>g.slug===job.guide);
   expect(guide,job.id).toBeDefined();
   expect(guide!.steps.map(step=>[step.title,step.body]),job.id).toEqual(job.steps.map(step=>[step.action,step.description]));
   expect(guide!.jobSupport!.steps.map(step=>step.source.href),job.id).toEqual(job.steps.map(step=>(step.manual??job.manuals[0]).href));
   expect(serviceGuide(guide!.slug)?.revision,job.id).toMatch(/^[a-f0-9]{24}$/);
   expect(guidedRepairsForTopic(guide!.slug,series).some(row=>row.job.modelId===job.modelId&&row.job.guide===job.guide&&(job.guide===job.topic||row.job.id===job.id)),job.id).toBe(true);
  }
 });
});

// Written instructions and the model share one step identity, including access and refit.
describe('E34 engine and IHKR III service sequences',()=>{
 it('keeps each authored procedure, tool list and manual page aligned with the 3D sequence',()=>{
  const ids=['m50-engine-oil-and-filter','m50-spark-plug-replacement','e34-cabin-filter-replacement','e34-blower-motor','e34-blower-series-resistor','e34-heater-core'] as const;
  for(const id of ids){
   const guide=manualGuides.find(guide=>guide.slug===id)!;
   const job=assemblyProcedures[id];
   expect(manualGuides.filter(guide=>guide.slug===id),id).toHaveLength(1);
   expect(guide.steps.length,id).toBe(job.steps.length);
   expect(guide.jobSupport?.steps.length,id).toBe(job.steps.length);
   guide.steps.forEach((step,index)=>{
    expect(job.steps[index].action,id).toBe(step.title);
    expect(step.check.length,id).toBeGreaterThan(15);
    expect(job.steps[index].manual?.href,id).toBe(guide.jobSupport!.steps[index].source.href);
   });
   for(const page of guide.jobSupport!.steps.map(step=>step.source).filter(page=>page.pdf)){
    const chapter=page.href.match(/^\/manual\/([^?]+)/)?.[1];
    const source=manualChapters.find(source=>source.id===chapter)!;
    expect(source,page.href).toBeDefined();
    expect(page.pdf!,page.href).toBeGreaterThanOrEqual(source.pdfStart);
    expect(page.pdf!,page.href).toBeLessThanOrEqual(source.pdfEnd);
    expect(page.printed,page.href).toContain(chapter+'-'+(page.pdf!-source.pdfStart+1));
   }
  }
 });
 it('returns all moved components and opening panels to their installed state',()=>{
  for(const id of ['m50-engine-oil-and-filter','m50-spark-plug-replacement','e34-cabin-filter-replacement','e34-blower-motor','e34-blower-series-resistor','e34-heater-core'] as const){
   const job=assemblyProcedures[id],scene=assemblyScene({id,completed:job.steps.length});
   expect([...scene.offsets.values()].every(offset=>offset.every(value=>value===0)),id).toBe(true);
   expect(scene.openPanels.length,id).toBe(0);
  }
 });
 it('opens the oil housing and releases coils before removing their service parts',()=>{
  const oil=assemblyProcedures['m50-engine-oil-and-filter'];
  expect(oil.steps[1].move?.some(([id])=>id==='m50:oil-filter-bolt')).toBe(true);
  expect(oil.steps[2].move?.some(([id])=>id==='m50:oil-filter-cover')).toBe(true);
  expect(oil.steps.flatMap(step=>step.move??[]).some(([id])=>id==='m50:oil-filter-housing')).toBe(false);
  const plugs=assemblyProcedures['m50-spark-plug-replacement'];
  expect(plugs.steps[3].move?.filter(([id])=>/^m50:ignition-coil:/.test(id))).toHaveLength(6);
  expect(plugs.steps[4].move?.filter(([id])=>/^m50:spark-plug:/.test(id))).toHaveLength(6);
  expect(oil.steps[5].description).toMatch(/22 Nm for the M8/);
 });
 it('uses E34 glovebox clamps and IHKR III access without opening the refrigerant circuit',()=>{
  const filter=assemblyProcedures['e34-cabin-filter-replacement'];
  expect(filter.steps[1].description).toMatch(/pivot clamps/);
  expect(filter.steps[3].focus.filter(id=>id.includes('duct-screw-'))).toHaveLength(2);
  const blower=assemblyProcedures['e34-blower-motor'];
  expect(blower.steps[2].focus.filter(id=>id.includes('cowl-screw-'))).toHaveLength(6);
  const core=assemblyProcedures['e34-heater-core'];
  expect(core.steps.flatMap(step=>step.move??[]).some(([id])=>id.includes('evaporator'))).toBe(false);
  expect(core.steps[4].description).toMatch(/do not add it to IHKR III/);
  expect(core.steps[8].description).toMatch(/verified specification supplied/);
  expect(assemblyProcedures['e34-blower-series-resistor'].before).toMatch(/IHKR III/);
 });
});

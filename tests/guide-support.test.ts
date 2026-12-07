import {describe,it,expect} from 'vitest';
import {manualGuides} from '../src/data/manual';
import {guideSourcePages,guideManualLinks,manualPageLocator,guideVisualType} from '../src/domain/guide-support';
import {guidesForSeries} from '../src/repair/library';
describe('guide source and coverage presentation',()=>{
 it('shows step-specific and online factory sources when a guide has no numbered PDF pages',()=>{
  for(const series of ['e30','e34','e36'] as const)for(const guide of guidesForSeries(series)){
   const links=guideManualLinks(guide);
   expect(new Set(links.map(link=>link.href)).size).toBe(links.length);
   for(const step of guide.jobSupport?.steps??[])if(step.source.href)expect(links.some(link=>link.href===step.source.href),guide.slug).toBe(true);
   for(const link of links)expect(link.title.trim(),guide.slug).not.toBe('');
  }
  const guide=guidesForSeries('e36').find(guide=>guide.slug==='e36-center-bearing')!;
  expect(guide.source.pdfPages).toEqual([]);expect(guideManualLinks(guide).length).toBeGreaterThan(1);
 });
 it('resolves every cited PDF page to a real printed-page locator without inventing step citations',()=>{
  for(const guide of manualGuides)for(const page of guideSourcePages(guide)){
   expect(page.printed,guide.slug+' PDF '+page.pdf).not.toBeNull();expect(page.href).toEqual(page.pdf===5?'/resources#evidence':expect.stringContaining('?pdf='+page.pdf));
  }
 });
 it('keeps planning, inspection and image coverage separate from replacement instructions',()=>{
  expect(manualGuides.filter(g=>g.track).every(g=>g.kind==='planning')).toBe(true);
  expect(guideVisualType('m50-spark-plug-replacement')).toBe('none');
  expect(guideVisualType('m50-water-pump-job-planning')).toBe('source-linked-diagram');
 });
 it('rejects a missing, malformed or out-of-chapter page instead of redirecting to an unrelated reference',()=>{
  const chapter={id:'260',pdfStart:261,pdfEnd:268};
  expect(manualPageLocator(chapter,'267')).toEqual({pdf:267,printed:'260-7'});
  for(const page of [undefined,'999','12.5','-1','abc','269'])expect(manualPageLocator(chapter,page)).toBeNull();
 });
});

import { referenceSections } from '../../src/data/quick-reference';
import { manualChapters } from '../../src/data/manual';
import { articles } from '../../src/data/catalog';
import { editorials, editorialHref } from '../../src/community/content';
import { guidesForSeries, repairTopicsFor } from '../../src/repair/library';
import { seriesDefinitions, seriesHomeHref, seriesHref, seriesIds } from '../../src/series/registry';
import { seriesAvailable } from '../../src/series/availability';
import { e30ManualGroups } from '../../src/series/e30-factory-index';
import { recognitionFeaturesEnabled,commercialFeaturesEnabled } from '../../src/site/site-use';
export function GET() {
  const origin='https://e34lore.com';
  const paths=new Set(['/', '/vehicles', '/help', '/library', '/roadmap', '/support', '/terms', '/privacy', '/copyright', '/community/specialists', '/builds', '/app', '/community', '/community/cars', '/community/garages', '/community/topics', '/community/issues', '/community/policies', '/partnerships', '/sponsors', ...editorials.map(item=>editorialHref(item.slug)), ...articles.map(item=>'/articles/'+item.slug)]);
  if (!commercialFeaturesEnabled&&!recognitionFeaturesEnabled) paths.delete('/sponsors');
  for(const series of seriesIds.filter(seriesAvailable)) {
    paths.add(seriesHomeHref(series));
    for(const path of ['/encyclopedia','/repairs','/parts/catalog','/parts/interchange','/workshop','/manual','/quick-reference','/electrical','/resources'])paths.add(seriesHref(path,series));
    for(const item of referenceSections)paths.add(seriesHref('/quick-reference/'+item.id,series));
    const chapters=series==='e34'?[...manualChapters.map(item=>item.id),'EWD','INDEX']:series==='e30'?[...e30ManualGroups.map(item=>item.id),'EWD']:['EWD','repair','catalog'];
    for(const chapter of chapters)paths.add(seriesHref('/manual/'+chapter,series));
    for(const model of seriesDefinitions[series].models)paths.add(seriesHref('/models/'+encodeURIComponent(model.id),series));
    for(const guide of guidesForSeries(series))paths.add(seriesHref('/guides/'+guide.slug,series));
    for(const job of repairTopicsFor(series))paths.add(seriesHref('/repairs/'+job.id,series));
  }
  return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...paths].map(path=>'<url><loc>'+origin+path+'</loc></url>').join('')+'</urlset>',{headers:{'Content-Type':'application/xml; charset=utf-8'}});
}

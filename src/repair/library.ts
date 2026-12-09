import { e30Guides, e30RepairJobs } from '../series/e30-repairs';
import { e30FactoryJobs, type FactoryJob } from '../series/e30-factory-jobs';
import type { Series } from '../series/registry';
import { manualChapters, manualGuides, type ManualGuide } from '../data/manual';
import { manualJobs } from '../data/manual-jobs';
import { chapterSystems } from '../data/manual-navigation';
import { searchRepairReferences } from '../domain/repair-search';
import e36Sources from '../series/e36-repair-sources.json';
import e36FactoryJobs from '../series/e36-factory-jobs.json';
import {e36Guides} from '../series/e36-repairs';
import {e36CompactMaintenanceGuides} from '../series/e36-compact-maintenance';
import {assemblyProcedures} from '../digital-twin/public/assembly-service';
import {assemblyWalkthroughs} from './assembly-walkthroughs';
import {repairRelationshipQuery} from '../domain/search';

export type RepairTopic = {
  id: string;
  title: string;
  systems: string[];
  engines: string[];
  guide?: string;
  series?: Series;
  factory?: FactoryJob;
  manual?: { chapter: string; page: number; pdfPage: number; anchor: string };
  reference?: {title:string;href:string};
};

const guideLibraries = Object.fromEntries((['e30','e34','e36'] as const).map(series=>[
  series,assemblyWalkthroughs(series,{e30:e30Guides,e34:manualGuides,e36:[...e36Guides,...e36CompactMaintenanceGuides]}[series],Object.values(assemblyProcedures)),
])) as Record<Series,ManualGuide[]>;

function namedEngines(title: string): string[] {
  return [...new Set(title.match(/\b(?:M20|M30|M50TU|M50|M60)\b/g) || [])];
}
const manualTopics: RepairTopic[] = manualChapters.flatMap(chapter => manualJobs(chapter.id).map(job => ({
  id: chapter.id + '-' + job.anchor,
  title: job.title,
  systems: chapterSystems(chapter.id),
  engines: namedEngines(job.title),
  guide: job.guide,
  manual: { chapter: chapter.id, page: job.page, pdfPage: chapter.pdfStart + job.page - 1, anchor: job.anchor },
})));
const nativeTopics: RepairTopic[] = guideLibraries.e34.map(g => ({
  id: g.slug, title: g.title, systems: [g.system], engines: g.engines, guide: g.slug,
}));
/** All contents locators remain addressable; a source locator is never counted as a complete authored procedure. */
export const repairTopics:RepairTopic[] = [...manualTopics, ...nativeTopics.filter(g => !manualTopics.some(t => t.guide === g.guide))];
const e30Jobs = new Map(e30RepairJobs.map(job => [job.id, {
  ...job, systems: [...job.systems] as string[], engines: [...job.engines] as string[],
}] as [string, {id:string;title:string;systems:string[];engines:string[]}]));
for (const job of e30FactoryJobs) if (!e30Jobs.has(job.id)) e30Jobs.set(job.id, job);
for (const guide of guideLibraries.e30) {
  if (guide.slug === 'e30-cold-cooling-inspection' || e30Jobs.has(guide.slug)) continue;
  e30Jobs.set(guide.slug, {id:guide.slug,title:guide.title,systems:[guide.system],engines:guide.engines});
}
const e30Topics: RepairTopic[] = [...e30Jobs.values()].map(job => ({
  ...job, series: 'e30', factory: e30FactoryJobs.find(source => source.id === job.id),
  guide: job.id === 'e30-cooling-system' ? 'e30-cold-cooling-inspection' : guideLibraries.e30.find(guide => guide.slug === job.id)?.slug,
}));
const e36SourceTopics=[...e36Sources,...e36FactoryJobs];
const e36Topics: RepairTopic[]=[
  ...e36SourceTopics.map(topic=>({...topic,series:'e36' as const,guide:guideLibraries.e36.find(guide=>guide.slug===topic.id)?.slug})),
  ...guideLibraries.e36.filter(guide=>!e36SourceTopics.some(topic=>topic.id===guide.slug)).map(guide=>({id:guide.slug,title:guide.title,systems:[guide.system],engines:guide.engines,series:'e36' as const,guide:guide.slug,reference:guide.evidence?.[0]&&{title:guide.evidence[0].label,href:guide.evidence[0].href}})),
];
for(const [series,topics]of [['e30',e30Topics],['e34',repairTopics],['e36',e36Topics]] as const){
 for(const job of Object.values(assemblyProcedures)){
  if(!job.modelId.startsWith(series+'-')||!job.topic)continue;
  const existing=topics.find(topic=>topic.id===job.topic);
  if(existing){if(job.side!=='right'||!existing.guide)existing.guide=job.guide;if(!existing.reference&&!existing.manual&&!existing.factory)existing.reference=job.manuals[0];continue;}
  const scope=job.scope.replace('system:','');
  const system=/brak/.test(scope)?'brakes':/suspension|steering/.test(scope)?'suspension':/cooling/.test(scope)?'cooling':'drivetrain';
  topics.push({id:job.topic,title:job.title,systems:[system],engines:[...(job.engines??[job.modelId==='e36-318ti-compact-manual'?'M42':series==='e30'?'M20':'M50TU'])],series,guide:job.guide,reference:job.manuals[0]});
 }
}
const topicLibraries = { e34: repairTopics, e30: e30Topics, e36: e36Topics } satisfies Record<Series, RepairTopic[]>;
export const repairTopicsFor = (series: Series) => topicLibraries[series] ?? [];
export const guidesForSeries = (series: Series) => guideLibraries[series] ?? [];
export function guidesForReference(series:Series,referenceId:string){
 const guides=guidesForSeries(series).filter(guide=>!guide.referenceIds?.length||guide.referenceIds.includes(referenceId));
 if(series!=='e36')return guides;
 return guides.filter(guide=>guide.slug.startsWith('e36-compact-')===(referenceId==='e36-318ti-compact-manual'));
}
export function repairTopic(id: string | null | undefined, series?: Series) {
  const match = [...repairTopics, ...nativeTopics, ...e30Topics, ...e36Topics].find(t => t.id === id);
  return !series || (match?.series ?? 'e34') === series ? match : undefined;
}
export function topicForGuide(id: string) {
  return manualTopics.find(t => t.guide === id) || nativeTopics.find(t => t.guide === id) || e30Topics.find(t => t.guide === id) || e36Topics.find(t=>t.guide===id);
}
export function topicGuide(topic: RepairTopic) { return guidesForSeries(topic.series ?? 'e34').find(g => g.slug === topic.guide); }
export function manualTopicHref(topic: RepairTopic) {
  return topic.manual ? `/manual/${topic.manual.chapter}?pdf=${topic.manual.pdfPage}#${topic.manual.anchor}` : '';
}
export function browseRepairTopics({ query = '', system = '', engine = '', planning = false, track = '', series = 'e34' as Series,referenceId='' } = {}) {
  query=repairRelationshipQuery(query)?.term??query;
  const term = query.trim().toLowerCase();
  const seenGuides=new Set<string>();
  const matches = term && series === 'e34' ? searchRepairReferences(query, engine, system) : null;
  return repairTopicsFor(series).filter(topic => {
    if(series==='e36'&&referenceId&&topic.id.startsWith('e36-compact-')!==(referenceId==='e36-318ti-compact-manual'))return false;
    if (series !== 'e34' && term && ![topic.title, ...topic.engines, ...topic.systems].join(' ').toLowerCase().includes(term)) return false;
    const guide = topicGuide(topic);
    if(referenceId&&guide?.referenceIds?.length&&!guide.referenceIds.includes(referenceId))return false;
    // Keep standalone swap/modification plans out of the repair-job list.
    if (planning !== (!topic.manual && !topic.factory && !!guide && ['planning', 'reference'].includes(guide.kind))) return false;
    if (planning && track && guide?.track !== track) return false;
    if (system && !topic.systems.includes(system)) return false;
    if (engine && topic.engines.length && !topic.engines.includes(engine)) return false;
    const included=!matches || (!topic.manual&&!topic.factory&&[topic.title,...topic.engines,...topic.systems].join(' ').toLowerCase().includes(term)) || matches.some(m => (m.kind === 'Manual job' && m.id === topic.id) || (m.kind === 'Guide' && m.id === topic.guide) || (m.kind === 'Source' && m.id === query.trim() && topic.manual?.chapter === m.id));
    if(!included||!topic.manual&&!topic.factory&&topic.guide&&seenGuides.has(topic.guide))return false;
    if(topic.guide)seenGuides.add(topic.guide);return true;
  }).sort((a, b) => {
    if (matches) {
      const rank = (t: RepairTopic) => matches.findIndex(m => m.id === t.id || m.id === t.guide);
      return rank(a) - rank(b);
    }
    return a.title.localeCompare(b.title, 'en', { numeric: true });
  });
}

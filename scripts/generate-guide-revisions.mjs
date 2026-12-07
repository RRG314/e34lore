import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"import {guidesForSeries} from './src/repair/library.ts'; import {systems} from './src/data/catalog.ts'; export {guideSourcePages} from './src/domain/guide-support.ts'; export const guideSystems=systems.map(system=>system.id); export const guides=['e30','e34','e36'].flatMap(series=>guidesForSeries(series));",resolveDir:new URL('..',import.meta.url).pathname},bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const {guides,guideSystems,guideSourcePages}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
for(const guide of guides.filter(g=>g.slug.startsWith('e36-')))if(!guideSystems.includes(guide.system))throw Error('Unknown guide component: '+guide.slug+' / '+guide.system);
const revisions = guides.map((g) => ({
  guide: g.slug,
  revision: createHash("sha256")
    .update(JSON.stringify(g))
    .digest("hex")
    .slice(0, 24),
  title: g.title,
  steps: g.steps.map((s) => s.title),
}));
writeFileSync(
  new URL("../src/data/guide-revisions.json", import.meta.url),
  JSON.stringify(revisions, null, 2) + "\n",
);
const q = (x) => "'" + String(x).replaceAll("'", "''") + "'";
const writtenGuides=guides.filter(g=>g.jobSupport?.sourceSha256);
const registrations=writtenGuides.map(g=>
  'insert into public.sources(id,title,publisher,url,rights,coverage,review_status) values('+[
    q(g.source.id),q(g.source.title),q(g.source.id==='bentley-e34-upload'||g.source.title.startsWith('Bentley')?'Bentley Publishers; E34 Lore guide':'BMW service information; E34 Lore guide'),q(g.evidence?.[0]?.href??guideSourcePages(g)[0]?.href??'/resources#evidence'),
    q('Original guide text; cited manuals and catalog artwork retain their respective rights.'),
    q(JSON.stringify({application:g.applicability,section:g.source.section,source_sha256:g.jobSupport.sourceSha256}))+'::jsonb',q('source-checked'),
  ].join(',')+') on conflict(id) do nothing;\n'+
  'insert into public.guides(id,component_id,title,source_id,source_locator,engines,review_status,content) values('+[
    q(g.slug),q(g.system),q(g.title),q(g.source.id),q(g.source.section),'array['+g.engines.map(q).join(',')+']',q(g.reviewStatus),"'{}'::jsonb",
  ].join(',')+') on conflict(id) do update set component_id=excluded.component_id,title=excluded.title,source_id=excluded.source_id,source_locator=excluded.source_locator,engines=excluded.engines,review_status=excluded.review_status where guides.source_id=excluded.source_id or guides.source_id in (\'bentley-e34-upload\',\'e30-factory-repair-upload\');\n',
).join('');
writeFileSync(
  new URL("../database/guide-revision-index.sql", import.meta.url),
  "-- Immutable guide/step identities generated from the reviewed application content.\n" + registrations + "insert into public.guide_step_index(guide_id,revision,step_number,title) values\n" +
    revisions
      .flatMap((g) =>
        g.steps.map(
          (s, i) => `(${q(g.guide)},${q(g.revision)},${i + 1},${q(s)})`,
        ),
      )
      .join(",\n") +
    "\non conflict do nothing;\n",
);
writeFileSync(
  new URL("../database/guide-revision-archive.sql", import.meta.url),
  "-- Full original editorial snapshots; draft status is preserved.\ninsert into public.guide_revision_archive(guide_id,revision,content) values\n" +
    guides
      .map(
        (g, i) =>
          `(${q(g.slug)},${q(revisions[i].revision)},${q(JSON.stringify(g))}::jsonb)`,
      )
      .join(",\n") +
    "\non conflict do nothing;\n"+
    "update public.guides g set content=a.content from public.guide_revision_archive a join (values\n"+
    revisions.map(g=>`(${q(g.guide)},${q(g.revision)})`).join(',\n')+
    ") current_docs(guide_id,revision) on a.guide_id=current_docs.guide_id and a.revision=current_docs.revision where g.id=a.guide_id and g.source_id=a.content#>>'{source,id}';\n",
);
console.log(`Registered ${revisions.length} guide revisions`);

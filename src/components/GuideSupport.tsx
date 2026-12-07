'use client';
import type {ManualGuide} from '../data/manual';
import {guideKindLabels,guideSourcePages,guideManualLinks,guideVisualType} from '../domain/guide-support';
import {DocumentLink} from './DocumentLink';
import {RepairSpecCard} from '../servicing/RepairSpecCard';
import {specsForGuide,specsForSelection} from '../servicing/repair-specs';
import type {ComponentContext} from '../servicing/context';
import type {Journey} from '../domain/repair-journey';
import type {Series} from '../series/registry';
export function GuideSupport({guide,series,archived=false,component,navigation,specsShown=false,coveredTools=[]}:{
 guide:ManualGuide; series:Series; archived?:boolean; component?:Partial<ComponentContext>; navigation?:Journey; specsShown?:boolean;coveredTools?:readonly string[];
}){
 const pages=guideSourcePages(guide),links=guideManualLinks(guide),visual=guideVisualType(guide.slug);
 const jobs=archived||specsShown ? [] : specsForSelection(specsForGuide(series,guide.slug),series,component);
 const listedTools=new Set([...coveredTools,...jobs.flatMap(job=>job.tools??[])]);
 const tools=guide.tools.filter(tool=>!listedTools.has(tool));
 return <>{jobs.map(job=><RepairSpecCard key={job.id} job={job} entry="guide" component={component} navigation={navigation}/>)}
 <section className="guide-job-brief" aria-label="Job scope and references">
  <div><span className="eyebrow">{guideKindLabels[guide.kind]}</span><h2>Before you start</h2>
   <p>{guide.applicability}</p>
   <dl><dt>{guide.kind==='planning'?'Planning time':'Estimated time'}</dt><dd>{guide.duration}<small>{guide.durationBasis}</small></dd><dt>Review</dt><dd>{guide.sourceChecked?'Source-based draft · technical review pending':'Source checking incomplete'}</dd></dl>
   {guide.kind==='planning'&&<p className="guide-coverage-note">This is a planning checklist. Complete installation instructions and verified specifications for your exact setup are still required.</p>}
   {guide.kind==='inspection'&&<p className="guide-coverage-note">This inspection helps decide the next action. It does not include the resulting repair.</p>}
  </div>
  <div>{tools.length?<><h3>{listedTools.size?'Additional tools & supplies':'Tools & supplies'}</h3><ul>{tools.map(tool=><li key={tool}>{tool}</li>)}</ul></>:!guide.tools.length&&!listedTools.size?<p>Check the cited procedure for its required tools.</p>:null}
   {!!guide.jobSupport?.requiredParts.length && <><h3>Required parts</h3><ul>{guide.jobSupport.requiredParts.map(part=><li key={part}>{part}</li>)}</ul></>}
   {!!guide.jobSupport?.conditionalParts.length && <details><summary>Parts to inspect or match separately</summary><ul>{guide.jobSupport.conditionalParts.map(part=><li key={part}>{part}</li>)}</ul></details>}
   {!!guide.jobSupport?.stopConditions.length && <><h3>Stop the job if</h3><ul>{guide.jobSupport.stopConditions.map(condition=><li key={condition}>{condition}</li>)}</ul></>}
   {!!links.length&&<><h3>Manual references</h3><div className="guide-page-links">{links.map(link=><DocumentLink key={link.href} href={link.href}>{link.title}{!!link.pdf&&<small>PDF {link.pdf}</small>}</DocumentLink>)}</div></>}
   {pages.filter(page=>!page.href).map(page=><p className="small muted" key={page.pdf}>PDF {page.pdf} · locator unavailable</p>)}
   {!!pages.length&&<p className="small muted">Use these page numbers in your copy of the manual.</p>}
   <p className="guide-coverage-note">{visual==='none'?'Process pictures are not indexed for this guide. Use the cited manual’s figures alongside the steps.':visual==='reference-photos'?'Engine-family photos are provided for orientation. A photographed step sequence is not available.':visual==='source-linked-diagram'?'The original assembly diagram is linked below. A copy and a photographed step sequence are not displayed here.':'A bulb-orientation diagram is provided. A photographed step sequence is not available.'}</p>
  </div>
 </section></>;
}

import assert from 'node:assert/strict';

/** Bind the same written guides and source links used by the repair workspace. */
export function bindReferenceServiceGuides(model,{series,guides,assemblyProcedures,assemblyCatalogParts,specsForNode}){
 assert(model.id.startsWith(series+'-'),'Guide generation does not match the model');
 const byId=new Map(guides.map(guide=>[guide.slug,guide]));
 const jobs=Object.values(assemblyProcedures).filter(job=>job.modelId===model.id).map(job=>({job,parts:new Set(assemblyCatalogParts(job))}));
 for(const node of model.nodes){
  const binding=model.catalog.bindings[node.id];
  const related=jobs.filter(row=>row.parts.has(node.id)).map(row=>row.job);
  const specs=specsForNode(series,node.id,model.id).filter(spec=>!spec.modelReferenceId||spec.modelReferenceId===model.id);
  node.guideIds=[...new Set([...(node.guideIds??[]),...(binding?.guideIds??[]),...related.map(job=>job.guide??job.topic),...specs.map(spec=>spec.guide)])].filter(id=>byId.has(id));
  if(!binding)continue;
  binding.guideIds=node.guideIds;
  const manual=[];
  const add=(source,id)=>{if(source)manual.push({chapter:'BMW',page:0,pdf:0,printed:byId.get(id)?.source.section??source.title??source.label,title:source.title??source.label,href:source.href,guides:byId.has(id)?[id]:[]});};
  for(const job of related){
   const full=id=>id.includes(':')?id:job.prefix+id;
   for(const step of job.steps){
    const parts=[...step.focus,...(step.access??[]),...(step.move??[]).map(([id])=>id),...(step.pivot?.parts??[])];
    if(parts.some(id=>full(id)===node.id))add(step.manual,job.guide??job.topic);
   }
   add(job.manuals[0],job.guide??job.topic);
  }
  for(const spec of specs){add(spec.manual,spec.guide);for(const value of spec.specs??[])add(value.source,spec.guide);}
  for(const id of node.guideIds)if(!manual.some(link=>link.guides.includes(id))){
   const guide=byId.get(id),first=guide.jobSupport?.steps[0]?.source;
   if(first?.href)add({label:first.printed,href:first.href},id);
   else add(guide.evidence?.[0],id);
  }
  // Keep component-specific references; full guide evidence stays with the written procedure.
  const original=binding.manual.filter(source=>!source.guides?.length
   && !(model.id==='e36-318ti-compact-manual'&&source.title==='Body and Frame · Air Bag(s) Arming and Disarming')).map(source=>
   /^https:\/\//.test(source.href)&&!source.href.includes('.pdf')&&source.page===1&&source.pdf===1?{...source,page:0,pdf:0}:source);
  const byUrl=new Map();
  for(const source of [...manual,...original]){
   const previous=byUrl.get(source.href);
   byUrl.set(source.href,previous?{...previous,guides:[...new Set([...previous.guides,...source.guides])]}:source);
  }
  binding.manual=[...byUrl.values()];
 }
 model.catalog.guides=Object.fromEntries(guides.map(guide=>[guide.slug,{title:guide.title,kind:guide.kind,status:guide.reviewStatus,sourceChecked:guide.sourceChecked}]));
}

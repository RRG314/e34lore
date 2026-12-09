'use client';
import {DocumentLink} from '../components/DocumentLink';
import {componentGuideHref, type ComponentContext} from '../servicing/context';
import type {Journey} from '../domain/repair-journey';
import type {AssemblyProcedure} from '../digital-twin/public/assembly-service';
import {guidedRepairHref} from '../digital-twin/public/assembly-links';
import {repairRelationshipIndex, type ComponentRepairRelation, type RepairRelationRole} from './relationships';

const labels: Record<RepairRelationRole,string> = {
  service:'Service link',access:'Access step',reference:'Shown for reference',remove:'Removal',
  disconnect:'Disconnection',reposition:'Move aside',inspect:'Inspection',replace:'Replacement',
  install:'Installation',reassemble:'Reassembly',open:'Opening',
};
const groups = [
  {id:'service',title:'Service procedures'},
  {id:'access',title:'Access for other repairs'},
  {id:'reference',title:'Other procedures showing this part'},
] as const;
const groupFor=(relation:ComponentRepairRelation)=>relation.roles.includes('service')?'service':
  relation.roles.some(role=>!['reference','inspect'].includes(role))?'access':'reference';

export function ComponentRepairs({referenceId,revision,nodeIds,available,component,navigation={},onStart}:{
  referenceId:string;revision:number;nodeIds:readonly string[];available:readonly AssemblyProcedure[];
  component:Partial<ComponentContext>;navigation?:Journey;onStart?:(job:AssemblyProcedure)=>void;
}) {
  const relations=repairRelationshipIndex.find(referenceId,revision,nodeIds);
  const enabled=new Set(available.map(job=>job.id));
  const context={...component,referenceId,modelRevision:revision};
  return <section className="component-repairs" aria-label="Repairs involving this part">
    <h3>Repairs involving this part</h3>
    {!relations.length&&<p>No guided repair is linked to this part yet. Its catalog and manual references are still available.</p>}
    {groups.map(group=>{
      const matches=relations.filter(relation=>groupFor(relation)===group.id);
      if(!matches.length)return null;
      return <div key={group.id}>
        <h4>{group.title}</h4>
        {matches.map(({procedure:job,steps})=><details key={job.id}>
          <summary>{job.title}{job.side?' · '+job.side+' side':''}</summary>
          {enabled.has(job.id)&&(onStart?<button type="button" className="button outline" onClick={()=>onStart(job)}>Open 3D repair</button>:
            <DocumentLink className="button outline" href={guidedRepairHref(job,revision,navigation,context)}>Open 3D repair</DocumentLink>)}
          {job.guide&&<DocumentLink className="reference-related-guide" href={componentGuideHref(job.guide,context,navigation)}>Read the procedure</DocumentLink>}
          {group.id==='reference'&&<p className="small">This part is shown in the procedure; that does not mean it must be removed.</p>}
          <ol className="component-repair-steps">
            {steps.map(step=><li key={step.number+':'+step.role}>
              <strong>{labels[step.role]}{step.requirement?' · '+step.requirement:''}</strong>
              <p>{job.guide?<DocumentLink href={componentGuideHref(job.guide,context,navigation,{step:step.number})}>Step {step.number}: {step.action}</DocumentLink>:<>Step {step.number}: {step.action}</>}</p>
              {step.condition&&<p>{step.condition}</p>}
              {step.tools&&<p className="small">Tools: {step.tools}</p>}
              <DocumentLink className="small" href={step.source.href}>{step.source.title}</DocumentLink>
            </li>)}
          </ol>
        </details>)}
      </div>;
    })}
  </section>;
}

import type {ManualGuide} from '../data/manual';
import type {RepairSource,RepairSpecs} from '../servicing/repair-specs';

export type SourcedStep={title:string;body:string;check:string;source:RepairSource;tools?:string[]};
export type SourcedJob={
  id:string;system:string;level:ManualGuide['level'];kind?:ManualGuide['kind'];
  duration:string;summary:string;sha256:string;requiredParts:string[];
  cautions:string[];steps:SourcedStep[];
  engines?:string[];sourceTitle?:string;reviewedOn?:string;
};

export function sourcedGuide(job:SourcedJob,spec:RepairSpecs):ManualGuide {
  const sources=[spec.manual,...(spec.compare??[])];
  return {
    slug:job.id,title:spec.title,system:job.system,engines:job.engines??['M50TU'],level:job.level,
    kind:job.kind??'replacement',reviewStatus:'draft',sourceChecked:true,
    summary:job.summary,duration:job.duration,
    durationBasis:'Planning estimate for the stated job. Access, seized hardware and additional faults can extend the work.',
    applicability:spec.scope,
    source:{id:job.id+'-bmw',title:job.sourceTitle??'BMW E36 M50TU service information',section:spec.manual.label,pdfPages:[]},
    evidence:sources.map(source=>({label:source.label,href:source.href})),
    tools:[...(spec.tools??[])],cautions:job.cautions,
    jobSupport:{reviewedOn:job.reviewedOn??'2026-12-02',sourceSha256:job.sha256,
      requiredParts:job.requiredParts,conditionalParts:[],
      stopConditions:['The fitted equipment differs from the stated application.','A safety support, sealing surface, thread or electrical connector is damaged.'],
      additionalSources:sources.map(source=>({title:source.label,url:source.href})),
      steps:job.steps.map((step,index)=>({number:index+1,tools:step.tools??[],source:{printed:step.source.label,href:step.source.href}})),
    },
    steps:job.steps.map(({title,body,check})=>({title,body,check})),
  };
}

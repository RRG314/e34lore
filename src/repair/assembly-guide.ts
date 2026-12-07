import type {ManualGuide} from '../data/manual';
import type {AssemblyProcedure} from '../digital-twin/public/assembly-service';

export type AssemblyGuideDetails={
 title:string;system:string;level:ManualGuide['level'];duration:string;summary:string;
 sha256:string;cautions:string[];checks:string[];reviewedOn?:string;
};

/** Written and animated instructions use the same sequence and source links. */
export function guideFromAssembly(job:AssemblyProcedure,detail:AssemblyGuideDetails):ManualGuide{
 if(!job.topic||!job.before||!job.manuals.length||detail.checks.length!==job.steps.length)throw Error('Incomplete repair guide: '+job.id);
 return {
  slug:job.topic,title:detail.title,system:detail.system,engines:['M50TU'],level:detail.level,kind:'replacement',reviewStatus:'draft',sourceChecked:true,
  summary:detail.summary,duration:detail.duration,durationBasis:'Planning estimate for a sound, unmodified car with safe access. Cooling time, seized fasteners and additional repairs can extend the job.',applicability:job.before,
  source:{id:job.topic+'-bmw-1995',title:'BMW 1995 325is · M50TU factory service information',section:job.manuals[0].title,pdfPages:[]},
  evidence:job.manuals.map(link=>({label:link.title,href:link.href})),tools:[...new Set(job.steps.flatMap(step=>step.tools?[step.tools]:[]))],cautions:detail.cautions,
  jobSupport:{reviewedOn:detail.reviewedOn??'2026-12-02',sourceSha256:detail.sha256,requiredParts:[...(job.supplies??[])],conditionalParts:[],stopConditions:['Installed parts differ from the stated configuration.','A required tool, fastener grade or specification cannot be confirmed.'],steps:job.steps.map((step,index)=>({number:index+1,tools:step.tools?[step.tools]:[],source:{printed:(step.manual??job.manuals[0]).title,href:(step.manual??job.manuals[0]).href}}))},
  steps:job.steps.map((step,index)=>({title:step.action,body:step.description,check:detail.checks[index]})),
 };
}

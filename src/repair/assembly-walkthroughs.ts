import type {ManualGuide} from '../data/manual';
import type {AssemblyProcedure} from '../digital-twin/public/assembly-service';
import type {Series} from '../series/registry';
import {e36CompactId} from '../series/e36-compact';
import {e36CompactEvidenceSha} from '../digital-twin/public/e36-compact-service';

const bmwE30='fa72b3321315a2f2a0f4df6d6879eae4ec7c639f8b0f6f41fd154adcb0a4f095';
const bentley='23032c541d08d764921449cb13751e77847abaeb720abb21e30401e22797322a';
const materials:Record<string,string[]>={
 'e34-sump':['A4S 310R strainer and outlet seal, pan gasket, specified new pan bolts and plug sealing rings.','ATF approved for the installed transmission tag.'],
 'e30-clutch':['Clutch disc, pressure plate and release bearing matched to the Getrag 260 installation.','Specified pressure-plate locking hardware; inspect the pilot bearing, fork pivot and guide sleeve.'],
 'e30-getrag':['Matched Getrag 260 seals, gaskets and specified locking hardware.','Bearing grades, circlips and selective parts chosen after the manual’s inspection and clearance checks.'],
};
function family(job:AssemblyProcedure){
 const scope=job.scope;
 if(/brakes|parking-brake/.test(job.id))return 'brakes';
 if(/strut|rear-shock|front-arms|rear-arm|rear-spring|tie-rods|stabilizer/.test(job.id))return 'suspension';
 if(/air-filter|air-cleaner|engine-oil|spark-plug|valve-cover/.test(job.id))return 'engine';
 if(/hvac/.test(scope))return 'climate';
 if(/level-control/.test(scope))return 'suspension';
 if(/roof|trim|interior/.test(scope))return 'body';
 return /brake/.test(scope)?'brakes':/suspension|steering/.test(scope)?'suspension':/cooling|engine-bay/.test(scope)?'cooling':/engine/.test(scope)?'engine':'drivetrain';
}
function parts(job:AssemblyProcedure):string[]{
 if(job.supplies?.length)return [...job.supplies];
 if(materials[job.id])return materials[job.id];
 if(/brakes/.test(job.id))return ['Matched pads and discs for the installed caliper; replace friction parts in axle sets.','Specified new locking hardware and damaged wear-sensor, boot or retaining parts identified during inspection.',...(/rear/.test(job.id)?['Matching parking-brake shoes, springs and retainers where replacement is required.']:[])];
 if(/strut/.test(job.id))return ['Spring, damper, mount, seats and pads matched to the inspected assembly.','Specified new locking nuts and damaged bump stop or protective tube.'];
 if(/front-arms/.test(job.id))return ['Correct-side control arm and thrust arm or bushings as required by the inspection.','Specified new locking hardware for every disturbed joint.'];
 if(/tie-rods|center-link/.test(job.id))return ['Tie-rod or centre-link components for the installed steering layout.','Specified new self-locking nuts and damaged boots or securing hardware.'];
 if(/cooling-fan/.test(job.id))return ['No mandatory replacement for inspection; match a failed fan, viscous coupling or shroud to the installed engine.'];
 return [];
}
function cautions(job:AssemblyProcedure){
 const warnings=['Match the installed assembly, fastener type and grade to the cited procedure before tightening.'];
 if(/strut|spring/.test(job.id))warnings.push('Support the suspension and unload the spring with the specified compressor before releasing its retaining hardware.');
 if(/brake/.test(job.id))warnings.push('Control brake dust, keep friction surfaces clean and support the caliper without loading its hose. Establish a firm pedal and correct parking-brake operation before driving.');
 if(/level-control/.test(job.scope))warnings.push('Hydraulic LAD retains pressure with the engine stopped. Discharge it at the regulator before opening a line. Use only the reservoir-marked fluid and never open a sealed pressure accumulator.');
 if(/fan|pump|thermostat/.test(job.id))warnings.push('Work with the engine stopped and cool. Keep hands clear of the fan and never open a hot pressurised cooling system.');
 if(/getrag|clutch|sump|shaft|bearing|differential|strut|spring|arm|tie|link/.test(job.id))warnings.push('Use rated supports at the specified lift points. Support each heavy assembly independently; a jack alone is insufficient.');
 if(/getrag/.test(job.id))warnings.push('Use the specified holding and press fixtures. Record selective parts and verify the manual’s end-play and bearing checks before closing the case.');
 return warnings;
}
function duration(job:AssemblyProcedure){
 if(/getrag/.test(job.id))return '1–2 workshop days';
 if(/air-cleaner|cooling-fan/.test(job.id))return '30–90 minutes';
 if(/clutch/.test(job.id))return '4–8 hours';
 if(/rear-arm|rear-wheel-bearing/.test(job.id))return '3–6 hours per side';
 if(/front-hub|halfshaft/.test(job.id))return '1–3 hours per side';
 if(/thermostat|sump|front-brakes/.test(job.id))return '1–3 hours';
 return '2–5 hours';
}

/** Each guided assembly supplies its written sequence and account progress identity. */
export function assemblyWalkthroughs(series:Series,base:readonly ManualGuide[],jobs:readonly AssemblyProcedure[]):ManualGuide[]{
 const result=new Map(base.map(guide=>[guide.slug,guide]));
 for(const job of jobs.filter(job=>job.modelId.startsWith(series+'-'))){
  const slug=job.guide??job.topic;if(!slug||!job.manuals.length)throw Error('Guided repair has no document identity: '+job.id);
  const prior=result.get(slug);
  if(prior&&prior.steps.length===job.steps.length&&prior.steps.every((step,i)=>step.title===job.steps[i].action))continue;
  const compact=job.modelId===e36CompactId;
  if(series==='e36'&&!compact)throw Error('E36 guided repair diverges from its written procedure: '+job.id);
  const touring=job.modelId.startsWith('e34-530i-touring-');
  const model=compact?'1995 E36 318ti Compact with M42 and Getrag S5D 250G':series==='e30'?'1991 E30 325i Coupe with M20 and Getrag 260':touring?'1995 E34 530i Touring with M60B30':'1995 E34 525i Sedan with M50TU and A4S 310R';
  const before=job.before??model+'. '+(job.side?'The model shows the '+job.side+' side. ':'')+'Match the installed parts and production version to the manual.';
  const sources=[...new Map([...job.manuals,...job.steps.flatMap(step=>step.manual?[step.manual]:[])].map(link=>[link.href,link])).values()];
  const sourceSha=compact?e36CompactEvidenceSha:series==='e34'||job.manuals[0].title.startsWith('Bentley')?bentley:bmwE30;
  const tools=[...new Set(job.steps.flatMap(step=>step.tools?[step.tools]:[]))];
  const g:ManualGuide={slug,title:job.title+(job.side?' · '+job.side+' side':''),system:family(job),engines:[...(job.engines??[compact?'M42':series==='e30'?'M20':'M50TU'])],
   ...(touring?{referenceIds:[...new Set(jobs.filter(candidate=>(candidate.guide??candidate.topic)===slug).map(candidate=>candidate.modelId))]}:{}),
   level:/air-cleaner/.test(job.id)?'Beginner':/getrag|clutch|bearing|strut|spring|arm|sls/.test(job.id)?'Advanced':'Intermediate',kind:'replacement',reviewStatus:'draft',sourceChecked:true,
   summary:'Remove and refit the illustrated '+job.title.toLowerCase()+'. '+job.completed,
   duration:duration(job),durationBasis:'Planning estimate for the stated assembly. Access, corrosion, inspection and additional repairs can extend the work.',applicability:before,
   source:{id:'guided-'+slug,title:job.manuals[0].title,section:job.manuals[0].title,pdfPages:[]},
   evidence:sources.map(link=>({label:link.title,href:link.href})),tools,cautions:cautions(job),
   jobSupport:{reviewedOn:'2026-12-04',sourceSha256:sourceSha,requiredParts:parts(job),conditionalParts:[],stopConditions:['The fitted hardware or procedure differs from the illustrated configuration.','A required support, tool, fastener specification or clearance cannot be confirmed.'],additionalSources:sources.map(link=>({title:link.title,url:link.href})),steps:job.steps.map((step,index)=>{const source=step.manual??job.manuals[0];return {number:index+1,tools:step.tools?[step.tools]:[],source:{printed:source.title,href:source.href}};})},
   steps:job.steps.map((step,index)=>({title:step.action,body:step.description,check:index===job.steps.length-1?job.completed:''})),
  };
  result.set(slug,g);
 }
 return [...result.values()];
}

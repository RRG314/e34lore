import type { ManualGuide } from '../data/manual';
import { e36Services } from '../digital-twin/public/e36-service';

const checkedSources={
  'e36-gearbox-oil':'9b89e9272372809e05f9dfbf1565b775c77c48a189d6ab662c2a8eb833195ebb',
  'e36-clutch':'e0a9f14c1ab8518fd8fe98da9a3450d2b50f2acd6b2e512a868164e4ddfbc41d',
  'e36-water-pump':'40df1fc9ce7e1443a2c67cc2a05bde20d499b7c1c502b9378d44bfbc6ec5a779',
};
export const e36Guides:ManualGuide[]=Object.values(e36Services).map(job=>({
  slug:job.topic,title:job.title,system:job.id==='e36-water-pump'?'cooling':'drivetrain',engines:['M50TU'],
  level:job.id==='e36-clutch'?'Advanced':'Intermediate',kind:'replacement',reviewStatus:'draft',sourceChecked:true,
  summary:job.id==='e36-clutch'?'Replace the 228 mm clutch and inspect its release mechanism with the gearbox removed.':job.id==='e36-water-pump'?'Remove the fan, belt and pulley to replace the M50TU water pump, then refill and bleed the cooling system.':'Drain and refill the S5D 250G using the gearbox label to select its oil.',
  duration:job.id==='e36-clutch'?'1–2 hours after gearbox removal':job.id==='e36-water-pump'?'1½–3 hours':'45–90 minutes',
  durationBasis:'Planning estimate for a sound, unmodified car with safe access. Cooling time, seized hardware and additional repairs can extend the job.',
  applicability:job.before,
  source:{id:job.id+'-bmw-1995',title:'BMW 1995 325is · M50TU factory service information',section:job.manuals[0].title,pdfPages:[]},
  evidence:job.manuals.map(link=>({label:link.title,href:link.href})),
  tools:[...new Set(job.steps.flatMap(step=>step.tools?[step.tools]:[]))],
  cautions:job.id==='e36-water-pump'?['Let the engine cool before opening the cooling system. Collect coolant and keep it away from children and animals.','Confirm the installed tensioner and driver before releasing the belt.','Stop if the fan contacts the shroud, coolant leaks or the engine overheats.']:job.id==='e36-clutch'?['Use the E36 transmission-removal procedure first; never let the gearbox hang on the input shaft.','Do not blow clutch dust with compressed air. Keep oil and grease off the friction faces.','Check M8 screw grade: 24 N·m for 8.8, 34 N·m for 10.9.']:['Never work beneath a car supported only by a jack. Keep the car level for the oil-level check.','Open the filler before draining. Check the actual gearbox oil label and plug drive.'],
  jobSupport:{reviewedOn:'2026-11-28',sourceSha256:checkedSources[job.id],requiredParts:[...job.supplies],conditionalParts:[],stopConditions:['Installed parts differ from the source configuration.','A required tool, bolt grade or specification cannot be confirmed.'],steps:job.steps.map((step,index)=>({number:index+1,tools:step.tools?[step.tools]:[],source:{printed:'BMW 1995 325is · '+(step.manual??job.manuals[0]).title,href:(step.manual??job.manuals[0]).href}}))},
  steps:job.steps.map(step=>({title:step.action,body:step.description,check:'Complete the checks described in this step before continuing.'})),
}));

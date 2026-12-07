import type { ManualGuide } from '../data/manual';
import { e36Services } from '../digital-twin/public/e36-service';
import { e36MaintenanceGuides } from './e36-maintenance-guides';
import { e36RoutineGuides } from './e36-routine-guides';
import { e36ClimateGuides } from './e36-climate';
import {guideFromAssembly} from '../repair/assembly-guide';
import {e36AxleGuideDetails} from '../digital-twin/public/e36-axle-service';
import {e36DrivelineGuideDetails} from '../digital-twin/public/e36-driveline-service';
import {e36GetragGuideDetails} from '../digital-twin/public/e36-getrag-service';

type GuideDetail={title:string;system:string;level:ManualGuide['level'];summary:string;duration:string;sha256:string;cautions:string[];checks:string[]};
const details:Record<string,GuideDetail>={
 'e36-gearbox-oil':{
  title:'Manual gearbox oil service',system:'drivetrain',level:'Intermediate',duration:'45–90 minutes',summary:'Drain and refill the S5D 250G using its identification label to select the oil.',
  sha256:'9b89e9272372809e05f9dfbf1565b775c77c48a189d6ab662c2a8eb833195ebb',
  cautions:['Support the car level on rated stands or a lift. Keep clear of the hot exhaust.','Open the filler before draining. Confirm the oil label and installed plug drive.'],
  checks:['Gearbox identification, oil specification and level support confirmed.','Filler opens before oil is drained.','Oil inspected for metal or water contamination.','Correct drain plug seated and tightened.','Oil reaches the lower edge of the filler on a level car.','Both plugs tightened and the case dry.'],
 },
 'e36-clutch':{
  title:'Clutch and release mechanism',system:'drivetrain',level:'Advanced',duration:'1–2 hours after gearbox removal',summary:'Replace the 228 mm clutch and inspect its release mechanism with the gearbox removed.',
  sha256:'e0a9f14c1ab8518fd8fe98da9a3450d2b50f2acd6b2e512a868164e4ddfbc41d',
  cautions:['Use the E36 transmission-removal procedure first; never let the gearbox hang on its input shaft.','Do not blow clutch dust with compressed air. Keep lubricant off friction faces.','Confirm M8 screw grade: 24 N·m for 8.8, 34 N·m for 10.9.'],
  checks:['Gearbox removed and supported; flywheel locked.','Cover unloaded evenly without dropping the disc.','Disc supported and orientation recorded.','Lining depth, splines, flywheel and pilot bearing inspected.','Bearing and guide inspected.','Fork, spring and pivot inspected without spreading clutch dust.','Fork clipped and bearing seated; friction faces dry.','Disc centred with BMW 21 2 130 in the correct orientation.','Cover seated and screws drawn down crosswise.','Every screw tightened for its actual grade.','Release mechanism restored; complete transmission installation checks.'],
 },
 'e36-water-pump':{
  title:'M50TU water-pump replacement',system:'cooling',level:'Intermediate',duration:'1½–3 hours',summary:'Remove the fan, belt and pulley, replace the pump and seal, then refill and bleed the cooling system.',
  sha256:'40df1fc9ce7e1443a2c67cc2a05bde20d499b7c1c502b9378d44bfbc6ec5a779',
  cautions:['Let the engine cool before opening the cooling system. Collect coolant and keep it away from children and animals.','Confirm the installed tensioner and driver before releasing the belt.','Stop if the fan touches the shroud, coolant leaks or temperature rises abnormally.'],
  checks:['Engine cold and coolant collected safely.','Left-hand coupling thread released with the pulley held.','Shroud and retainers clear of fins and hoses.','Belt routing recorded and pulley screws retained.','All four pump nuts removed.','Pump released evenly without prying on the seal face.','Bore clean and replacement O-ring undamaged.','Pump seated squarely and M6 mountings at 10 N·m.','Pulley screws at 10 N·m and belt ribs seated.','Shroud secured and fan coupling at 40 N·m.','System bled; temperature and leaks checked.','Tools removed, cold level checked and hood latched.'],
 },
 'e36-front-brakes':{
  title:'Front brake pads and discs',system:'brakes',level:'Intermediate',duration:'1½–3 hours per axle',summary:'Replace the front pads and 286×22 mm discs, inspect the guides and refit the calipers with the hydraulic lines connected.',
  sha256:'158a27c4121748073e798e60946965d10c028a1215910f5c8f33b5f3483479a1',
  cautions:['Replace pads and discs as axle sets. Support each caliper independently of its hose.','Do not press the pedal while a caliper or pads are removed.','The factory caliper table specifies 30–35 N·m for the 7 mm hex guide screws. Confirm the installed caliper before choosing a specification.'],
  checks:['Car stable on rated supports and wheel removed.','Spring, guide covers and sensor lead inspected.','Guide screws removed with a 7 mm hex driver; caliper supported.','Pads and carrier removed; sliding surfaces inspected.','Hub face clean and disc condition checked.','Disc screw at 16 N·m; carrier screws at 110 N·m under the source conditions.','Pads seated, hose untwisted and guide screws at 30–35 N·m.','Spring and caps fitted; pedal firm with no leaks.','Both sides completed and wheel bolts tightened in a cross pattern.'],
 },
 'e36-rear-brakes':{
  title:'Rear brake pads and discs',system:'brakes',level:'Intermediate',duration:'1½–3 hours per axle',summary:'Replace the rear pads and 280×10 mm discs, keeping the hydraulic lines connected and checking parking-brake clearance.',
  sha256:'f4a53859ca26cf7de8509a8490bd83e942cd8655affe166242dc17a38e4a796f',
  cautions:['Replace pads and discs as axle sets. Never hang a caliper by its hose.','Release the parking brake before removing a disc. Shoe and spring overhaul is a separate job.','The factory caliper table specifies 30–35 N·m for the 7 mm hex guide screws. Confirm the installed caliper before choosing a specification.'],
  checks:['Car stable on rated supports and wheel removed.','Spring, guide covers and sensor lead inspected.','Caliper supported and hose unstressed.','Pads and carrier removed; sliding surfaces inspected.','Parking brake released; disc removed without forcing the shoes.','Disc screw at 16 N·m; carrier screws at 67 N·m under the source conditions.','Pads seated, hose untwisted and guide screws at 30–35 N·m.','Spring and caps fitted; pedal firm with no leaks.','Both sides completed; wheel bolts tightened and parking brake checked.'],
 },
 'e36-front-strut':{
  title:'Front strut and spring',system:'suspension',level:'Advanced',duration:'2–4 hours per side, plus alignment',summary:'Remove the front strut, compress its spring safely, inspect the support and pads, then rebuild and refit it.',
  sha256:'71f923175c3c283f593ecbabecc4e17e507ad023087a18ae43403961ab40c247',
  cautions:['A loaded spring can cause serious injury. Use the specified compressor, holders and protective inserts.','Support the knuckle so it cannot load the hose, wiring or joints.','Identify the rod-nut and tower-nut variants. A flange diameter is not a socket size.'],
  checks:['Vehicle supported and wheel removed.','Knuckle supported; hose and ABS retainers released.','Lower screws and fit bolt removed.','Strut supported before the three tower nuts are removed.','Compressor holders secure and both spring ends unloaded.','Rod counter-held and upper stack removed safely.','Spring, damper, bearing and pads inspected.','Matching spring seated and recompressed with secure holders.','Spring ends seated and rod nut tightened for its thread/drive variant.','Lower fixings and correct tower-nut variant tightened; lines retained.','Wheel tightened and alignment arranged.'],
 },
 'e36-rear-shock':{
  title:'Rear shock and upper mount',system:'suspension',level:'Intermediate',duration:'1–2 hours per side',summary:'Expose the rear mount from the trunk, remove the damper with its arm supported, and renew the mount, gasket and worn protection parts.',
  sha256:'059126fb50f3430d16298183798eaa5abc0511a09fc23c47760139f4b07feb07',
  cautions:['The shock limits suspension droop. Keep the trailing arm supported while it is disconnected.','Replace the body gasket and self-locking nuts. Preserve the source washer and spacer order.','Counter-hold the intended rod flats; never grip the polished working surface.'],
  checks:['Upper mount accessible without trapped trunk wiring.','Vehicle supported and rear wheel removed.','Arm supported before the lower screw is removed.','Damper supported before its tower nuts are removed.','Mount, spacer, plates, boot, stop and body metal inspected.','Correct locking rod nut fitted and tightened to 14 N·m.','New gasket fitted; upper nuts at 24 N·m and lower screw at 100 N·m.','Wheel fasteners tightened; suspension clearance checked.','Trim and retainers restored without trapped leads.'],
 },
 'e36-control-arm':{
  title:'Front control arm and rear bushing',system:'suspension',level:'Advanced',duration:'2–4 hours per side, plus alignment',summary:'Separate the wishbone joints with the specified puller, remove its rear bracket and refit the matching arm and bushing.',
  sha256:'f626460e8d44225c6c5ae2359cb262c88907bac4e1401d9b6e94f8c7161c8e49',
  cautions:['Support the carrier before releasing the arm. Do not strike or heat the knuckle to free a taper.','Bushing pressing and positioning require the specified fixture and linked alignment instructions.','Use correct-side components and required locking hardware; check alignment after repair.'],
  checks:['Car supported and wheel removed.','Carrier supported and stabilizer attachment released as required.','Both tapers separated with BMW 31 2 160 without damaging boots.','Rear bracket removed and body threads inspected.','Inner joint at 90 N·m, outer joint at 65 N·m and bracket at 47 N·m.','Attachments restored; full steering clearance and alignment checked.','Wheel seated and fasteners tightened in a cross pattern.'],
 },
 'e36-air-filter':{
  title:'Engine air-filter element',system:'engine',level:'Beginner',duration:'15–30 minutes',summary:'Inspect and replace the paper element in the illustrated M50TU housing. The factory link describes its function; housing parts and clips follow the catalog.',
  sha256:'8ae2ba6071a8821c0c8a0e442b5c7282a5fb7bfad07b619100abc1758f824795',
  cautions:['Stop the engine before opening the intake. Keep debris out of the clean-air outlet.','Check the actual lid and connections before lifting; modified equipment may differ.','Do not oil a dry paper element. Stop if the lid remains gapped or a clip will not latch.'],
  checks:['Engine off and intake matches the housing reference.','Both clips released without forcing the airflow-meter connection.','Housing clean and sealing edge inspected.','Correct dry element seated evenly around its full perimeter.','Lid aligned and both clips secure.','Connections checked, tools removed and hood latched.'],
 },
};
const authoredGuides=[...e36MaintenanceGuides,...e36RoutineGuides,...e36ClimateGuides];
const authoredTopics=new Set(authoredGuides.map(guide=>guide.slug));
const jobs=Object.values(e36Services).filter(job=>!authoredTopics.has(job.topic));
export const e36Guides:ManualGuide[]=[...[...new Set(jobs.map(job=>job.topic))].map((topic):ManualGuide=>{
 const job=jobs.find(candidate=>candidate.topic===topic)!;
 if(topic==='e36-getrag')return guideFromAssembly(job,e36GetragGuideDetails);
 if(e36AxleGuideDetails[topic])return guideFromAssembly(job,e36AxleGuideDetails[topic]);
 if(e36DrivelineGuideDetails[topic])return guideFromAssembly(job,e36DrivelineGuideDetails[topic]);
 const detail=details[topic];
 if(!detail||detail.checks.length!==job.steps.length)throw new Error('Incomplete E36 guide metadata: '+topic);
 return {
  slug:topic,title:detail.title,system:detail.system,engines:['M50TU'],level:detail.level,kind:'replacement',reviewStatus:'draft',sourceChecked:true,
  summary:detail.summary,duration:detail.duration,durationBasis:'Planning estimate for a sound, unmodified car with safe access. Seized hardware, cooling time and additional repairs can extend the job.',applicability:job.before,
  source:{id:topic+'-bmw-1995',title:'BMW 1995 325is · M50TU factory service information',section:job.manuals[0].title,pdfPages:[]},
  evidence:job.manuals.map(link=>({label:link.title,href:link.href})),tools:[...new Set(job.steps.flatMap(step=>step.tools?[step.tools]:[]))],cautions:detail.cautions,
  jobSupport:{reviewedOn:'2026-11-29',sourceSha256:detail.sha256,requiredParts:[...job.supplies],conditionalParts:[],stopConditions:['Installed parts differ from the source configuration.','A required tool, bolt grade or specification cannot be confirmed.'],steps:job.steps.map((step,index)=>({number:index+1,tools:step.tools?[step.tools]:[],source:{printed:(step.manual??job.manuals[0]).title,href:(step.manual??job.manuals[0]).href}}))},
  steps:job.steps.map((step,index)=>({title:step.action,body:step.description,check:detail.checks[index]})),
 };
}),...authoredGuides];

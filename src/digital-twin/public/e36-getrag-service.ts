import sources from '../../series/e36-factory-jobs.json';
import serviceSources from '../../series/e36-repair-sources.json';
import type {AssemblyStep,ManualLink} from './assembly-service';
import type {E36Procedure} from './e36-chassis-service';
import type {AssemblyGuideDetails} from '../../repair/assembly-guide';
import type {Vec} from './model';

const source=sources.find(row=>row.id==='e36-factory-a608b3fc91306129')!;
const bearings=sources.find(row=>row.id==='e36-factory-e18c6e39bb6b45ca')!;
const manual=source.reference,bearingManual=bearings.reference;
const removalManual=serviceSources.find(row=>row.id==='e36-manual-gearbox')!.reference;
const releaseManual=serviceSources.find(row=>row.id==='e36-clutch')!.reference;
const oilManual=serviceSources.find(row=>row.id==='e36-gearbox-oil')!.reference;
type Step=AssemblyStep&{check:string};
const ids=(prefix:string,count:number)=>Array.from({length:count},(_,i)=>prefix+(i+1));
const move=(parts:string[],offset:Vec=[0,0,0]):[string,Vec][]=>parts.map(part=>[part,offset]);
const release=['release-bearing','release-fork','fork-spring'];
const detents=['detent-cover',...ids('detent-cover-bolt-',2),...ids('detent-plunger-',3),...ids('detent-spring-',3)];
const interlocks=ids('interlock-',5),rollers=ids('selector-roller-',4);
const arrester=['arrester-cap','arrester-spring','arrester-bolt','reverse-switch'];
const caseBolts=ids('case-bolt-',9),guideBolts=ids('guide-bolt-',4);
const retainerBolts=ids('bearing-retainer-bolt-',4),retainerSeals=ids('bearing-retainer-seal-',4);
const dowels=['case-dowel-upper','case-dowel-lower'];
const rearCase=['case','rear-cover','bearing-output-rear','bearing-counter-rear'];
const frontCase=['bellhousing','bearing-input-front','bearing-counter-front'];
const inputStack=['input-circlip-outer','input-closing-ring','input-circlip-inner','input-shim'];
const selector=['selector-output','selector-pivot-pin','selector-pivot-lever','gearshift-rail',...rollers];
const gears=['input-shaft','output-shaft','countershaft','output-first-gear','needle-first','output-second-gear','needle-second','counter-third-gear','counter-fourth-gear',
  ...['first-second','third-fourth','fifth-reverse'].flatMap(pair=>['sleeve-'+pair,'synchro-'+pair+'-front','synchro-'+pair+'-rear','fork-'+pair,'selector-rail-'+pair]),
  'reverse-output','reverse-counter'];
const loose=[...release,...detents,...interlocks,...rollers,...arrester,...caseBolts,...guideBolts,...retainerBolts,...retainerSeals,...dowels,...rearCase,...frontCase,...inputStack,...selector,...gears,
  'output-lockplate','output-nut','output-flange','output-seal','input-seal','selector-seal','input-guide','bearing-retainer','case-magnet','selector-lock-pin','reverse-idler','reverse-idler-pin','reverse-shaft-bolt','bearing-anchor-bolt'];
const step=(action:string,focus:string[],description:string,check:string,tools?:string,motion?:[string,Vec][],reference:ManualLink=manual):Step=>({action,focus,frame:focus,description,check,tools,move:motion,manual:reference});

const steps:Step[]=[
  step('Prepare the removed gearbox',['case','bellhousing','drain-plug'],
    'Identify the Getrag S5D 250G and remove it from the car using its factory transmission-removal procedure. This bench sequence starts with the gearbox out; it does not show vehicle-side removal. Drain the oil and mount the unit with BMW 23 0 100 in the drain bore on assembly frame 00 1 490. Record the installed seals, guide-tube screws and selector arrangement.',
    'The correct transmission is drained and securely mounted on its specified bench support.','BMW 23 0 100 support, 00 1 490 assembly frame, drain pan and identification labels.',undefined,removalManual),
  step('Remove the release mechanism',release,
    'Remove the release bearing, fork and retaining spring in their original order. Inspect the pivot, guide and boots. Keep clutch dust contained and do not use compressed air. The clutch and flywheel remain on the engine and are outside this bench sequence.',
    'The release mechanism is removed, identified and inspected.',undefined,move(release,[.35,.1,-.35]),releaseManual),
  step('Unlock the output-flange nut',['output-lockplate','output-nut','output-flange'],
    'Lift out the locking plate where fitted. Hold the flange with BMW 23 0 020 and release the collar nut with 23 1 210. Do not lock the gearbox by selecting two gears or transmit this load through the selector mechanism.',
    'The nut is free without loading the gear teeth or selector.','BMW 23 0 020 flange holder and 23 1 210 collar-nut tool.',move(['output-lockplate','output-nut'],[-.20,.1,-.15])),
  step('Remove the flange and output seal',['output-flange','output-seal'],
    'Withdraw the output flange; use puller 33 1 150 if it will not move freely. Extract the output-shaft radial seal with 00 5 010 without marking the shaft or housing. Keep the flange sealing surface protected.',
    'The flange and seal are removed and their running surfaces are undamaged.','BMW 33 1 150 puller and 00 5 010 seal extractor.',move(['output-flange','output-seal'],[-.35,.1,-.2])),
  step('Remove the selector detent cover and springs',detents,
    'Remove the detent cover and collect the compression springs and cylinder pins beneath it. Keep each spring and pin assigned to its original bore. Do not interchange selector springs or let small parts fall into the case.',
    'All detent pieces are accounted for and remain identified by bore.', 'Small-parts tray and labels.',move(detents,[-.25,.2,.2])),
  step('Collect the interlocks and secure second gear',[...interlocks,'selector-lock-pin','selector-output'],
    'Use a magnet to recover the five locking/ball-stop elements shown by the factory. Keep their illustrated order. Centre the locking pin in the middle selector rod, then select second gear using the selector-shaft bore as described and pictured in the manual. Confirm this position before splitting the case.',
    'All five stop elements are retained and the central pin is secured with second gear selected.','Magnet and fitting drift or screwdriver for the selector-shaft bore.',move(interlocks,[.2,.2,.2])),
  step('Remove the reverse switch and arrester',arrester,
    'Remove the reverse-light switch and specified retaining screw. Lift out the closing cap and collect the arrester spring and bolt/roller. Record the roller orientation and keep these pieces separate from the other detents.',
    'The switch and arrester parts are free and identified.', 'Matching switch and retaining-screw tools; small-parts tray.',move(arrester,[.15,.2,-.2])),
  step('Release the shaft retainers',['reverse-shaft-bolt','bearing-anchor-bolt',...retainerBolts,...retainerSeals],
    'Release the shaft-retaining screws shown in the factory figures and remove their sealing rings where fitted. Keep the reverse-shaft and countershaft fastenings identified. Their M8/M10 refitting values differ; do not choose a torque from the head size.',
    'The correct retainers are released and their thread and seal arrangements recorded.','Matching drivers.',move(['reverse-shaft-bolt','bearing-anchor-bolt',...retainerBolts,...retainerSeals],[.1,-.15,-.2])),
  step('Remove the alignment pins and case screws',[...dowels,...caseBolts],
    'Drive the two locating pins out in the directions shown, including the pin driven towards the clutch case. Remove all nine case-joint screws. Support the unit independently of the puller; do not pry apart the machined joint faces.',
    'Both locating pins and all nine joint screws are removed without damaged bores.','Fitting pin drift/extractor; matching case-screw driver.',move([...dowels,...caseBolts],[.15,.1,.3])),
  step('Pull off the rear case',[...rearCase,'selector-seal'],
    'Place the gearbox with its output end upwards. Fit puller components 23 1 141, 23 1 142 and 23 1 143 to the rear case and withdraw it in a controlled manner. Keep second gear and the central locking pin in their required positions and retain the bearing components.',
    'The rear case is separated without prying, lost selector pieces or damaged bearings.','BMW 23 1 141, 23 1 142 and 23 1 143 case puller.',move([...rearCase,'selector-seal'],[-.65,.1,-.45])),
  step('Remove the retaining plate and magnet',['bearing-retainer','case-magnet'],
    'Bring the middle selector rod to the same height as the other two rods. Remove the retaining plate and case magnet. Photograph their orientation and inspect the magnet’s collected debris before cleaning it.',
    'The rods are aligned and the plate and magnet orientation is recorded.',undefined,move(['bearing-retainer','case-magnet'],[.15,.25,.2])),
  step('Remove the selector shaft and rail',selector,
    'Withdraw the pivot pin, reversing lever and shift rail in the illustrated order. Collect all four loose rollers at the lower end of the selector shaft, then remove the shaft. Keep the lever’s wide head and polished face orientation recorded.',
    'All four rollers, the pin, lever, rail and shaft are accounted for.','Magnet, small-parts tray and labels.',move(selector,[.15,.3,-.25])),
  step('Support the geartrain and remove the guide',['input-guide',...guideBolts,'input-seal'],
    'Support the front case and complete geartrain on BMW 23 2 400. Remove the guide-tube screws and guide. Expose the input seal’s extraction holes and use 23 0 490 with the impact weight to remove it, protecting the input shaft.',
    'The geartrain is supported and the input guide and seal are removed without shaft damage.','BMW 23 2 400 fixture and 23 0 490 seal extractor.',move(['input-guide',...guideBolts,'input-seal'],[.30,-.1,-.3])),
  step('Remove the input retaining stack',inputStack,
    'Fit shaft protector 23 2 460 before lifting either circlip over the input shaft. Remove the outer circlip, closing ring, inner circlip and shim in the factory order. Keep the shim identified and inspect both grooves. Do not slide a bare circlip over the sealing or spline surfaces.',
    'The complete retaining stack is identified and the shaft and grooves are unmarked.','BMW 23 2 460 shaft protector and suitable circlip pliers.',move(inputStack,[.3,.15,.2])),
  step('Separate the front case',frontCase,
    'Attach 23 1 141 to the front case using its two intended screw positions and pull the front case away from the supported shafts. Retain the bearing pieces and do not let shaft weight hang from a bearing edge.',
    'The front case is removed while the shafts remain supported.','BMW 23 1 141 puller and 23 2 400 fixture.',move(frontCase,[.6,.1,-.45])),
  step('Remove the reverse gear and pin',['reverse-idler','reverse-idler-pin'],
    'Remove the reverse gear’s needle bearing and withdraw the reverse gear and its pin as shown. Record the gear collar direction and the different lengths of the pin extensions. Keep the bearing with its correct assembly.',
    'The reverse gear, pin orientation and bearing location are recorded.',undefined,move(['reverse-idler','reverse-idler-pin'],[.2,-.15,.35])),
  step('Lift out the complete geartrain',gears,
    'Lift the complete input/output/countershaft train with its selector rods from 23 2 400, keeping the assemblies together and fully supported. Inspect gears, sleeves, bearings, forks and rod surfaces. Individual gear-stack pressing and bearing replacement use their separate factory procedures and fixtures.',
    'The complete train is removed without unsupported shafts or mixed synchronizer parts.','Supported bench fixture and suitable lifting assistance.',move(gears,[0,.15,.65])),
  step('Inspect before rebuilding',['input-shaft','output-shaft','countershaft','bearing-input-front','bearing-output-rear'],
    'Clean and inspect the cases, bearings, gears and sealing surfaces. Stop for damaged teeth, rough bearings, worn forks, distorted circlips or damaged bores. If bearing replacement is required, follow the linked bearing procedure, including its puller support and left-hand countershaft-bolt variant. Do not proceed with a damaged assembly.',
    'All reusable parts pass inspection and any separate bearing work is complete.','Inspection tools; use the bearing procedure’s specified pullers and supports if replacement is needed.',undefined,bearingManual),
  step('Install the train and reverse gear',[...gears,'reverse-idler','reverse-idler-pin'],
    'Place the complete train and selector rods into 23 2 400. Install the reverse gear with its collar facing upwards and the long pin extension in the fixture. Coat the short extension’s locating face with Loctite 574 as specified. Keep the needle bearing correctly located.',
    'The supported train and reverse gear have the factory orientation.','BMW 23 2 400 fixture; Loctite 574.',move([...gears,'reverse-idler','reverse-idler-pin'])),
  step('Select the input-shaft shim',['input-shaft','input-shim','input-circlip-inner'],
    'Use BMW 23 2 420 with the shim and a new circlip in the specified groove, then measure end float with a feeler gauge. The factory target is 0.04 mm; available shims are 2.3–2.65 mm. Select by measurement, not by the display model’s reference shim thickness.',
    'The actual assembly measures 0.04 mm end float with its selected shim.','BMW 23 2 420, feeler gauges and correct shims.'),
  step('Heat and seat the front case',frontCase,
    'Align the selector rods. Heat the specified input-bearing race in the front case to 110–120 °C, monitoring with a thermometer. Install the roller bearing in the shown direction with its larger diameter upwards and the specified grease, then carefully seat the front case. Do not use bolt force to seat a misaligned case.',
    'Temperature is controlled and the front case seats with correct bearing orientation.','Controlled hot-air tool, thermometer, heat-resistant handling and BMW fixture.',move(frontCase)),
  step('Renew the retaining stack and input seal',[...inputStack,'input-seal'],
    'Restore the selected spacer/shim. With 23 2 460 protecting the shaft, install a new inner circlip in its lower groove, the closing ring and a new outer circlip in the upper groove. Lubricate the new input-seal lip with ATF, guide it over the protector, then seat it with 23 2 430 and a plastic hammer.',
    'Both new circlips are fully in their grooves and the input seal is seated without a damaged lip.','BMW 23 2 460 protector, 23 2 430 seal driver, circlip pliers and plastic hammer.',move([...inputStack,'input-seal'])),
  step('Refit the guide and reverse-shaft screw',['input-guide',...guideBolts,'reverse-shaft-bolt'],
    'Fit the guide tube using Loctite 243 on the screws. The illustrated M6 screws are 10 Nm; the factory’s M8×22 and M8×30 versions are 18 Nm and 25 Nm respectively. Secure the reverse shaft with Loctite 243: M8 is 25 Nm and M10 is 45 Nm. Confirm the installed thread and length before tightening.',
    'The guide and reverse-shaft fastenings have the correct thread-specific values.','Low-range torque wrench; Loctite 243; matching drivers.',move(['input-guide',...guideBolts,'reverse-shaft-bolt'])),
  step('Restore the selector rollers and reversing lever',[...selector,'selector-lock-pin'],
    'Retain the four rollers on the selector shaft with Vaseline and insert the shaft. Install the shift rail with its opening upwards. Fit the reversing lever with its wide head towards the selector rod and its polished face towards the case, then install the pivot pin. Use Vaseline to hold the central locking pin centred in its rod.',
    'All four rollers are retained and the rail, lever and central pin have the correct orientation.','Vaseline and small-parts handling tools.',move([...selector,'selector-lock-pin'])),
  step('Prepare the rear-case joint',['bearing-retainer','case-magnet','case','bellhousing'],
    'Clean both case mating faces and apply Loctite 574 as instructed. Put the retaining plate flat side upwards on second gear on the countershaft and install tool 23 2 440. Refit the case magnet, align the rods and treat the reverse-pin locating face with Loctite 574. Keep compound out of the bearings and oil passages.',
    'The plate, magnet and rods are located and the sealing faces are correctly prepared.','BMW 23 2 440; Loctite 574; clean lint-free cloths.',move(['bearing-retainer','case-magnet'])),
  step('Seat the heated rear case',[...rearCase,'selector-seal',...retainerBolts,...retainerSeals],
    'Remove the old selector-shaft seal. Heat the specified rear bearing-race/case area to 110–120 °C and verify it with a thermometer. Seat the rear case to its stop. Fit three retaining-plate screws with new sealing rings, remove 23 2 440, then fit the fourth screw with a new ring. Tighten all four to 10 Nm.',
    'The case is fully seated and all four sealed retaining screws are at 10 Nm.','Controlled hot-air tool, thermometer, tool 23 2 440 and torque wrench covering 10 Nm.',[...move(rearCase),...move(['selector-seal'],[-.2,.15,-.2]),...move([...retainerBolts,...retainerSeals])]),
  step('Install locating pins and case screws',[...dowels,...caseBolts],
    'Lightly secure the case halves with two opposite screws, restore the supported assembly position and drive the two locating pins into their proper seats. Install all nine joint screws and tighten them to 22 Nm. The halves must already be seated; the screws must not pull a gap shut.',
    'Both locating pins are seated and all nine case screws are at 22 Nm.','Fitting drift and torque wrench covering 22 Nm.',move([...dowels,...caseBolts])),
  step('Secure the remaining shaft retainers',['bearing-anchor-bolt','reverse-shaft-bolt'],
    'Restore the two shaft-retaining fastenings in the factory adjustment and locking sequence. Apply Loctite 243 where specified. Use 25 Nm for M8 or 45 Nm for M10 only after identifying the actual thread and fastening position.',
    'Both shaft retainers are secured under the correct variant-specific instructions.','Loctite 243 and torque wrench covering 25–45 Nm.',move(['bearing-anchor-bolt','reverse-shaft-bolt'])),
  step('Install the output and selector seals',['output-seal','selector-seal'],
    'Lubricate the new seal lips with ATF. Seat the output seal with BMW 24 0 110 and the selector seal with 23 1 240, using a plastic hammer as instructed. Protect both shafts and check the lips have not rolled over.',
    'Both seals are correctly seated with undamaged lubricated lips.','BMW 24 0 110 and 23 1 240 seal drivers; ATF and plastic hammer.',move(['output-seal','selector-seal'])),
  step('Fit the flange and tighten its collar nut',['output-flange','output-nut','output-lockplate'],
    'Heat the output flange to about 80 °C and fit it. Apply Loctite 243 to the collar-nut thread and locating face. Hold the flange with 23 0 020; use 23 1 210 to tighten to 190 Nm, loosen, then retighten to 120 Nm. Restore the prescribed locking plate where fitted.',
    'The flange nut has completed the 190 Nm → loosen → 120 Nm sequence and its locking feature is restored.','Thermometer, BMW 23 0 020 and 23 1 210; torque wrench covering 190 Nm; Loctite 243.',move(['output-flange','output-nut','output-lockplate'])),
  step('Restore the interlocks and detents',[...interlocks,...detents],
    'Restore the factory interlock order: locking ball, arrester ball and locking pin at their illustrated locations. Reinstall the identified springs and cylinder pins in their original bores, then refit the cover and its specified locked fastenings. Do not substitute a similar-looking spring.',
    'Every stop, pin and spring is restored in its correct bore and order.','Small-parts handling tools; Loctite 243 where specified.',move([...interlocks,...detents])),
  step('Refit the arrester and reverse switch',arrester,
    'Install the arrester bolt with its roller horizontal and its spring in the proper seat. Fit the specified shear-off screw with Loctite 243 and secure it by the factory method. Install the reverse-light switch at 20 Nm and restore the closing plug.',
    'The roller orientation and retention are correct and the reverse switch is at 20 Nm.','Matching switch tool and torque wrench covering 20 Nm; Loctite 243.',move(arrester)),
  step('Restore the release mechanism',release,
    'Inspect and restore the release fork, pivot engagement, retaining spring and release bearing using the clutch release procedure. Keep lubricant away from friction surfaces and check free movement on the guide.',
    'The release mechanism is fully retained and moves freely.',undefined,move(release),releaseManual),
  step('Check the assembled gearbox',['input-shaft','output-shaft','selector-output','case'],
    'Turn the input and output shafts relative to each other as the factory describes to release a fifth-gear synchronizer ring that may have jammed during assembly. Check rotation and selection of every gear and neutral without force. Stop for binding, incomplete selection or an abnormal bearing feel; do not install the gearbox to conceal a bench fault.',
    'All gears and neutral select and the assembled shafts turn normally.'),
  step('Finish and prepare installation',['case','bellhousing','fill-plug','drain-plug'],
    'Account for every small part and tool. Restore the plugs and correct label-specified lubricant by the separate gearbox oil-service procedure, then complete vehicle installation, alignment and functional checks by the factory transmission procedure. Record the shim measurement, seals, fastener variants and lubricant in My Garage.',
    'The bench assembly is complete and its measured settings and remaining vehicle-installation checks are recorded.',undefined,move([...new Set(loose),'fill-plug','drain-plug']),oilManual),
];

export const e36GetragService:E36Procedure={
  id:'e36-getrag',modelId:'e36-325i-coupe-manual',minimumRevision:60,
  scope:'system:manual-gearbox',topic:'e36-getrag',prefix:'e36gearbox:',title:'Getrag S5D 250G case and complete shaft assemblies',
  entryView:[-.6,.45,1.6],clearanceAxis:'x',parts:['case','bellhousing'],catalogParts:[...new Set(loose)],steps,
  manuals:[manual,bearingManual,removalManual,releaseManual,oilManual],
  before:'Getrag S5D 250G removed from the 1995 M50TU coupe and secured on the specified bench fixtures. This job separates the cases, selector mechanism and complete shaft assemblies; individual gear-stack pressing and bearing replacement are separate factory procedures.',
  supplies:['New input, output and selector seals matching the installed case.','New circlips, required sealing rings and damaged detent/locking parts; input shim selected by actual end-float measurement.','Loctite 243, Loctite 574, specified ATF for seal lips, Vaseline for selector rollers and the correct label-specified gearbox oil.'],
  completed:'The gearbox is reassembled, the measured end float is recorded and rotation and gear-selection checks pass. Complete the separate vehicle-installation procedure before use.',
};
export const e36GetragGuideDetails:AssemblyGuideDetails={
  title:e36GetragService.title,system:'drivetrain',level:'Advanced',duration:'8–12 bench hours, plus vehicle removal and installation',
  summary:'Separate the S5D 250G cases, selector mechanism and complete shaft assemblies, measure input end float and rebuild with the factory fixtures and fastening sequence.',
  sha256:source.sourceSha256!,
  cautions:['Use the specified bench fixtures, pullers, shaft protectors and controlled heating. Stop if those tools are unavailable.','Account for all interlocks, springs, rollers and circlips. An incorrectly assembled selector can lock or select two gears.','The display shim is reference geometry. Measure the real assembly to 0.04 mm end float and choose the actual shim; do not copy a dimension from the model.'],
  checks:steps.map(step=>step.check),
};

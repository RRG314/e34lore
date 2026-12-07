import type {RepairSource,RepairSpecs} from '../servicing/repair-specs';
import {sourcedGuide,type SourcedJob,type SourcedStep} from '../repair/sourced-guide';
import evidence from './e36-routine-sources.json';

const source=(key:keyof typeof evidence,label:string):RepairSource=>({href:evidence[key].href,label:'BMW · '+label});
const core=source('heater-core-ac','1995 325is · heater matrix with A/C');
const housing=source('heater-case-ac','1995 325is · complete heater with integrated A/C');
const lid=source('roof-lid','1995 325is · steel sliding-roof lid');
const adjustment=source('roof-adjust','54 12 004 · lid gaps and finished height');
const rear=source('roof-adjust-2','54 12 004 · rear wedges and fasteners');
const front=source('roof-adjust-3','54 12 004 · front adjustment');
const finish=source('roof-adjust-4','54 12 004 · liner and final operation');
const roofTorque=source('roof-lid-torque','54 12 · mechanical roof torque table');
const motorTorque=source('roof-motor-torque','54 13 1AZ · drive-to-cassette torque');
const controls=source('heater-controls','64 11 750 · heater and A/C controls');
const consoleAccess=source('console-service','1995 325is · centre-console access');
const dashboard=source('dashboard-service','1995 325is · instrument panel and console');
const climateScope='1995 325i/325is Coupe with M50TU, left-hand drive and factory IHKR air conditioning. Confirm the production date, controls and installed housing. Heater-only and IHKA systems need their own procedures.';
const roofScope='E36 Coupe with the factory electric steel sliding/tilting roof. Match the carriage and drive production version. Manual drives, glass lids and other body styles need their own procedures.';
const catalog=(path:string):RepairSource=>({label:'1995 325is · catalog positions and production conditions',href:'https://www.bmwpartsdeal.com/parts-list/1995-bmw-325is-coupe_e36/'+path+'.html'});
const drivers='Trim tools and a driver matched to the installed screw head. The factory procedure does not state a universal bit size.';
const waterSpecs=[
 {item:'Heater water-flange retaining nut',value:'3.5 Nm',condition:'The water flange identified in the A/C heater-matrix procedure.',source:core},
 {item:'Heater-pipe studs',value:'2 Nm',condition:'Renew the pipe O-rings; this is not a general M5 screw torque.',source:core},
];
export const e36ClimateSpecs:readonly RepairSpecs[]=[
 {
  id:'e36-heater-matrix',series:'e36',guide:'e36-heater-matrix',title:'Heater matrix and water-pipe seals',topic:'e36-heater-matrix',scope:climateScope,manual:core,
  nodes:/^e36climate:(?:heater-|water-flange|flange-bolt|case-lower|case-joint-seal)/,modelNode:'e36climate:heater-core',modelReferenceId:'e36-325i-coupe-manual',
  tools:[drivers,'Cooling-system drain pan and hose plugs; absorbent protection for the carpet.','Low-range torque tool covering 2–3.5 Nm; matching nut and stud adapters.'],
  specs:waterSpecs,
  parts:[{name:'Heater matrix',number:'64111393212',condition:'Match the catalog A/C and production conditions.'},{name:'Water-pipe seal',number:'64111374238',condition:'13.98 mm nominal catalog seal; renew each disturbed seal.'},{name:'Three-way water flange',number:'64118390697',condition:'Inspect before replacing.'}],
  compare:[controls,consoleAccess,dashboard],catalog:catalog('heater_and_air_conditioning/heater_radiator_evaporator_widen_cable'),
 },
 {
  id:'e36-hvac-housing',series:'e36',guide:'e36-hvac-housing',title:'Heater and evaporator housing',topic:'e36-hvac-housing',scope:climateScope,manual:housing,
  nodes:/^e36climate:(?:case-|evaporator|expansion-valve|flap-|.*-actuator)/,modelNode:'e36climate:case-upper',modelReferenceId:'e36-325i-coupe-manual',
  tools:[drivers,'Cooling-system drain equipment and hose plugs.','Refrigerant identification and recovery equipment operated by a qualified A/C technician.','Low-range torque tool covering 2–3.5 Nm.'],
  specs:[...waterSpecs,{item:'Heater mounting nuts identified in the complete-unit procedure',value:'3.5 Nm',source:housing}],
  parts:[{name:'A/C evaporator',number:'64118391356',condition:'Confirm the fitted climate unit and refrigerant connections.'},{name:'Case screw',number:'64111394237',condition:'4×18 nominal; verify the actual housing revision.'}],
  compare:[dashboard],catalog:catalog('heater_and_air_conditioning/housing_parts_heater'),note:'Case listings cross the September 1994 change. Match the actual upper, centre and lower housings; an assembly reference does not establish an exact shell number.',
 },
 {
  id:'e36-steel-sunroof',series:'e36',guide:'e36-steel-sunroof',title:'Steel sunroof lid and alignment',topic:'e36-steel-sunroof',scope:roofScope,manual:lid,
  nodes:/^(?:e36body:sunroof|e36roof:)/,modelNode:'e36body:sunroof',modelReferenceId:'e36-325i-coupe-manual',
  tools:[drivers,'Protected straightedge, millimetre gauge and a clean padded surface for the lid.','Low-range torque wrench covering 1.3–6 Nm; correctly sized Torx and nut drivers.'],
  specs:[
   {item:'Closed lid height at the front',value:'Flush to 1 mm below the roof',source:adjustment},
   {item:'Closed lid height at the rear',value:'Flush to 1 mm above the roof',source:adjustment},
   {item:'Mechanical zero-setting check in the lid procedure',value:'322 mm',condition:'Measure only between the illustrated mechanism datums, not across the roof aperture.',source:lid},
   {item:'Cover-to-gate nuts and bolts',value:'6 Nm',condition:'54 12 2AZ, “all others” row including E36. Use new nuts and bolts; do not apply this value to plastic guide screws.',source:roofTorque},
   {item:'M5 cassette-to-body fasteners',value:'3.5 Nm',condition:'54 12 6AZ; confirm the attachment before using.',source:roofTorque},
   {item:'Motor drive to cassette',value:'2.8 Nm',condition:'54 13 1AZ, E36 row.',source:motorTorque},
   {item:'Floating roof liner to gate',value:'1.5 Nm',condition:'54 12 5AZ; only the identified liner attachment.',source:roofTorque},
  ],
  parts:[{name:'Lid perimeter gasket',number:'54128165954',condition:'Steel sliding/lifting lid.'},{name:'Lid M5 hex nuts',number:'54128119975',condition:'Renew the specified microencapsulated hardware.'},{name:'Sunroof drive screws',number:'54128176530',condition:'M5×27; match the installed drive and production conditions.'},{name:'Drain hose',number:'54128185083',condition:'Four corner routes; confirm hose length and connections on the car.'}],
  compare:[adjustment,rear,front,finish,roofTorque,motorTorque],catalog:catalog('sliding_roof_folding_top/slide_lifting_roof_cover_ceiling_frame'),
 },
];
const step=(title:string,body:string,check:string,reference:RepairSource,tools?:string[]):SourcedStep=>({title,body,check,source:reference,tools});
const coolant='Work on a cold engine. Collect coolant and protect the carpet; keep coolant away from children and animals.';
const jobs:SourcedJob[]=[
 {
  id:'e36-heater-matrix',system:'climate',level:'Advanced',duration:'4–7 hours',sha256:evidence['heater-core-ac'].sha256,
  summary:'Reach the lower heater matrix, renew its pipe seals and refit the linkage while leaving the A/C circuit installed.',
  requiredParts:['Matching heater matrix if failed; new O-rings for every disturbed coolant connection; approved coolant and damaged retaining clips.'],
  cautions:[coolant,'The matrix procedure leaves the A/C system installed. Do not disconnect a refrigerant line to gain room.','Support the pipe flange and use the specified low torques. Do not lever against the core tubes.'],
  steps:[
   step('Make the system cold and prepare the cowl','Switch off the car. Drain the cooling circuit as required by the cooling-service procedure. Protect the interior. Release the cowl rubber and grille, free the cable-channel screws and side holder, and lift the air collector without stretching the harness. Photograph the routing.','The cooling circuit is depressurized, the carpet is protected and cowl wiring is supported.',core),
   step('Remove the heater controls and centre console','Follow the linked instrument-panel procedure for the console. At the controls, remove the clock or multi-information display and lower shelf, pull the control knobs, release the front-panel screws and guide the control unit down. Label connectors and linkage positions. Retain the trim screws by location and keep the mechanism supported.','Controls and console are clear without strained plugs or broken trim.',controls),
   step('Release the water flange and pipe studs','Collect residual coolant at the water flange before moving it aside. The factory uses controlled air through the feed lines to clear the matrix; contain the discharge and do not pressurize a blocked core. Remove the studs, then release the three-way flange and pipes without twisting the tubes.','Residual coolant is contained, all pipe positions are recorded and the tube seats are undamaged.',core),
   step('Open the lower heater access','Lift out and unplug the specified control unit. Unclip the harness from the upper, lower and side brackets. Release the cover, disengage the actuation lever and remove the air ducts with their linkage as illustrated.','All clips and connectors are free and the linkage can be restored in its original position.',core),
   step('Withdraw and inspect the matrix','Ease the matrix forward through its service opening. Inspect the case for coolant residue, the pipe seats for corrosion, the foam for deterioration and the drain for obstruction. Compare the replacement and every connection before installing it.','The matrix and case are clean and the replacement matches the fitted system.',core),
   step('Refit the matrix, linkage and new seals','Seat the matrix and restore the ducts, actuation lever, cover and harness clips. Renew the pipe O-rings. Refit the studs at 2 Nm and the identified water-flange retaining nut at 3.5 Nm. These values do not specify every case screw.','Seals are new, pipes are unstressed, linkage moves freely and no wire is trapped.',core,['Low-range torque tool covering 2–3.5 Nm; matching stud and nut adapters.']),
   step('Restore the controls and check the cooling system','Reconnect controls, console, collector and cowl parts. Refill and bleed by the M50TU cooling procedure. Check hot/cold control, blower operation, demisting and every coolant joint; stop for a leak or abnormal temperature. Recheck the cold level and record the repair.','The interior stays dry, the system is bled and all disturbed controls operate correctly.',core),
  ],
 },
 {
  id:'e36-hvac-housing',system:'climate',level:'Advanced',duration:'1–2 working days',sha256:evidence['heater-case-ac'].sha256,
  summary:'Remove the complete HVAC case using the instrument-panel procedure, with coolant drained and refrigerant recovered before opening their circuits.',
  requiredParts:['Correct housing revision, case foam and clips; new disturbed coolant O-rings and refrigerant seals; approved coolant and specified refrigerant/oil service materials.'],
  cautions:[coolant,'Have the refrigerant identified and recovered with approved equipment before disconnecting A/C pipes. Never vent it.','Follow the factory battery and airbag isolation procedure before removing the dashboard or airbag reinforcement. Do not probe airbag circuits.'],
  steps:[
   step('Identify the unit and prepare both circuits','Record climate controls, production date and refrigerant identification. Arrange refrigerant recovery and subsequent evacuation/charging. Drain coolant as required. Disconnect power and isolate the restraint system using the instrument-panel and airbag procedures.','The unit variant is known, refrigerant has been recovered and the electrical isolation is complete.',housing),
   step('Remove the instrument panel and cowl collector','Follow the complete instrument-panel instructions rather than pulling the trim around the case. Free the cowl rubber, grille, cable channel and air collector. Label plugs and protect the interior surfaces.','The case and its upper fastenings are accessible and the harness is supported.',dashboard),
   step('Disconnect the coolant and A/C connections','Move the water flange aside, remove its studs and detach the three-way flange as illustrated. Renew the disturbed coolant seals during refit. Disconnect only the recovered A/C circuit, immediately capping each open refrigerant line against moisture and debris.','Both circuits are disconnected safely and every open pipe is protected.',housing),
   step('Free the supports, control unit and harness','Release the case bolts and identified mounting nuts. Remove the steering-column reinforcement tube and the passenger-airbag reinforcement where fitted, following their own procedures. Unplug the specified control unit, connectors and harness retaining straps. Support the case before its last attachment is released.','The case carries no wiring or pipe load and its reinforcement attachments are identified.',housing),
   step('Remove and service the case on a bench','Withdraw the complete unit without forcing its drain, pipes or control linkage. Record screw, clip, foam and flap positions before separating the shells. Inspect the heater, evaporator, flap pivots, seals, motor linkages and condensate drain. Match replacement shells across the September 1994 catalog change.','The fault is corrected and the case can be reassembled without a mixed housing revision.',housing),
   step('Refit the sealed unit and supports','Restore the case seals, flap linkages, drain connection and every case clip. Reinstall the case and reinforcement pieces with their own factory specifications. The identified heater mounting nuts are 3.5 Nm; water-pipe studs are 2 Nm and the water-flange nut is 3.5 Nm. Restore all harness straps and connectors.','The drain seats, reinforcements are secured and no pipe or harness is pinched.',housing),
   step('Restore and test both systems','Complete instrument-panel and restraint-system refit checks. Have the A/C circuit leak-tested, evacuated and charged to its vehicle label and correct oil specification. Refill and bleed coolant. Test every air-distribution position, hot/cold control, blower speed and condensate drainage. Inspect for leaks before replacing the last access trim.','No warning fault, refrigerant/coolant leak, abnormal temperature or interior water leak remains.',housing),
  ],
 },
 {
  id:'e36-steel-sunroof',system:'body',level:'Advanced',duration:'2–4 hours',sha256:evidence['roof-lid'].sha256,
  summary:'Release the liner without forcing its guides, remove the steel lid and reset its mechanism, height and gaps before checking operation.',
  requiredParts:['New specified lid nuts and screws, matching seal if damaged and any worn guides or retaining springs identified during inspection.'],
  cautions:['Move the floating liner slowly and never force it. Operating the roof at the wrong point in this sequence can damage the cassette.','Keep hands clear of the drive and support the lid on a clean padded surface.','Match the carriage and drive production version. A retaining-spring carriage must not receive the extra retaining screws used by the other version.'],
  steps:[
   step('Record the fitted roof and closed position','Identify the steel lid, carriage type and drive production version. Close the roof to its zero setting and record the gaps and lid heights. Protect the paint and support the lid before releasing its fasteners.','The fitted version and original alignment are recorded.',lid),
   step('Release the floating liner slowly','Use the factory sequence to lower the rear of the lid 2–4 mm, then ease the floating liner fully back. Return the lid to its closed zero position. Do not command the roof to slide open while the liner and adjusting mechanism are in this service state.','The liner is safely clear without force and the lid is at zero.',lid),
   step('Detach and lift the lid','Release the illustrated nuts and screws. Lift the left and right adjusting levers out of their retaining pins and place the lid on the protected support. Inspect the seal, lifting pins, guides, wedges, drain channel and retainers.','The lid is supported and all lever/pin positions are identifiable.',lid),
   step('Check the mechanism and drive zero','Use the illustrated mechanism datums for the 322 mm zero-setting check. On the mid-1994-on power drive, zero is the electrical cutout approached on the longer travel; it cannot be established by an invented visible alignment mark. Follow the applicable drive procedure if the drive was disturbed.','The mechanical and fitted-drive zero settings agree before the lid is refitted.',lid),
   step('Engage the lid and replace the locking hardware','Seat the adjusting-lever pins in their bores and locate both front levers in the carriages. Fit new specified nuts and bolts loosely for adjustment. The source also describes reusing designated hardware with Loctite 270 and about 30 minutes curing; new hardware avoids guessing its previous locking condition. Push upwards gently at the front from inside: the cover must remain retained.','Both front attachments engage and the cover cannot lift free.',lid),
   step('Set rear height and gaps','Keep the front/rear clearance equal as illustrated. Use the rear wedges to set the closed rear edge flush to 1 mm above the roof; press the lid forward before tightening the cover-to-gate fasteners to 6 Nm under 54 12 2AZ. Do not use that value on guide or cable-cover screws.','The rear height, retention and gaps meet the steel-lid source.',rear,['Protected straightedge and millimetre gauge; low-range torque tool.']),
   step('Set the front height','Replace the specified front adjusting screws and set the front edge flush to 1 mm below the roof. Tighten the identified cover-to-gate screws at 6 Nm. Lower the rear 2–3 mm by the adjustment sequence before easing the liner forward.','The front edge meets the source height and the liner is not forced.',front),
   step('Restore the correct carriage retention','For carriages without retaining springs, follow the lid procedure: open about 250 mm and fit the specified retaining screws. For carriages with retaining springs, do not add those screws. Restore the liner slowly and check the operation sequence in the manual.','The retention matches the actual carriage design.',lid),
   step('Check the roof, seal and drains','Cycle slide, close and tilt while watching for binding, lifting or contact with the liner. Recheck closed heights and gaps. Use a small controlled amount of water at each drain entry to confirm its outlet; do not flood the cassette or blast the hoses with air. Inspect for interior leaks. Record any worn guide or seal that still requires repair.','The roof moves smoothly, seats evenly and drains without water entering the cabin.',finish),
  ],
 },
];
export const e36ClimateGuides=jobs.map(job=>sourcedGuide(job,e36ClimateSpecs.find(spec=>spec.guide===job.id)!));

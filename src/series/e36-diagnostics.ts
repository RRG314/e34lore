import type {DiagnosticNode} from '../domain/diagnostics';
import evidence from './e36-diagnostic-sources.json';
import {e36RepairManual} from './e36-manual';
import {compactManual,e36CompactId} from './e36-compact';
import compactEvidence from './e36-compact-maintenance-sources.json';

type Source=Pick<DiagnosticNode,'source'|'sourceHref'>;
const source=(title:string,href:string):Source=>({source:'BMW 1995 325is · '+title,sourceHref:href});
const cooling=source('M50TU cooling-system service',e36RepairManual+'Engine%2C%20Cooling%20and%20Exhaust/Cooling%20System/Service%20and%20Repair/Draining%20and%20Topping%20Up%20Coolant/');
const starter=source('Starter functional checks',evidence.starter.href);
const battery=source('Battery testing',evidence.battery.href);
const brakes=source('Brake symptom chart',evidence.brakes.href);
const shaft=source('Propeller-shaft support and coupling',evidence.driveshaft.href);
const tires=source('Tire condition',evidence.tires.href);
const fan=source('Fan coupling',e36RepairManual+'Specifications/Mechanical%20Specifications/Fan%20Clutch/');
const engine=source('M50TU engine service information',e36RepairManual+'Engine%2C%20Cooling%20and%20Exhaust/Engine/');
const choose=(id:string,question:string,note:string,reference:Source,choices:DiagnosticNode['choices']):DiagnosticNode=>({id,question,note,...reference,choices});
const result=(id:string,question:string,note:string,reference:Source,outcome:string,links:DiagnosticNode['links']=[]):DiagnosticNode=>({...choose(id,question,note,reference,[]),outcome,links});

/** Observations lead to the relevant tests; they do not declare a failed part. */
export const e36DiagnosticFlows:Record<string,DiagnosticNode[]>={
 overheating:[
  choose('start','Did the gauge reach the red, or was there steam or coolant loss?','Switch off an overheating engine. Leave the cap closed until the system is completely cold.',cooling,[{label:'Yes or unsure',next:'stop'},{label:'No, I am checking with the engine cold',next:'when'}]),
  choose('when','When did the temperature rise?','Use the drive you already made. Do not reproduce overheating to answer this.',cooling,[{label:'At idle or in slow traffic',next:'airflow'},{label:'At road speed or under load',next:'level'},{label:'Both or unsure',next:'level'}]),
  choose('airflow','Is there visible debris or damage blocking the radiator?','Look only with the engine stopped and cold. Keep hands and tools away from both fans and the belts.',cooling,[{label:'There is a visible obstruction or damage',next:'radiator'},{label:'No clear obstruction',next:'fan'}]),
  choose('level','Is the cold level low, or is there coolant residue at a hose, pump or tank?','Compare with the mark on the installed expansion tank. Record the highest visible wet point; coolant can run down from another joint.',cooling,[{label:'Low level or a visible leak',next:'leak'},{label:'No clear leak or level change',next:'baseline'}]),
  result('stop','Leave the car parked','Do not open a hot pressure cap or continue a drive with unresolved overheating.',cooling,'Record the gauge reading, steam, coolant loss and recent work. Arrange recovery if it cannot be driven safely.'),
  result('radiator','Inspect the obstruction before further use','A visible restriction needs assessment; it does not establish that the pump or thermostat has failed.',cooling,'Keep a photo of the radiator face and check the installed radiator, shroud and fan clearances.',[{label:'Locate the cooling components',href:'/workshop?mode=explore&system=system:cooling'}]),
  result('fan','Check the fitted fan system','The reference M50TU has a belt-driven fan coupling and an auxiliary electric fan. Do not test a coupling by touching or obstructing the fan.',fan,'Record whether A/C was on and whether the symptom was limited to low speed. Follow the mechanical-fan and matching auxiliary-fan electrical tests.',[{label:'Open electrical diagrams',href:'/electrical'},{label:'Locate the fans',href:'/workshop?mode=explore&system=system:cooling'}]),
  result('leak','Find the source of the coolant loss','Photograph the highest wet point with the engine cold; do not replace parts just because they appear in a diagram.',cooling,'Resolve the leak and follow the correct pressure-test, refill and bleed procedures before another drive.',[{label:'Cooling-system service',href:'/repairs/e36-coolant-service'}]),
  result('baseline','Check circulation and temperature indication','Record the cold level, gauge reading and recent work. A gauge movement alone cannot identify a failed thermostat.',cooling,'Use the M50TU service information to check the drive belt, circulation, thermostat and temperature indication for the installed configuration.',[{label:'Thermostat procedure',href:'/repairs/e36-thermostat'},{label:'Water-pump procedure',href:'/repairs/e36-water-pump'}]),
 ],
 'no-start':[
  choose('start','What happened during the last starting attempt?','Stop for a fuel leak, smoke, hot wiring or an abnormal mechanical noise. Do not keep cranking to reproduce it.',starter,[{label:'There was a leak, heat or an abnormal noise',next:'stop'},{label:'No cranking, clicking or slow cranking',next:'crank'},{label:'It cranked at normal speed',next:'engine'}]),
  choose('crank','What did the lamps and starter do?','Use your last observation. Lamp behavior helps describe the fault; it does not prove that the battery or starter has failed.',starter,[{label:'Lamps dimmed heavily or there was clicking',next:'battery'},{label:'Lamps stayed bright but it did not crank',next:'control'},{label:'I do not know',next:'battery'}]),
  result('stop','Arrange an inspection before another attempt','Keep ignition sources clear of leaking fuel and do not touch hot or damaged wiring.',starter,'Record the sound, smell, warning lamps and any recent battery, engine or wiring work.'),
  result('battery','Check battery condition and the high-current connections','Keep tools clear of the terminals and never bridge the starter connections.',battery,'Inspect visible terminal and ground connections, then use the factory battery load-test procedure and the tester instructions. A static voltage reading alone is not a complete battery test.',[{label:'Battery inspection',href:'/repairs/e36-battery-inspection'},{label:'Starting and charging diagrams',href:'/electrical'}]),
  result('control','Follow the starting-control circuit','Record the production date, gearbox, key and any alarm or immobilizer modifications.',starter,'Identify the fitted starter interlock and immobilizer before circuit testing. Check the matching ETM; do not bypass EWS or an interlock to make it crank.',[{label:'Open electrical diagrams',href:'/electrical'}]),
  result('engine','Separate fuel, ignition and engine-management checks','Record whether the fault is hot, cold or intermittent and whether the engine starts then stops.',engine,'Use the correct M50TU engine-management and fuel-system procedures. Read stored faults with compatible equipment before replacing a sensor, coil or fuel pump.',[{label:'Open BMW engine service information',href:'/manual?q=M50TU'},{label:'Locate the engine components',href:'/workshop?mode=explore&system=system:engine-bay'}]),
 ],
 braking:[
  choose('start','Was braking reduced, did the pedal sink, or was fluid leaking?','Keep the car parked with a suspected hydraulic fault. Do not use a road test to decide whether the brakes are safe.',brakes,[{label:'Yes or unsure',next:'stop'},{label:'No, braking felt normal',next:'symptom'}]),
  choose('symptom','Which symptom did you notice?','Use existing observations. Let hot brakes cool before inspection and never touch a disc to judge its temperature.',brakes,[{label:'Pulling to one side or an unusually hot wheel',next:'pull'},{label:'Vibration or pedal pulsation',next:'pulse'},{label:'Squeal or rattle',next:'noise'}]),
  result('stop','Arrange a brake-system assessment','A low reservoir, long pedal or leak needs investigation before driving.',brakes,'Record pedal feel, ABS/brake warning lamps and any visible fluid. Topping up or bleeding alone does not repair the underlying fault.'),
  result('pull','Check tires and brake action together','The symptom chart includes tire condition, sticking calipers, pad contamination and suspension condition.',brakes,'Compare tire condition and inspect the affected brake using safe access. A dragging wheel or damaged hydraulic part needs correction before use.',[{label:'Tire inspection',href:'/repairs/e36-tire-check'},{label:'Front brake procedure',href:'/repairs/e36-front-brakes'},{label:'Rear brake procedure',href:'/repairs/e36-rear-brakes'}]),
  result('pulse','Measure before choosing brake parts','Pedal pulsation does not by itself prove that a disc is warped.',brakes,'Follow the brake chart and measurement procedures for disc condition, runout, thickness variation and wheel-bearing play. Record the axle and conditions.',[{label:'Front brake inspection and service',href:'/repairs/e36-front-brakes'},{label:'Rear brake inspection and service',href:'/repairs/e36-rear-brakes'}]),
  result('noise','Inspect pad retention, guides and disc condition','Avoid spreading brake dust. Do not remove a caliper without a way to support it independently of its hose.',brakes,'Record when the noise happens and inspect springs, pad seating, guides and wear using the correct caliper procedure. Keep axle pairs and wear-sensor routing consistent.',[{label:'Front brake procedure',href:'/repairs/e36-front-brakes'},{label:'Rear brake procedure',href:'/repairs/e36-rear-brakes'}]),
 ],
 vibration:[
  choose('start','Was there severe shaking, wheel looseness or visible tire damage?','Keep the car parked if a wheel, tire, steering or suspension fault could affect control.',tires,[{label:'Yes or unsure',next:'stop'},{label:'No, I can describe the conditions',next:'when'}]),
  choose('when','What changed the vibration?','Use the drive you already made rather than arranging another test drive.',tires,[{label:'Applying the brakes',next:'brakes'},{label:'Vehicle speed or steering position',next:'wheels'},{label:'Applying or lifting off engine power',next:'shaft'},{label:'It also happened while stationary',next:'engine'}]),
  result('stop','Arrange a wheel and suspension assessment','Do not drive with visible tire damage, a loose wheel or severe shaking.',tires,'Record the affected end, speed range and any recent wheel, steering or suspension work.'),
  result('brakes','Use the brake symptom chart','Record which axle felt affected and whether the pedal also pulsed.',brakes,'Inspect and measure the brakes, hubs and bearings using the correct procedures before choosing replacement parts.',[{label:'Front brake procedure',href:'/repairs/e36-front-brakes'},{label:'Rear brake procedure',href:'/repairs/e36-rear-brakes'}]),
  result('wheels','Start with tire condition and wheel installation','Record tire sizes, pressures from the vehicle placard and recent wheel work.',tires,'Check visible damage, uneven wear, wheel seating and matching hardware. Follow with wheel-balance, bearing, joint and alignment checks as indicated by the inspection.',[{label:'Tire inspection',href:'/repairs/e36-tire-check'},{label:'Wheel removal and refit',href:'/repairs/e36-wheel-removal'},{label:'Locate the suspension',href:'/workshop?mode=explore&system=system:suspension'}]),
  result('shaft','Inspect the propeller-shaft supports and coupling','Do not work beneath a car supported only by a jack.',shaft,'Record acceleration versus overrun and any recent shaft work. Check mounting, rubber condition, shaft phasing and balance-weight condition by the matching procedure.',[{label:'Centre-support procedure',href:'/repairs/e36-center-bearing'},{label:'Flex-disc procedure',href:'/repairs/e36-flex-disc'}]),
  result('engine','Separate an engine-speed symptom from road-speed vibration','Record engine speed, warning lamps and whether A/C or another load changed the symptom.',engine,'Use the engine-management tests and inspect the fitted engine and transmission mountings. A stationary vibration is not enough to identify one failed mounting.',[{label:'Open BMW engine service information',href:'/manual?q=M50TU'}]),
 ],
};

const compactDiagnosticSources=new Map([
 [cooling.sourceHref,{title:'M42 coolant draining, filling and bleeding',href:compactManual('Engine, Cooling and Exhaust/Cooling System/Service and Repair/Draining and Topping Up Coolant/','').href}],
 [starter.sourceHref,{title:'Starter functional checks',...compactEvidence['diagnostic-starter']}],
 [battery.sourceHref,{title:'Battery testing',...compactEvidence['diagnostic-battery']}],
 [brakes.sourceHref,{title:'Brake symptom chart',...compactEvidence['diagnostic-brakes']}],
 [shaft.sourceHref,{title:'Propeller-shaft centre support',...compactEvidence['tis-center']}],
 [tires.sourceHref,{title:'Tire pressure and condition',...compactEvidence['diagnostic-tires']}],
 [fan.sourceHref,{title:'M42 fan coupling',...compactEvidence['diagnostic-fan']}],
 [engine.sourceHref,{title:'M42 engine mountings',...compactEvidence['diagnostic-engine']}],
]);
function compactDiagnosticLink(href:string){
 const url=new URL(href,'https://e34lore.com');
 if(url.pathname==='/repairs/e36-front-brakes'||url.pathname==='/repairs/e36-rear-brakes'){
  url.pathname='/repairs';url.searchParams.set('system','brakes');
 }else url.pathname=url.pathname.replace('/repairs/e36-','/repairs/e36-compact-');
 if(url.searchParams.get('q')==='M50TU')url.searchParams.set('q','M42');
 url.searchParams.set('reference',e36CompactId);
 return url.pathname+url.search+url.hash;
}
export const e36CompactDiagnosticFlows:Record<string,DiagnosticNode[]>=Object.fromEntries(
 Object.entries(e36DiagnosticFlows).map(([id,nodes])=>[id,nodes.map(node=>{
  const reference=compactDiagnosticSources.get(node.sourceHref);
  if(!reference)throw Error('Missing Compact diagnostic source: '+node.id);
  return {...node,source:'BMW 1995 318ti · '+reference.title,sourceHref:reference.href,
   note:node.note.replaceAll('M50TU','M42'),outcome:node.outcome?.replaceAll('M50TU','M42'),
   links:node.links?.map(link=>({...link,href:compactDiagnosticLink(link.href)}))};
 })]),
);

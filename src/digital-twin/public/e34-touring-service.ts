import type {AssemblyProcedure,AssemblyStep,ManualLink} from './assembly-service';
import type {Vec} from './model';
import {frontBrakeService} from './front-brake-service';
import {e34RearBrakeService} from './rear-brake-service';

type Transmission='auto'|'manual';
type Side='left'|'right';
type Operation=`front-brakes-${Side}`|`rear-brakes-${Side}`|`sls-strut-${Side}`|`sls-accumulator-${Side}`|'sls-regulator'|'gearbox-fluid';
export type TouringServiceId=`e34-touring-${Transmission}-${Operation}`;
const model=(transmission:Transmission)=>'e34-530i-touring-'+(transmission==='auto'?'automatic':'manual');
const move=(ids:string[],shift:Vec=[0,0,0]):[string,Vec][]=>ids.map(id=>[id,shift]);
const sls=(id:string)=>'touringsls:'+id;
const manual=(chapter:string,pdf:number,title:string):ManualLink=>({title,href:`/manual/${chapter}?pdf=${pdf}`});
const source={
 strut:manual('330',301,'Bentley 330-3 · LAD strut removal'),
 strutRefit:manual('330',302,'Bentley 330-4 · LAD strut installation'),
 strutNut:manual('330',303,'Bentley 330-5 · E34 piston-rod nut torque'),
 hydraulic:manual('330',311,'Bentley 330-13 · Regulator and pressure accumulators'),
 bleed:manual('330',310,'Bentley 330-12 · Hydraulic fill, bleed and height setting'),
 height:manual('330',299,'Bentley 330-1 · Rear ride height by wheel and body'),
 exhaust:manual('180',225,'Bentley 180-1 · Exhaust support and removal'),
 pan:manual('240',251,'Bentley 240-15 · A5S 310Z pan and strainer access'),
 panRefit:manual('240',252,'Bentley 240-16 · A5S 310Z refit and fluid level'),
 zf:{title:'ZF 5HP18 catalog · Sump and strainer hardware, pages 19–21',href:'https://www.vaglinks.com/Docs/Catalogues/ZF.com_5HP18.pdf#page=19'},
 strainerTorque:{title:'BMW TIS 24 31, 2AZ · A5S 310Z strainer, 6 Nm',href:'https://workshop-manuals.com/bmw/1_series_e87/120d_n47_5-door/4_tightening_torques/24__automatic_transmission_(aut)/31__oil_pump/1_azd__primary_pump/'},
 zfRepair:{title:'ZF 5HP18 repair manual · Original TX27 strainer screws',href:'https://www.scribd.com/document/100660387/5HP18-Repair-Manual'},
 fillTorque:{title:'BMW TIS 24 11 · A5S 310Z fill plug, 100 Nm',href:'https://workshop-manuals.com/bmw/1_series_e81/116i_n45t_3-door/4_tightening_torques/24__automatic_transmission_(aut)/11__transmission_case_oil_sump/1_azd__transmission_housing_transmission_oil_sump/page_3094/'},
 manualOil:manual('230',231,'Bentley 230-1 · ZF S5D 310Z fluid identification and access'),
 manualOilRefit:manual('230',232,'Bentley 230-2 · ZF S5D 310Z oil quantity and plug torque'),
};
const support='Work on a level lift or correctly placed chassis stands. Chock the car and support the trailing arm independently. Never rely on a jack alone. The engine stays off while hydraulic unions are open.';
const depressurize='Clean the regulator and fittings. Put a drain pan below the regulator and slowly open its pressure-release screw. Allow stored pressure to discharge before disturbing a hose or accumulator. Switching the engine off does not release hydraulic pressure.';
const refill='Close the bleed screw. Use only the fluid marked on the fitted steering/LAD reservoir; do not mix CHF 7.1, CHF 11S or ATF. Follow 330-12: with the engine off, fill about 25 mm below the rim, run the engine in ventilation and turn steering from lock to lock twice, then stop. Raise the rear safely, wait about two minutes and correct the level to no more than 25 mm above the screen base. Inspect for leaks throughout.';
const setHeight='Check both rear heights using the wheel/body table in 330-1. The Touring check uses 280 kg over the rear axle. Follow 330-11/12 if adjustment is needed: lock the centred valve lever with a 1/8 in (3.175 mm) pin, set the link to fit without loading the lever, then secure a new link nut to 9 Nm and remove the pin. Unload, let it settle, reload and verify both sides. Keep clear while the car changes height.';
const unionTools='Flare-nut wrench matched to the actual union and a backup wrench; the checked source does not state its across-flats size. Drain pan and clean hydraulic caps.';
const frame=[sls('regulator'),sls('accumulator-left'),sls('accumulator-right')];

function base(transmission:Transmission,operation:Operation,settings:Omit<AssemblyProcedure,'id'|'modelId'|'minimumRevision'|'prefix'|'engines'>):AssemblyProcedure {
 return {...settings,catalogParts:settings.catalogParts??settings.parts,id:`e34-touring-${transmission}-${operation}`,modelId:model(transmission),minimumRevision:2125,prefix:'',engines:['M60']};
}

function brakeService(transmission:Transmission,axle:'front'|'rear',side:Side):AssemblyProcedure {
 const original=axle==='front'?frontBrakeService:e34RearBrakeService;
 const mirror=axle==='front'?side==='right':side==='left';
 const suffix=side==='left'?'1':'-1';
 const sensorFitted=axle==='front'?side==='left':side==='right';
 const parking:Record<string,string>={'hold-downs':'hold-forward','return-springs':'return-upper','adjuster':'adjuster','expanding-lock':'expander'};
 function id(part:string):string|null {
  const full=part.includes(':')?part:original.prefix+part;
  if(/wear-sensor$/.test(full)&&!sensorFitted)return null;
  if(axle==='front')return full.replace('wheel:front-left','wheel:front-'+side)
   .replace(/-front-1$/,'-front-'+suffix).replace('e34brake:front-left-','touringbrake:front-'+side+'-');
  const key=full.replace('e34brake:parking-right-','');
  if(key!==full)return 'touringbrake:rear-'+side+'-'+parking[key];
  return full.replace('wheel:rear-right','wheel:rear-'+side).replace(/-rear--1$/,'-rear-'+suffix)
   .replace('e34sys:parking-brake-shoes--1','e34sys:parking-brake-shoes-'+suffix)
   .replace('e34brake:rear-right-','touringbrake:rear-'+side+'-');
 }
 const ids=(parts:readonly string[]|undefined)=>parts?.flatMap(p=>id(p)?[id(p)!]:[]);
 const shifts=(values:AssemblyStep['move'])=>values?.flatMap(([part,shift])=>id(part)?[[id(part)!,[shift[0],shift[1],shift[2]*(mirror?-1:1)] as Vec] as [string,Vec]]:[]);
 const steps=original.steps.map((step):AssemblyStep=>{
  const next={...step,focus:ids(step.focus)!,access:ids(step.access),frame:ids(step.frame),move:shifts(step.move),
   rotateZ:step.rotateZ?.flatMap(([part,angle])=>id(part)?[[id(part)!,angle*(mirror?-1:1)] as [string,number]]:[])};
  next.description=next.description.replace(/1995 525i(?: Sedan)?/g,'1995 530i Touring')
   .replace('left front ATE service',side+' front ATE service');
  if(!sensorFitted&&/Unplug.*sensor/i.test(step.action))Object.assign(next,{action:'Inspect the brake hose and pad installation',
   description:'This corner has no factory pad-wear probe. Inspect the hose, pad seating and visible retaining parts before releasing the caliper.',focus:['e34sys:brake-caliper-'+axle+'-'+suffix],move:[]});
  if(!sensorFitted){
   next.action=next.action.replace(' and wear sensor','').replace(' and connect the sensor','');
   next.description=next.description.replace('Fit the right rear probe to the pad.','There is no pad-wear probe on this corner.')
    .replace('Release the wear probe from the inner pad. ','').replace('Release the sensor from the inner pad. ','')
    .replace('Replace a triggered or damaged sensor.','')
    .replace('Route the sensor lead through the original holders and leave enough slack for steering. ','')
    .replace('and the wear-sensor wire will clear the wheel','and all retaining hardware will clear the wheel')
    .replace('and reconnect the wear sensor','').replace('Reconnect the wear sensor.','');
  }
  return next;
 });
 return base(transmission,`${axle}-brakes-${side}`,{...original,prefix:undefined,
  scope:original.scope,parts:ids(original.parts)!,steps,side,entryView:[original.entryView[0],original.entryView[1],Math.abs(original.entryView[2])*(side==='left'?-1:1)],
  guide:`e34-touring-${axle}-brakes-${side}`,topic:`e34-touring-${axle}-brakes-${side}`,
  before:`1995 E34 530i Touring, M60B30, ${side} ${axle} corner. ${axle==='front'?'302 × 22 mm ventilated front discs and ATE calipers.':'300 × 10 mm solid rear discs, ATE calipers and 180 mm parking-brake drums.'} Confirm the fitted brakes; work on both sides of the axle.`,
  catalogParts:ids(original.catalogParts??original.parts),
  supplies:axle==='front'?['Two matched 302 × 22 mm front discs; BMW 34116756534 is the retained catalog replacement.','ATE axle pad set for the actual carrier; 34351179820 wear sensor at the left front if damaged or triggered.','Specified new locking hardware and damaged clips, caps or boots.']
   :['Two matched 300 × 10 mm rear discs; retained catalog replacement 34216756537.','Matching ATE rear pad set and 180 mm parking-brake shoes, springs and retainers as required.','New M10 × 26.5 micro-encapsulated carrier bolts 34203414763 where specified; inspect the right rear wear sensor.'],
  completed:`${side[0].toUpperCase()+side.slice(1)} ${axle} assembly refitted. Complete the other side, establish a firm pedal, check fluid level and leaks, and verify free rotation and parking-brake operation before moving.`,
 } as Omit<AssemblyProcedure,'id'|'modelId'|'minimumRevision'|'prefix'|'engines'>);
}

function strutService(transmission:Transmission,side:Side):AssemblyProcedure {
 const sign=side==='left'?-1:1,suffix=side==='left'?'1':'-1',strut='e34sys:rear-damper-'+suffix,
  spring='e34sys:rear-coil-spring-'+suffix,wheel='wheel:rear-'+side,prefix='strut-'+side+'-',
  p=(key:string)=>sls(prefix+key),trim=['touring:cargo-access-'+side,'touring:strut-tower-cover-'+side],
  upper=[0,1,2].map(i=>p('mount-nut-'+i)),mount=[p('mount'),p('rod-nut')],
  seats=['lower','upper'].flatMap(name=>[p(name+'-seat'),p(name+'-pad')]),
  internals=[p('rod'),p('boot'),p('bump-stop')],unit=[strut,spring,...upper,...mount,...seats,...internals],lower=p('lower-bolt'),
  hose=sls('strut-hose-'+side),unions=[sls('strut-hose-'+side+'-union-0'),sls('strut-hose-'+side+'-union-1')],
  off:Vec=[-.18,-.08,sign*.57],table:Vec=[-.12,.03,sign*.68];
 const steps:AssemblyStep[]=[
  {action:'Identify the hydraulic strut and support the car',focus:[strut,spring],frame:[strut,spring],panels:[['touring:tailgate',true]],description:support+' Identify the hydraulic strut, hose, spring markings and replacement specification. Replace dampers and springs in axle pairs.',tools:'Rated lift or stands, wheel chocks, separate arm support; light and labels.',manual:source.strut},
  {action:'Release stored LAD pressure',focus:[sls('regulator'),sls('bleed-screw')],frame,description:depressurize,tools:unionTools,manual:source.hydraulic},
  {action:'Remove the rear wheel',focus:[wheel],move:move([wheel],[.38,0,sign*.27]),description:'With the car securely supported, remove the wheel. Keep the arm independently supported; do not let it drop when the strut is released.',tools:'17 mm socket for the original wheel bolts.',manual:source.strut},
  {action:'Disconnect and cap the strut pressure hose',focus:[hose,...unions],move:move([hose,...unions],[.12,.04,-sign*.15]),description:'Confirm pressure is discharged. Put the drain pan under the strut, counterhold the fitting and release its lower hydraulic connection. Cap the open ends immediately.',tools:unionTools,manual:source.strut},
  {action:'Expose the Touring upper strut mounting',focus:trim,access:trim,move:move(trim,[.12,.14,-sign*.22]),description:'Release the Touring luggage-side access trim and lift the tower cover. Preserve its retaining tabs and seals. The sedan rear-seat access route is not used here.',tools:'Plastic trim tool; driver matched to the fitted trim fasteners.',manual:source.strut},
  {action:'Release the three upper mount nuts',focus:upper,access:upper,move:move(upper,[.03,.10,sign*.12]),description:'Support the complete strut from below. Remove the three outer body-mount nuts. Leave the central piston-rod nut tightened while the spring remains loaded.',tools:'13 mm socket, extension and low-range torque wrench for original M8 nuts.',manual:source.strut},
  {action:'Release the lower mounting bolt',focus:[lower,strut],move:move([lower],[0,0,sign*.13]),description:'Keep the arm and strut supported. Remove the lower M14 bolt and washer without allowing the trailing arm to fall.',tools:'22 mm socket and counterhold for the factory lower mounting.',manual:source.strut},
  {action:'Withdraw the complete hydraulic strut',focus:unit,access:[strut],move:move(unit,off),description:'Withdraw the assembly clear of the wheelhouse and capped hose. Keep the hydraulic strut upright. A new complete strut can be installed without dismantling a loaded spring.',tools:'Independent strut support and a clear bench.',manual:source.strut},
  {action:'Restrain the spring at the bench',focus:[spring,p('rod-nut')],frame:[spring,...mount],scaleY:[[spring,.72]],description:'Use a suitable spring compressor on opposing coils, with the assembly held securely. Compress evenly until both seats are unloaded. Do not release the rod nut while the spring still bears on a seat.',tools:'Rated external coil-spring compressor suitable for this spring and a secure holding fixture.',manual:source.strutRefit},
  {action:'Remove the rod nut and upper seat',focus:[p('rod-nut'),p('mount'),p('upper-seat'),p('upper-pad')],move:move([p('rod-nut'),p('mount'),p('upper-seat'),p('upper-pad')],[table[0],table[1]+.20,table[2]]),description:'Counterhold the rod with the correct flats/tool and remove the central nut, washer, mount and upper seat. Keep the compressed spring restrained.',tools:'Pass-through socket matched to the fitted LAD M12 × 1.5 locknut and rod counterhold; the checked catalog does not establish the across-flats size. No impact wrench.',manual:source.strutRefit},
  {action:'Lift off the restrained spring and protective parts',focus:[spring,...seats,...internals],move:[...move([spring],[table[0]-.12,table[1],table[2]]),...move([p('boot'),p('bump-stop')],[table[0]+.10,table[1],table[2]])],description:'Lift the restrained spring clear. Inspect its coating, end coils, seats, rubber pads, protective tube, bump stop and mount. Check the hydraulic housing and unions for leakage or damage. Do not open the sealed LAD module or accumulator.',tools:'Light; approved spring compressor retained on the spring.',manual:source.strutRefit},
  {action:'Assemble the strut with matched seats and new locking nut',focus:unit,move:move(unit,off),description:'Fit the protective parts, spring and pads in their recorded orientation. Seat both coil ends against their stops. Fit the mount, washer and a new central locking nut; counterhold the rod and tighten the E34 rod nut to 25 Nm before releasing the compressor.',tools:'Rod counterhold, matching pass-through socket and torque wrench covering 25 Nm.',manual:source.strutNut},
  {action:'Release the compressor and offer the strut to the body',focus:unit,scaleY:[[spring,1]],move:move(unit),description:'Release the compressor evenly and confirm both spring ends remain seated. Offer the upright assembly to the body with a new upper mounting gasket. Fit new outer mount nuts and tighten to 22 Nm.',tools:'Spring compressor; 13 mm socket and torque wrench covering 22 Nm.',manual:source.strut},
  {action:'Reconnect the lower eye and hydraulic hose',focus:[lower,hose,...unions],move:move([lower,hose,...unions]),description:'Install the lower bolt loosely. Reconnect the clean hydraulic line to the strut and tighten its specified connection to 14 Nm. Do not apply the 20 Nm regulator-line value to the strut union.',tools:unionTools+' Torque tool covering 14 Nm; account for any inline adapter length.',manual:source.strutRefit},
  {action:'Restore the wheel and tighten at normal ride position',focus:[wheel,lower],move:move([wheel]),description:'Refit the wheel and tighten original wheel bolts in a cross pattern to 100 ± 10 Nm. Set the car to the manual’s normal loaded position before final-tightening the lower strut bolt to 127 Nm.',tools:'17 mm and 22 mm sockets; torque wrench covering 100–127 Nm; suitable loaded-height support.',manual:source.strutRefit},
  {action:'Fill, bleed and verify the Touring ride height',focus:[sls('reservoir'),sls('regulator'),strut],frame:[sls('reservoir'),...frame],description:refill+' '+setHeight,tools:'Correct marked hydraulic fluid, clean funnel, ruler, safe ballast, 1/8 in centring pin and 10 mm wrench for the original M6 link nut.',manual:source.bleed},
  {action:'Refit cargo trim and record the repair',focus:trim,move:move(trim),panels:[['touring:tailgate',false]],description:'Recheck the hose with the suspension loaded and unloaded: it must not twist, stretch or rub the wheel or arm. Restore the access trim and cap. Recheck for leaks, loaded height and abnormal noise, then record parts, fluid, date and mileage in My Garage.',manual:source.strutRefit},
 ];
 return base(transmission,`sls-strut-${side}`,{scope:'system:touring-level-control',relatedScopes:['system:rear-suspension','system:luggage-trim'],
  title:'Hydraulic rear strut and spring service',side,guide:'e34-touring-sls-strut-'+side,topic:'e34-touring-sls-strut-'+side,
  before:'1995 530i Touring with factory hydraulic LAD rear suspension, without an aftermarket suspension conversion. Confirm the strut, spring and fluid markings before starting.',
  entryView:[-.55,.50,sign*1.5],clearanceAxis:'z',parts:[...unit,lower,hose,...unions,...trim,wheel],steps,
  manuals:[source.strut,source.strutRefit,source.strutNut,source.hydraulic,source.bleed,source.height],
  supplies:['Matched Touring LAD strut and spring specification; replace dampers/springs in axle pairs.','New upper mount gasket, three body-mount self-locking nuts and piston-rod self-locking nut for each serviced strut.','Pads, bump stop and protective tube if damaged; hydraulic seals and the fluid marked on the actual reservoir.'],
  completed:'Strut, spring, hydraulic connection and trim refitted. Both sides must pass the leak, hose-clearance and loaded-height checks before driving.'});
}

function accumulatorService(transmission:Transmission,side:Side):AssemblyProcedure {
 const sign=side==='left'?-1:1,body=sls('accumulator-'+side),bracket=body+'-bracket',bolts=[0,1,2].map(i=>body+'-mount-'+i),
  isolators=[0,1,2].flatMap(i=>['grommet','sleeve','washer'].map(key=>body+'-'+key+'-'+i)),
  hoses=[sls('strut-hose-'+side),sls('valve-feed-'+side)],unions=hoses.flatMap(h=>[h+'-union-0',h+'-union-1']),unit=[body,bracket,...bolts,...isolators];
 const steps:AssemblyStep[]=[
  {action:'Identify the accumulator and support the car',focus:[body,...frame],frame,description:support+' Inspect both accumulators and their brackets. A failed gas charge requires replacement; do not drill, heat, open or attempt to recharge the sealed vessel.',tools:'Rated lift/stands, wheel chocks, light and drain pan.',manual:source.hydraulic},
  {action:'Discharge the hydraulic circuit',focus:[sls('bleed-screw'),sls('regulator')],frame,description:depressurize,tools:unionTools,manual:source.hydraulic},
  {action:'Release and cap the hydraulic connections',focus:[body,...hoses,...unions],move:move([...hoses,...unions],[.08,.03,sign*.14]),description:'Catch residual fluid. Mark the hard line and strut hose, counterhold their fittings and disconnect them only after pressure has discharged. Cap each opening against dirt.',tools:unionTools,manual:source.hydraulic},
  {action:'Release the accumulator mounting hardware',focus:bolts,move:move(bolts,[.03,-.06,sign*.10]),description:'Support the vessel and bracket while removing the original M6 mounting nuts. Preserve the rubber isolators and spacer sleeves for inspection.',tools:'10 mm socket/counterhold for the original M6 mounting hardware.',manual:source.hydraulic},
  {action:'Remove and inspect the pressure vessel and bracket',focus:[body,bracket,...isolators],access:[body],move:move([body,bracket,...isolators],[-.10,-.14,sign*.28]),description:'Remove the vessel without striking it. Check the bracket, isolators, sleeves and pipe ends. Compare the replacement’s ports, rating and application before fitting it.',tools:'Independent support and light.',manual:source.hydraulic},
  {action:'Fit the matching accumulator and bracket',focus:unit,move:move(unit),description:'Seat the vessel, bracket, isolators and sleeves without stressing a pipe. Install new M6 self-locking mounting nuts and tighten the specified bracket mounting to 9 Nm.',tools:'10 mm socket and calibrated low-range torque wrench covering 9 Nm.',manual:source.hydraulic},
  {action:'Reconnect the lines with their applicable torque',focus:[...hoses,...unions],move:move([...hoses,...unions]),description:'Start every clean union by hand. The manual lists 20 Nm for the hydraulic line/hose connections in the accumulator procedure. The distinct strut-end union is 14 Nm when disturbed. Counterhold the component and follow the actual fitting specification.',tools:unionTools+' Torque tool covering 14–20 Nm.',manual:source.hydraulic},
  {action:'Fill, bleed, settle and check height',focus:[body,sls('reservoir'),sls('regulator')],frame:[sls('reservoir'),...frame],description:refill+' '+setHeight,tools:'Correct marked fluid, clean funnel, ruler, safe ballast and 1/8 in centring pin if adjustment is needed.',manual:source.bleed},
  {action:'Check both sides and save the service record',focus:[body,...frame],frame,description:'Confirm no hydraulic leaks, damaged supports or rubbing hoses. Recheck ride quality and both loaded heights. Record the accumulator identification, renewed hardware, fluid and inspection results in My Garage.',manual:source.hydraulic},
 ];
 return base(transmission,`sls-accumulator-${side}`,{scope:'system:touring-level-control',title:'LAD pressure accumulator replacement',side,
  guide:'e34-touring-sls-accumulator-'+side,topic:'e34-touring-sls-accumulator-'+side,
  before:'E34 530i Touring with hydraulic LAD. Pressure accumulators remain charged after the engine is stopped; depressurization is mandatory before opening the circuit.',
  entryView:[-.45,-.5,sign*1.5],clearanceAxis:'z',parts:[...unit,...hoses,...unions,...frame],steps,manuals:[source.hydraulic,source.bleed,source.height],
  supplies:['Pressure accumulator matched to the actual Touring hydraulic installation.','New M6 locking nuts; damaged isolation grommets or spacers; correct fitting seals and reservoir-marked hydraulic fluid.'],
  completed:'Accumulator and connections refitted. Both sides pass the leak and loaded-height checks; service details can be recorded in My Garage.'});
}

function regulatorService(transmission:Transmission):AssemblyProcedure {
 const muffler='installed-m60b30-'+(transmission==='auto'?'zf-5hp18':'zf-s5d310z')+':rear-muffler';
 const unit=['regulator','regulator-bracket','regulator-lever','bleed-screw'].map(sls),bolts=[0,1].map(i=>sls('regulator-mount-'+i)),
  link=[sls('control-link'),sls('link-locknut'),sls('stabilizer-link-pivot'),sls('stabilizer-link-nut')],lines=['pressure-line','return-line','valve-feed-left','valve-feed-right'].map(sls),
  connectors=lines.flatMap(id=>[id+'-union-0',id+'-union-1']),stabilizer=['e34sys:rear-antiroll-bar',sls('stabilizer-clamp')],linkFrame=[...stabilizer,...unit,...link];
 const steps:AssemblyStep[]=[
  {action:'Support the car and inspect the height-control linkage',focus:[...unit,...link],frame:linkFrame,description:support+' Check the stabilizer clamp and link before condemning the valve. Label the four hydraulic branches.',tools:'Rated supports, light, labels and drain pan.',manual:source.hydraulic},
  {action:'Discharge stored hydraulic pressure',focus:[sls('bleed-screw')],description:depressurize,tools:unionTools,manual:source.hydraulic},
  {action:'Support and lower the rear exhaust for access',focus:[muffler],access:[muffler],move:move([muffler],[0,-.24,0]),description:'Support the exhaust and follow Group 180 to remove the rear pipe/muffler where it obstructs the valve. Release its joints and hangers in the documented order. Do not suspend it from another joint.',tools:'Independent exhaust support and the tools specified for the fitted exhaust clamps and hangers.',manual:source.exhaust},
  {action:'Disconnect the regulator link and hydraulic branches',focus:[...link,...lines,...connectors],move:[...move(link,[.06,-.08,0]),...move([...lines,...connectors],[.07,-.06,-.10])],description:'With pressure released, mark the link’s length and orientation, then release its M6 retaining nuts and pivot bolt. Preserve the adjustment until the height-setting step. Counterhold and disconnect the identified lines. Cap each opening; do not bend a hard line to clear the bracket.',tools:'10 mm wrench for the original M6 link nut; '+unionTools,manual:source.hydraulic},
  {action:'Remove the regulator and bracket',focus:[...unit,...bolts],access:unit,move:move([...unit,...bolts],[-.15,-.13,-.27]),description:'Support the valve while releasing its bracket hardware. Remove the assembly, then separate the valve from its bracket only if replacement requires it. Clean the mounting and sealing faces.',tools:'10 mm socket for the illustrated M6 bracket; verify the hardware on the actual car.',manual:source.hydraulic},
  {action:'Mount the valve and reconnect the marked branches',focus:[...unit,...bolts,...lines,...connectors],move:move([...unit,...bolts,...lines,...connectors]),description:'Use new locking nuts. Tighten the illustrated M6 bracket fasteners to 9 Nm; an M8 bracket variant is 22 Nm. Tighten the specified regulator line connections to 20 Nm with a counterhold. Restore all line supports.',tools:'10 mm socket for the M6 bracket; torque tools covering 9–22 Nm; '+unionTools,manual:source.hydraulic},
  {action:'Restore the exhaust and bleed the circuit',focus:[muffler,sls('reservoir')],move:move([muffler]),description:'Refit the exhaust with its specified seals, supports and clearance before operating the car. '+refill,tools:'Exhaust tools from Group 180; correct hydraulic fluid and clean funnel.',manual:source.bleed},
  {action:'Set the Touring height and reconnect the control link',focus:link,move:move(link),description:setHeight,tools:'1/8 in (3.175 mm) centring pin, 10 mm wrench, low-range torque wrench, ruler and secure 280 kg ballast.',manual:source.bleed},
  {action:'Verify response, leaks and clearance',focus:[...unit,...link],frame:linkFrame,description:'Verify both loaded heights and the linkage’s free movement. Check every union, pipe clip and exhaust clearance. Record the valve, hardware and fluid used. Stop for asymmetric height, a leak or uncontrolled movement.',manual:source.height},
 ];
 return base(transmission,'sls-regulator',{scope:'system:touring-level-control',title:'LAD height regulator removal and refit',guide:'e34-touring-sls-regulator',topic:'e34-touring-sls-regulator',
  before:'1995 530i Touring hydraulic LAD regulator and mechanical stabilizer-bar linkage. The illustrated bracket uses M6 mounting hardware.',entryView:[-.4,-.7,-1.4],clearanceAxis:'z',parts:[...stabilizer,...unit,...bolts,...link,...lines,...connectors],steps,
  manuals:[source.hydraulic,source.bleed,source.height,source.exhaust],supplies:['Correct Touring LAD regulator, fitting seals and new link/bracket locking nuts.','Reservoir-marked hydraulic fluid and exhaust sealing/support parts required for the actual installation.'],completed:'Regulator, linkage, hydraulic branches and exhaust refitted. Both loaded heights, hydraulic response and leak checks are complete.'});
}

function gearboxService(transmission:Transmission):AssemblyProcedure {
 if(transmission==='manual'){
  const fill='zf-s5d310z:fill-plug',drain='zf-s5d310z:drain-plug',parts=['zf-s5d310z:case',fill,drain];
  return base(transmission,'gearbox-fluid',{scope:'system:touring-manual-gearbox',title:'ZF S5D 310Z oil service',guide:'e34-touring-zf-manual-oil',topic:'e34-touring-zf-manual-oil',entryView:[-.4,-1,1.4],clearanceAxis:'y',parts,
   before:'1995 530i Touring with ZF S5D 310Z. Verify the transmission label and plug type; this sequence shows original 17 mm external-hex plugs.',
   manuals:[source.manualOil,source.manualOilRefit],supplies:['Lubricant approved for the actual gearbox label. The S5D 310Z reference service quantity is 1.2 litres; the lower fill-hole edge sets the level.','Replacement plug/sealing arrangement if required for the installed variant.'],
   steps:[
    {action:'Identify the gearbox and lubricant',focus:parts,description:'Read the gearbox identification and fluid label. The original ATF application has 17 mm external-hex plugs and a red ATF-OIL label. Match a different label to its approved fluid. Warm the lubricant briefly, stop the engine and secure the car level.',tools:'Rated level lift/stands, wheel chocks, light and correct lubricant.',manual:source.manualOil},
    {action:'Release the fill plug first',focus:[fill],move:move([fill],[0,.02,.12]),description:'Clean around the fill port and make sure the fill plug can be removed before draining the gearbox. Do not proceed with a seized or damaged fill port.',tools:'17 mm six-point socket for the original external-hex plug.',manual:source.manualOil},
    {action:'Drain and inspect the oil',focus:[drain],move:move([drain],[0,-.10,0]),description:'Put a drain pan beneath the lower plug, remove it and allow the gearbox to drain. Inspect the oil, plug and threads. Stop for substantial metal, damaged threads or unusual contamination.',tools:'17 mm socket, drain pan and gloves.',manual:source.manualOilRefit},
    {action:'Refit the drain plug',focus:[drain],move:move([drain]),description:'Clean and refit the correct plug/sealing arrangement. Start by hand and tighten the S5D 310Z plug to 50 Nm.',tools:'17 mm socket and torque wrench covering 50 Nm.',manual:source.manualOilRefit},
    {action:'Fill the level gearbox',focus:['zf-s5d310z:case',fill],description:'Pump the approved lubricant slowly into the side port until it reaches the lower edge and begins to overflow. About 1.2 litres is the reference quantity; do not use quantity alone to set the level.',tools:'Clean lubricant pump and the fluid approved for the label.',manual:source.manualOilRefit},
    {action:'Close the fill port and check for leaks',focus:[fill],move:move([fill]),description:'Start the fill plug by hand and tighten the original S5D 310Z plug to 50 Nm. Clean residual oil, restore any access trim and check both plugs for leaks. Record the fluid specification, date and mileage in My Garage.',tools:'17 mm socket and torque wrench covering 50 Nm.',manual:source.manualOilRefit},
   ],completed:'Correct fluid level established with the gearbox level, both plugs refitted to specification and no leaks found.'});
 }
 const p=(id:string)=>'zf-5hp18:'+id,bolts=Array.from({length:8},(_,i)=>p('pan-bolt-'+i)),clamps=Array.from({length:8},(_,i)=>p('pan-clamp-'+i)),
  screws=Array.from({length:3},(_,i)=>p('filter-screw-'+i)),magnets=[p('magnet-0'),p('magnet-1')],
  pan=[p('oil-pan'),p('pan-fill-plug'),p('pan-fill-seal'),...magnets],filter=[p('oil-filter'),p('filter-seal')],
  drain=[p('pan-drain-plug'),p('pan-drain-seal')],filler=[p('pan-fill-plug'),p('pan-fill-seal')];
 return base(transmission,'gearbox-fluid',{scope:'system:touring-automatic-gearbox',title:'ZF 5HP18 pan and filter service',guide:'e34-touring-zf-5hp18-pan',topic:'e34-touring-zf-5hp18-pan',entryView:[.5,-1,1.3],clearanceAxis:'y',parts:[p('case'),p('valve-body')],catalogParts:[...pan,p('pan-gasket'),...filter,...drain],
  before:'1995 530i Touring with A5S 310Z / ZF 5HP18, pressed-steel sump and eight M6 × 37 clamp bolts. Read the tag and actual fluid specification. GM A4S 310R and ZF 5HP30 procedures do not apply.',
  manuals:[source.pan,source.panRefit,source.zf,source.strainerTorque,source.zfRepair,source.fillTorque],supplies:['5HP18 strainer and outlet O-ring, matched to the gearbox tag; BMW filter-kit reference 24341422513.','Profile sump gasket 24111219127; drain ring A10 × 14 (24111421508) and fill ring A30 × 36 (24111219126).','ATF approved for the installed transmission tag; pump and temperature measurement are required.','Renew damaged M6 × 37 clamp bolts 24111217130 and preserve the two clamp shapes and both magnets.'],
  steps:[
   {action:'Identify the 5HP18 and prepare a level work area',focus:[p('case'),p('oil-pan')],description:'Confirm A5S 310Z / 5HP18 on the gearbox tag, the actual fluid approval and all replacement seals. Secure the unloaded car level on a lift or suitable stands. Let the gearbox cool to a safe handling temperature. Keep the engine off while draining and opening the sump.',tools:'Rated level supports, chocks, drain pan, gloves and gearbox-temperature readout.',manual:source.pan},
   {action:'Check fill access before draining',focus:filler,move:move(filler,[0,-.08,.06]),description:'Clean both plug areas. Confirm the large M30 × 1.5 fill plug can be released before draining. Its original internal drive is 17 mm; inspect the fitted replacement before applying force.',tools:'17 mm hex bit for the original fill plug.',manual:source.zf},
   {action:'Remove the drain plug and sealing ring',focus:drain,move:move(drain,[.08,-.12,0]),description:'Place the drain pan below the M10 × 1 drain. Release its 5 mm internal-hex plug, retain the old ring for comparison and collect the fluid. Hot ATF can scald.',tools:'5 mm hex bit and drain pan.',manual:source.pan},
   {action:'Release the eight sump clamp bolts and clamps',focus:[...bolts,...clamps],move:[...move(bolts,[0,-.08,.20]),...move(clamps,[.07,-.05,.24])],description:'Support the pan, then release all eight M6 × 37 bolts and separate clamping brackets. Photograph each clamp position; the catalog lists three of one bracket and five of the other. Catch fluid remaining in the pan.',tools:'10 mm socket for the original M6 hex-head bolts, extension and pan support.',manual:source.zf},
   {action:'Lower the pan and separate the gasket',focus:[p('oil-pan'),p('pan-gasket')],access:[p('oil-pan')],move:[...move(pan,[.10,-.19,.25]),...move([p('pan-gasket')],[-.06,-.13,.28])],description:'Lower the pan without tipping fluid onto yourself. Remove the old profile gasket. Keep the pan, two magnets and all clamps for inspection; the valve body stays on the transmission.',tools:'Pan support and lint-free cloths.',manual:source.pan},
   {action:'Release the strainer screws',focus:screws,move:move(screws,[-.08,-.11,-.17]),description:'Support the filter and remove its three M5 × 14 screws. Keep them separate from the valve-body screws; do not loosen the valve-body casting for this service.',tools:'TX27 Torx bit for the original ZF strainer screws; confirm the fitted screw drive.',manual:source.zfRepair},
   {action:'Lower the filter and outlet seal',focus:filter,move:move(filter,[-.10,-.13,-.20]),description:'Lower the strainer and retrieve its outlet O-ring. Make sure an old seal has not remained in the valve-body bore. Keep dirt and cloth fibres out of the opening.',tools:'Nonmetallic O-ring pick if needed; lint-free cloths.',manual:source.pan},
   {action:'Clean the sump and both magnets',focus:magnets,move:move(magnets,[.10,-.10,.32]),description:'Clean the pan and magnets without abrasive debris. Inspect deposits, the flange, clamp seats and plug threads. Stop for substantial metal, damaged sealing faces or burnt debris requiring diagnosis.',tools:'Lint-free cloths and suitable residue-free cleaning materials.',manual:source.panRefit},
   {action:'Fit the new filter, O-ring and screws',focus:[...filter,...screws],move:move([...filter,...screws]),description:'Fit the matching new O-ring and strainer without doubling a seal or pinching it. Start all three screws by hand. BMW TIS 24 31, 2AZ specifies 6 Nm for the A5S 310Z strainer. Earlier Bentley and ZF editions give 5 Nm and 8 Nm respectively; use the linked BMW application table for original hardware and check replacement-kit instructions before tightening.',tools:'TX27 Torx bit and calibrated low-range torque tool covering 6 Nm.',manual:source.strainerTorque},
   {action:'Seat the magnets, new gasket and sump',focus:[...pan,p('pan-gasket')],move:move([...pan,p('pan-gasket')]),description:'Seat both clean magnets in their original positions. Align a new profile gasket and raise the pan squarely. Do not add unspecified sealant or distort the flange.',tools:'Pan support and new gasket.',manual:source.panRefit},
   {action:'Restore the eight clamps and tighten the sump',focus:[...bolts,...clamps],move:move([...bolts,...clamps]),description:'Restore each straight or corner clamp to its recorded position with the short leg bearing on the pan. Start all eight bolts by hand and tighten evenly to 6 Nm for the A5S 310Z M6 sump hardware.',tools:'10 mm socket and calibrated low-range torque wrench covering 6 Nm.',manual:source.panRefit},
   {action:'Refit the drain plug with a new ring',focus:drain,move:move(drain),description:'Fit the matching new A10 × 14 drain seal. Start the original M10 × 1 drain plug by hand and tighten to 16 Nm.',tools:'5 mm hex bit and torque wrench covering 16 Nm.',manual:source.panRefit},
   {action:'Fill and establish the warm ATF level',focus:filler,move:move(filler,[0,-.08,.06]),description:'With the unloaded car level, prefill with the tag-approved ATF. Follow the linked A5S 310Z procedure with ventilation, the transmission in neutral and the engine idling for the final level check. Monitor ATF temperature: Bentley specifies 30–55°C. Add fluid until it just runs from the fill opening. Keep clear of hot surfaces and moving parts; do not guess the level from a fixed quantity.',tools:'Clean ATF pump, correct ATF and a scan tool able to read gearbox-fluid temperature.',manual:source.panRefit},
   {action:'Close the fill port and verify the repair',focus:filler,move:move(filler),description:'Fit a new A30 × 36 fill seal. BMW TIS lists 100 Nm for the original A5S 310Z fill plug; confirm the actual plug and pan before tightening. Stop the engine after completing the level procedure, clean residual ATF and inspect both plugs, the gasket and cooler connections for leaks. Record the fluid specification, filter, date and mileage.',tools:'17 mm hex bit and torque wrench covering 100 Nm for the original M30 fill plug.',manual:source.fillTorque},
  ],completed:'5HP18 sump, clamps, filter and seals refitted. Correct warm fluid level established and leak checks completed; record the service in My Garage.'});
}

export const touringServices=Object.fromEntries((['auto','manual'] as const).flatMap(transmission=>[
 ...(['left','right'] as const).flatMap(side=>[brakeService(transmission,'front',side),brakeService(transmission,'rear',side),strutService(transmission,side),accumulatorService(transmission,side)]),
 regulatorService(transmission),gearboxService(transmission),
]).map(job=>[job.id,job])) as Record<TouringServiceId,AssemblyProcedure>;

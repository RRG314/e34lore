import {e36MaintenanceGuides} from '../../series/e36-maintenance-guides';
import type {AssemblyProcedure,AssemblyStep,ManualLink} from './assembly-service';
import type {E36Procedure} from './e36-chassis-service';
import type {Vec} from './model';

export type E36MaintenanceServiceId='e36-engine-oil'|'e36-coolant-service'|'e36-thermostat'|'e36-differential-oil';
type Motion=Pick<AssemblyStep,'focus'|'move'|'access'|'panels'|'frame'>;
const move=(ids:string[],offset:Vec=[0,0,0]):[string,Vec][]=>ids.map(id=>[id,offset]);
const hood='e36body:hood',housing='m50:thermostat-housing';
const filter=['e36engine:filter-bolt','e36engine:filter-cover','m50:oil-filter-element','e36engine:filter-seal'];
const drain=['e36engine:oil-drain','e36engine:oil-drain-seal'];
const fan=['e36bay:cooling-fan','e36bay:fan-clutch','e36bay:fan-shroud'];
const bolts=[1,2,3].map(i=>'e36bay:thermostat-bolt-'+i).concat('e36bay:thermostat-lifting-bolt');
const hoses=['e36bay:upper-hose','e36bay:lower-hose'],clamps=hoses.flatMap(id=>[id+'-clamp-1',id+'-clamp-2']);
const thermostat=['m50:thermostat','e36bay:thermostat-seal','e36bay:thermostat-gasket'];
const diffFill=['e36axle:differential-fill','e36axle:differential-fill-seal'];
const diffDrain=['e36axle:differential-drain','e36axle:differential-drain-seal'];
const cap='e36bay:pressure-cap',vent='e36bay:radiator-bleed',radiatorDrain='e36bay:radiator-drain',blockDrain='e36bay:block-drain';
const motions:Record<E36MaintenanceServiceId,Motion[]>={
 'e36-engine-oil':[
  {focus:['m50:oil-filter-housing','e36engine:rear-sump'],panels:[[hood,true]]},
  {focus:filter,access:filter,move:[...move([filter[0]],[0,.32,-.18]),...move(filter.slice(1),[0,.21,-.12])]},
  {focus:drain,move:move(drain,[0,-.15,-.25])},
  {focus:[...filter,...drain],move:move([...filter,...drain])},
  {focus:['e36engine:filter-bolt',...drain]},
  {focus:['m50:oil-filler-cap'],move:move(['m50:oil-filler-cap'])},
  {focus:['m50:oil-filter-housing','e36engine:rear-sump'],move:move(['m50:oil-filler-cap']),panels:[[hood,false]]},
 ],
 'e36-coolant-service':[
  {focus:[cap,vent],panels:[[hood,true]],move:move([cap],[0,.15,0])},
  {focus:[radiatorDrain],move:move([radiatorDrain],[.14,-.05,0])},
  {focus:[blockDrain],move:[...move([radiatorDrain]),...move([blockDrain],[0,0,.15])]},
  {focus:[cap,vent],move:[...move([blockDrain]),...move([vent],[0,.13,0])]},
  {focus:[vent,cap],move:move([vent,cap])},
  {focus:['e36bay:expansion-tank','e36bay:radiator'],panels:[[hood,false]]},
 ],
 'e36-thermostat':[
  {focus:[housing,cap],panels:[[hood,true]]},
  {focus:fan,access:fan,move:move(fan,[.42,.38,-.10])},
  {focus:[...hoses,...clamps,bolts[3]],access:hoses,move:[...move(hoses,[.13,.20,.23]),...move(clamps,[.16,.22,.23]),...move([bolts[3]],[.20,.25,-.1])]},
  {focus:[housing,...bolts,...thermostat],move:[...move(bolts.slice(0,3),[.26,.13,-.1]),...move([housing],[.35,.15,0]),...move(thermostat,[.18,.24,-.18])]},
  {focus:thermostat,move:move(thermostat)},
  {focus:[housing,...bolts,...hoses,...clamps],move:move([housing,...bolts,...hoses,...clamps])},
  {focus:fan,move:move(fan)},
  {focus:[housing,'e36bay:expansion-tank'],panels:[[hood,false]]},
 ],
 'e36-differential-oil':[
  {focus:['e36axle:differential',...diffFill,...diffDrain]},
  {focus:diffFill,move:move(diffFill,[-.20,.08,-.14])},
  {focus:diffDrain,move:move(diffDrain,[-.2,-.12,.12])},
  {focus:diffDrain,move:move(diffDrain)},
  {focus:diffFill,move:move(diffFill)},
  {focus:['e36axle:differential',...diffFill,...diffDrain]},
 ],
};
export const e36MaintenanceServices=Object.fromEntries(Object.entries(motions).map(([id,poses])=>{
 const guide=e36MaintenanceGuides.find(g=>g.slug===id)!;
 if(!guide||guide.steps.length!==poses.length)throw Error('Maintenance animation does not match guide: '+id);
 const manuals:ManualLink[]=guide.evidence!.map(source=>({title:source.label,href:source.href}));
 const steps=guide.steps.map((step,index):AssemblyStep=>{
  const support=guide.jobSupport!.steps[index];
  return {...poses[index],frame:poses[index].frame??poses[index].focus,action:step.title,description:step.body,tools:support.tools.join('; ')||undefined,manual:{title:support.source.printed,href:support.source.href}};
 });
 const job:E36Procedure={id:id as E36MaintenanceServiceId,modelId:'e36-325i-coupe-manual',minimumRevision:55,scope:id==='e36-differential-oil'?'system:differential':id==='e36-engine-oil'?'system:engine':'system:cooling',topic:id,prefix:'',title:guide.title,entryView:id==='e36-differential-oil'?[-1.8,-.6,-1.2]:[2.1,1.4,-1.3],clearanceAxis:'x',parts:id==='e36-differential-oil'?['e36axle:differential']:id==='e36-engine-oil'?['m50:oil-filter-housing','e36engine:rear-sump']:['m50:cylinder-head','m50:water-pump','e36bay:radiator'],catalogParts:[...new Set(poses.flatMap(p=>p.focus))],steps,manuals,before:guide.applicability,supplies:guide.jobSupport!.requiredParts,completed:guide.steps.at(-1)!.check};
 if(id==='e36-thermostat')job.attachedParts={
  'e36bay:cooling-fan':[1,2,3].flatMap(i=>['e36bay:fan-screw-'+i,'e36bay:fan-washer-'+i]),
  'e36bay:fan-shroud':['e36bay:fan-shroud:rivet-left','e36bay:fan-shroud:rivet-right'],
 };
 return [id,job];
})) as Record<E36MaintenanceServiceId,E36Procedure>;

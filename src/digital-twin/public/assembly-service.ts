import {e34EngineHvacServices,type E34EngineHvacServiceId} from './e34-engine-hvac-service';
import {touringServices,type TouringServiceId} from './e34-touring-service';
import { coolantServices } from './coolant-service';
import { driveshaftServices } from './driveshaft-service';
import { rearFinalDriveServices } from './rear-final-drive-service';
import { rearWheelBearingServices, type RearWheelBearingServiceId } from './rear-wheel-bearing-service';
import { rearSuspensionServices, type RearSuspensionServiceId } from './rear-suspension-service';
import { e30CoolingFanService, e34CoolingFanService } from './fan-service';
import { frontAxleServices } from './front-axle-service';
import { frontHubServices, type FrontHubServiceId } from './front-hub-service';
import { airCleanerServices, type AirCleanerServiceId } from './air-cleaner-service';
import { e36Services, type E36ServiceId } from './e36-service';
import {e36CompactServices,type E36CompactServiceId} from './e36-compact-service';
import { e30RearBrakeService, e34RearBrakeService } from './rear-brake-service';
import { e30FrontBrakeService } from './e30-front-brake-service';
import { frontBrakeService } from './front-brake-service';
import { clutchService, getragService } from './getrag-service';
import type { ReferenceModel, Vec } from './model';

const sumpManual = {
  service: { title: 'Bentley 240-14 · ATF service', href: '/manual/240?pdf=250#job-a4s-310r-atf-service' },
  strainer: { title: 'BMW TIS 24 31 155 · Strainer', href: 'https://workshop-manuals.com/bmw/5_series_e34/525tds_m51_sal/2_repair_instructions/24__automatic_transmission_(aut)/31__oil_pump/2_ra__removing_and_installing_oil_strainer_in_shift_unit_(a4s_270__310r)/' },
  torque: { title: 'BMW torque tables · 24 11 and 24 31', href: 'https://www.e34chassis.com/wp-content/uploads/2023/08/bmw_torq.pdf' },
};

export type ManualLink = { title: string; href: string };

export type AssemblyPivot = { between: [string, string]; degrees: number };
export type ComponentRole = 'remove' | 'disconnect' | 'reposition' | 'inspect' | 'replace' | 'install' | 'reassemble' | 'open';

export type AssemblyStep = {
  action: string;
  description: string;
  focus: string[];
  move?: [string, Vec][];
  pivot?: AssemblyPivot & { parts: string[] };
  rotateX?: [string, number][];
  rotateZ?: [string, number][];
  scaleY?: [string, number][];
  frame?: string[];
  access?: readonly string[];
  panels?: [string, boolean][];
  tools?: string;
  manual?: ManualLink;
  componentRoles?: readonly {parts: readonly string[];role: ComponentRole;requirement?: 'required' | 'optional' | 'conditional';condition?: string}[];
};

export type AssemblyServiceId = 'e34-sump' | 'e30-clutch' | 'e30-getrag' | 'e34-front-brakes' | 'e30-front-brakes' | 'e34-rear-brakes' | 'e30-rear-brakes'
  | 'e30-front-strut' | 'e34-front-strut' | 'e30-front-arms' | 'e34-front-arms'
  | 'e30-front-tie-rods' | 'e34-front-tie-rods' | 'e34-center-link'
  | 'e30-cooling-fan' | 'e34-cooling-fan'
  | 'e30-water-pump' | 'e34-water-pump' | 'e30-thermostat' | 'e34-thermostat'
  | 'e30-center-bearing' | 'e34-center-bearing' | 'e30-flex-disc' | 'e34-flex-disc'
  | 'e30-rear-differential' | 'e34-rear-differential'
  | 'e30-left-halfshaft' | 'e30-right-halfshaft' | 'e34-left-halfshaft' | 'e34-right-halfshaft'
  | TouringServiceId | E34EngineHvacServiceId | RearSuspensionServiceId | RearWheelBearingServiceId | FrontHubServiceId | AirCleanerServiceId | E36ServiceId | E36CompactServiceId;
export type AssemblyProgress = { id: AssemblyServiceId; completed: number };

export type AssemblyProcedure = {
  id: AssemblyServiceId;
  modelId: string;
  engines?: readonly string[];
  scope: string;
  side?: 'left' | 'right';
  topic?: string;
  guide?: string;
  relatedTopics?: readonly string[];
  minimumRevision?: number;
  relatedScopes?: string[];
  prefix: string;
  title: string;
  entryView: Vec;
  clearanceAxis: 'x' | 'y' | 'z';
  verticalRemoval?: 'up';
  clearancePitch?: number;
  parts: string[];
  attachedParts?: Record<string, string[]>;
  steps: readonly AssemblyStep[];
  manuals: ManualLink[];
  completed: string;
  before?: string;
  supplies?: readonly string[];
  catalogParts?: readonly string[];
};
const panBolts = Array.from({ length: 16 }, (_, i) => 'pan-bolt-' + (i + 1));
const filterScrews = Array.from({ length: 3 }, (_, i) => 'strainer-bolt-' + (i + 1));
const zero: Vec = [0, 0, 0];
const tray: Vec = [0, -.18, .31];
const onPan = ['pan-main', 'pan-magnet', 'pan-fill-plug', 'pan-fill-seal'];
const drain: Vec = [.12, -.112, -.20];
const filter: Vec = [-.08, -.100, -.22];
const move = (parts: string[], position: Vec): [string, Vec][] => parts.map(id => [id, position]);

export const sumpSteps: readonly AssemblyStep[] = [
  { action: 'Start service', focus: ['pan-main', 'pan-fill-plug'], description: 'Confirm the A4S 310R tag and the fill arrangement. This view shows the later pan with a fill plug. Use a level lift or rated supports on level ground. Let hot fluid cool before opening the transmission.' },
  { action: 'Remove drain plug and washer', focus: ['pan-drain-plug', 'pan-drain-seal'], move: move(['pan-drain-plug', 'pan-drain-seal'], drain), description: 'Catch the fluid from the large rear pan. Keep a drain tray in place for the fluid left in the pan and strainer.' },
  { action: 'Remove the 16 pan bolts', focus: panBolts, move: move(panBolts, [0, -.055, .26]), description: 'Support the large pan as you remove its perimeter bolts. Some fluid remains inside.' },
  { action: 'Lower the main pan', access: ['pan-main'], focus: ['pan-main', 'pan-main-gasket'], move: move(onPan, tray), description: 'Lower the large rear pan clear of the strainer. The small front pan stays in place.' },
  { action: 'Remove the pan gasket', access: ['pan-main-gasket'], focus: ['pan-main-gasket'], move: move(['pan-main-gasket'], [-.09, -.13, .33]), description: 'Peel away the old gasket and clean the sealing surfaces without gouging them.' },
  { action: 'Remove the three strainer screws', focus: filterScrews, move: move(filterScrews, [0, -.07, -.27]), description: 'Support the strainer and undo its three screws. Use the correct inch-thread hardware when reinstalling.', tools: 'BMW socket insert 24 5 180', manual: sumpManual.strainer },
  { action: 'Lower the strainer and seal', focus: ['strainer', 'strainer-seal'], move: move(['strainer', 'strainer-seal'], filter), description: 'Lower the strainer and check that its outlet seal came out. Remove the old seal from the mating surface if it stayed behind.', manual: sumpManual.strainer },
  { action: 'Lift out the magnet', focus: ['pan-magnet'], move: move(['pan-magnet'], [0, -.079, .31]), description: 'Clean the sump and magnet with a lint-free cloth. Inspect the debris before continuing.' },
  { action: 'Fit the strainer and seal', focus: ['strainer', 'strainer-seal'], move: move(['strainer','strainer-seal'], zero), description: 'Seat the replacement strainer with its outlet seal aligned to the valve body.', manual: sumpManual.strainer },
  { action: 'Install the strainer screws', focus: filterScrews, move: move(filterScrews, zero), description: 'Use the correct inch-thread screws. Bentley and the BMW torque table give different strainer values. Verify the specification for the installed hardware before tightening.', tools: 'BMW socket insert 24 5 180 and a suitable torque wrench', manual: sumpManual.torque },
  { action: 'Seat the magnet and new pan gasket', focus: ['pan-magnet', 'pan-main-gasket'], move: [['pan-magnet', tray], ['pan-main-gasket', tray]], description: 'Return the clean magnet to the pan and line up the new gasket with all 16 holes.' },
  { action: 'Raise the pan into place', focus: ['pan-main', 'pan-main-gasket'], move: move([...onPan, 'pan-main-gasket'], zero), description: 'Hold the pan and gasket flat against the case while starting the new bolts.' },
  { action: 'Fit and tighten the new pan bolts', focus: panBolts, move: move(panBolts, zero), description: 'Start the new bolts by hand. Tighten them in succession around the flange to 12 N·m.', tools: 'Socket matched to the pan bolt heads and a low-range torque wrench' },
  { action: 'Fit the drain plug and new washer', focus: ['pan-drain-plug', 'pan-drain-seal'], move: move(['pan-drain-plug','pan-drain-seal'], zero), description: 'Install the drain plug with a new sealing washer. Tighten to 25 N·m.' },
  { action: 'Open the fill port', focus: ['pan-fill-plug', 'pan-fill-seal'], move: move(['pan-fill-plug','pan-fill-seal'], [0, 0, -.105]), description: 'Follow the linked procedure for prefill, fluid temperature, and the level check with the car level. Use the fluid specified for the transmission tag.', tools: 'ATF pump and a tool that can read transmission fluid temperature' },
  { action: 'Refit the fill plug and check for leaks', focus: ['pan-fill-plug', 'pan-fill-seal'], move: move(['pan-fill-plug','pan-fill-seal'], zero), description: 'After setting the level, refit the fill plug and seal. BMW lists 33 N·m for the A4S 310R fill plug. Inspect the pan and both plugs for leaks.', manual: sumpManual.torque },
];

const sump: AssemblyProcedure = {
  id: 'e34-sump', modelId: 'e34-525i-sedan-automatic', scope: 'system:automatic-gearbox',
  prefix: 'e34auto:', title: 'Pan & filter service', entryView: [.45, -1, 1.5], clearanceAxis: 'y',
  steps: sumpSteps, manuals: [sumpManual.service],
  parts: ['case', 'main-valve-body', 'pan-mating-face', 'adapter-case', 'pan-secondary'],
  completed: 'Pan and filter reinstalled. The service ends after setting the fluid level and checking for leaks.',
};

const procedureDefinitions: Record<AssemblyServiceId,AssemblyProcedure> = { 'e34-sump': sump, 'e30-clutch': clutchService, 'e30-getrag': getragService, 'e34-front-brakes': frontBrakeService, 'e30-front-brakes': e30FrontBrakeService,
  'e30-rear-brakes': e30RearBrakeService, 'e34-rear-brakes': e34RearBrakeService, ...frontAxleServices,
  'e30-cooling-fan':e30CoolingFanService, 'e34-cooling-fan':e34CoolingFanService, ...coolantServices, ...driveshaftServices, ...rearFinalDriveServices,
  ...rearSuspensionServices, ...rearWheelBearingServices, ...frontHubServices, ...airCleanerServices, ...e34EngineHvacServices, ...touringServices, ...e36Services,...e36CompactServices };
const repairTopics:Partial<Record<AssemblyServiceId,string>>={
 'e30-clutch':'e30-m20-clutch','e30-front-brakes':'e30-front-brake-pads-discs','e30-rear-brakes':'e30-rear-brake-pads-discs',
 'e30-front-strut':'e30-front-strut','e30-front-arms':'e30-front-control-arm','e30-front-tie-rods':'e30-tie-rod',
};
const serviceComponents:Partial<Record<AssemblyServiceId,string[]>>={
 'e34-sump':['pan-main','pan-main-gasket','pan-drain-plug','pan-drain-seal','pan-fill-plug','pan-fill-seal','strainer','strainer-seal','pan-magnet'],
 'e30-clutch':['flywheel','release-bearing','release-fork','fork-spring','pressure-plate','clutch-disc','pilot-bearing'],
 'e30-getrag':['main-case','tail-case','guide-sleeve','front-main-bearing','input-shaft','mainshaft','countershaft','selector-fork-1','selector-fork-2','selector-fork-3'],
 'e30-front-brakes':['caliper','pad-inner','pad-outer','rotor','carrier','wear-sensor'],
 'e34-front-brakes':['e34sys:brake-caliper-front-1','e34sys:brake-pad-front-1','e34sys:brake-disc-front-1','inner-pad','carrier','wear-sensor'],
 'e30-rear-brakes':['caliper','pad-inner','pad-outer','rotor','carrier','shoe-forward','shoe-rearward','adjuster','expander'].map(id=>'e30assembly:rear-right:'+id),
 'e34-rear-brakes':['e34sys:brake-caliper-rear--1','e34sys:brake-pad-rear--1','e34sys:brake-disc-rear--1','e34sys:parking-brake-shoes--1','e34brake:rear-right-shoe-rearward','e34brake:parking-right-adjuster','e34brake:parking-right-expanding-lock'],
 'e30-front-strut':['spring','damper','top-mount','upper-seat','upper-pad','lower-pad','dust-boot','bump-stop'],
 'e34-front-strut':['e34sys:front-spring--1','e34sys:front-damper--1','e34sys:front-top-mount--1','e34sys:front-spring-seat--1','e34sys:front-dust-boot--1','bump-stop'],
 'e30-front-arms':['control-arm','control-bush'],'e34-front-arms':['e34sys:front-control-arm--1','e34sys:front-thrust-arm--1'],
 'e30-front-tie-rods':['tie-rod','tie-outer','rack-boot','rack-lock'],'e34-front-tie-rods':['e34sys:tie-rod--1','tie-inner','tie-outer'],
 'e34-center-link':['e34sys:center-drag-link'],
 'e30-cooling-fan':['e30assembly:radiator-pack:fan','e30assembly:radiator-pack:fan-coupling','e30assembly:radiator-pack:shroud'],
 'e34-cooling-fan':['e34sys:engine-cooling-fan','e34sys:fan-coupling','e34sys:fan-shroud'],
};
export const assemblyProcedures=Object.fromEntries(Object.values(procedureDefinitions).map(job=>{
 const side=job.side??(job.id==='e30-front-brakes'||job.id==='e34-front-brakes'?'left':/^(?:e30|e34)-(?:rear-brakes|front-strut|front-arms|front-tie-rods)$/.test(job.id)?'right':undefined);
 const topic=job.topic??repairTopics[job.id]??job.id;
 return[job.id,{...job,topic,guide:job.guide??(job.modelId.startsWith('e36-')?topic:job.id),...(side?{side}:{}),catalogParts:job.catalogParts??serviceComponents[job.id]}];
})) as Record<AssemblyServiceId,AssemblyProcedure>;
function nodeId(procedure: AssemblyProcedure, part: string) {
  return part.includes(':') ? part : procedure.prefix + part;
}

export function assemblyCatalogParts(procedure: AssemblyProcedure) {
  return (procedure.catalogParts ?? []).map(part => nodeId(procedure, part));
}

export function assemblyGeometryParts(procedure:AssemblyProcedure):ReadonlySet<string>{
  return new Set([...procedure.parts, ...Object.entries(procedure.attachedParts??{}).flatMap(([parent,children])=>[parent,...children]), ...procedure.steps.flatMap(step=>[
    ...step.focus, ...(step.pivot?.parts ?? []), ...(step.pivot?.between ?? []), ...(step.frame ?? []), ...(step.access ?? []), ...(step.panels ?? []).map(([id])=>id), ...(step.move ?? []).map(([id])=>id), ...(step.rotateX ?? []).map(([id])=>id), ...(step.rotateZ ?? []).map(([id])=>id), ...(step.scaleY ?? []).map(([id])=>id),
  ])].map(part=>nodeId(procedure,part)));
}
const procedureParts = new Map<AssemblyServiceId, ReadonlySet<string>>(Object.values(assemblyProcedures).map(procedure=>[procedure.id,assemblyGeometryParts(procedure)]));

export function availableAssemblyServices(model: ReferenceModel | null) {
  if (!model) return [];
  const modeled = new Set(model.nodes.filter(node=>node.assetId).map(node=>node.id));
  return Object.values(assemblyProcedures).filter(procedure=>
    procedure.modelId===model.id && model.revision >= (procedure.minimumRevision??0) && [...procedureParts.get(procedure.id)!].every(id=>modeled.has(id))
    && procedure.steps.every(step=>(step.panels??[]).every(([id])=>model.openingPanels?.some(panel=>panel.id===nodeId(procedure,id)))));
}

export function assemblyAccess(procedure: AssemblyProcedure) {
  return procedure.steps.flatMap((step,index) => step.access?.length
    ? [{ index, action: step.action, parts: step.access.map(part => nodeId(procedure,part)) }]
    : []);
}

export function assemblyScene(progress: AssemblyProgress) {
  const procedure: AssemblyProcedure = assemblyProcedures[progress.id];
  const offsets = new Map<string, Vec>();
  const pivots = new Map<string, AssemblyPivot>();
  const rotationsX = new Map<string, number>();
  const rotations = new Map<string, number>();
  const scaleY = new Map<string, number>();
  const panels = new Set<string>();
  for (const step of procedure.steps.slice(0, progress.completed)) {
    for (const [part, offset] of step.move ?? []) offsets.set(nodeId(procedure,part), offset);
    if(step.pivot) {
      const { between, degrees, parts } = step.pivot;
      const pivot: AssemblyPivot = { between: [nodeId(procedure, between[0]), nodeId(procedure, between[1])], degrees };
      for (const part of parts) {
        if(degrees) pivots.set(nodeId(procedure, part), pivot);
        else pivots.delete(nodeId(procedure, part));
      }
    }
    for (const [part, angle] of step.rotateX ?? []) rotationsX.set(nodeId(procedure,part), angle);
    for (const [part, angle] of step.rotateZ ?? []) rotations.set(nodeId(procedure,part), angle);
    for (const [part, scale] of step.scaleY ?? []) scaleY.set(nodeId(procedure,part), scale);
    for (const [part, open] of step.panels ?? []) {
      if (open) panels.add(nodeId(procedure,part));
      else panels.delete(nodeId(procedure,part));
    }
  }
  let parts = procedureParts.get(progress.id)!;
  if (procedure.attachedParts) {
    const included = new Set(parts);
    for (const [parent, children] of Object.entries(procedure.attachedParts)) {
      const offset = offsets.get(nodeId(procedure,parent));
      for (const child of children.map(id=>nodeId(procedure,id))) {
        included.add(child);
        if (offset) offsets.set(child,offset);
      }
    }
    parts = included;
  }
  return { parts, offsets, pivots, rotations, rotationsX, scaleY, openPanels:[...panels],
    focus: procedure.steps[progress.completed]?.focus.map(part=>nodeId(procedure,part)) ?? [],
    frame: procedure.steps[progress.completed]?.frame?.map(part=>nodeId(procedure,part)),
  };
}

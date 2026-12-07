"use client";
import {BookOpen,Layers,ArrowUpRight} from 'lucide-react';
import {DocumentLink} from './DocumentLink';
import {E36FuseReference} from './E36FuseReference';
import {e36RepairManual} from '../series/e36-manual';
import {e36MaintenanceSpecs,e36ServiceSources as sources} from '../servicing/e36-maintenance-specs';
import {e36RoutineSpecs} from '../servicing/e36-routine-specs';
import {quickReferenceModelHref} from '../data/quick-reference-model';
import {useApp} from './context';
import {e36CompactId} from '../series/e36-compact';
import {compactFluids,compactSelection,compactOilSpecs,type FluidReference} from '../series/e36-compact-quick-reference';
import {e36CompactMaintenanceSpecs} from '../series/e36-compact-maintenance';
import {useReferenceSelection} from '../vehicle/use-reference-selection';

const fluids:FluidReference[]=[
  {id:'engine-oil',point:'oil-change',title:'Engine oil',quantity:'6.5 litres with filter',detail:'Set the final level with the dipstick on level ground. Match the oil grade to the engine and climate.',guide:'e36-engine-oil',spec:'e36-engine-oil',source:sources.oil},
  {id:'cooling-system',point:'coolant',title:'Cooling system',quantity:'10 litres total',detail:'M50TU system capacity. A partially drained system takes less. Use approved premix and bleed the system before the final cold-level check.',guide:'e36-coolant-service',spec:'e36-coolant-service',source:sources.coolant},
  {id:'brake-fluid',point:'brake',title:'Brake and clutch fluid',quantity:'DOT 4',detail:'Keep the reservoir between MIN and MAX. Falling level needs a pad-wear and leak check; topping up does not repair a leak. Use fresh fluid from a sealed container.',guide:'e36-brake-fluid',spec:'e36-brake-fluid',source:sources.brakeFluid},
  {id:'steering-fluid',point:'steering',title:'Power steering',quantity:'Dexron III ATF for the listed system',detail:'Read the reservoir cap before adding fluid. Modified or replacement systems may specify a different fluid. Do not mix ATF and CHF.',guide:'e36-power-steering-bleed',spec:'e36-power-steering-bleed',source:sources.steeringFluid},
  {id:'transmission-fluid',point:'gearbox',title:'Manual gearbox',quantity:'1.1 litres · 325i S5D 250G',detail:'Confirm the gearbox label before choosing lubricant. The 1995 fluid table lists Dexron III ATF. On a level car, fill to the lower filler edge; original plugs are 50 Nm under the linked service procedure.',guide:'e36-gearbox-oil',source:sources.gearboxCapacity},
  {id:'differential-fluid',point:'differential',title:'Rear differential',quantity:'1.7 litres · 325i final drive',detail:'Open and limited-slip units have different oil requirements. Identify the fitted unit. The lower filler edge on a level car sets the final level.',guide:'e36-differential-oil',spec:'e36-differential-oil',source:sources.differentialCapacity},
  {id:'washer-fluid',point:'washer',title:'Washer fluid',quantity:'Windshield-washer mixture',detail:'Use a mixture suitable for the expected temperature. Tank capacity varies with the headlight-washer equipment; do not use engine coolant in the washer tank.',source:{label:'BMW · Washer fluid',href:e36RepairManual+'Maintenance/Fluids/Washer%20Fluid/'}},
];
export function E36QuickReference({section,query}:{section?:string;query:Record<string,string|undefined>}){
  const {vehicle}=useApp(),selection=useReferenceSelection(query.reference);
  const compact=compactSelection(vehicle.model,selection.selected?.id??query.reference);
  const reference=compact?e36CompactId:undefined;
  const specifications=compact?[...compactOilSpecs,...e36CompactMaintenanceSpecs]:[...e36MaintenanceSpecs,...e36RoutineSpecs];
  return section==='fuses'?<E36FuseReference query={query}/>:section==='fluids'?<>
      <div className="qr-fluid-grid">{(compact?compactFluids:fluids).map(item=>{
        const spec=specifications.find(record=>record.id===item.spec);
        return <article className="qr-fluid-card" id={item.id} key={item.id}><h2>{item.title}</h2><strong>{item.quantity}</strong><p>{item.detail}</p>
          {spec&&<details><summary>Tools, torques and parts</summary><ul>{spec.tools?.map(tool=><li key={tool}>{tool}</li>)}</ul><dl>{spec.specs?.map(value=><div key={value.item}><dt>{value.item}</dt><dd><strong>{value.value}</strong>{value.condition&&<p>{value.condition}</p>}{value.source&&<DocumentLink href={value.source.href}>{value.source.label} ↗</DocumentLink>}</dd></div>)}</dl>{spec.parts?.map(part=><p key={part.number}><DocumentLink href={'/parts?q='+part.number}>{part.name} · {part.number}</DocumentLink>{part.condition&&<small> · {part.condition}</small>}</p>)}</details>}
          <div className="qr-card-footer"><DocumentLink className="qr-text-link" href={quickReferenceModelHref(item.point,reference)}><Layers size={15}/> Show in the car</DocumentLink>{item.guide&&<DocumentLink className="qr-text-link" href={'/guides/'+item.guide+(reference?'?reference='+reference:'')}>Service guide <ArrowUpRight size={15}/></DocumentLink>}<DocumentLink className="qr-text-link" href={item.source.href}><BookOpen size={15}/> {item.source.label}</DocumentLink></div></article>;
      })}</div>
    </>:null;
}

"use client";
import {BookOpen,Layers,ArrowUpRight} from 'lucide-react';
import {DocumentLink} from './DocumentLink';
import {PageIntro} from './common';
import {ModelReference} from './QuickReferenceModel';
import {e36ElectricalManual,e36RepairManual} from '../series/e36-manual';
import {quickReferenceModelHref} from '../data/quick-reference-model';

const locations=[
  {id:'oil-change',title:'Engine oil',detail:'M50TU filler, oil filter housing and rear sump. Check the dipstick for the final level.'},
  {id:'coolant',title:'Cooling system',detail:'Radiator, expansion tank, fan and hoses. Check the level only when the engine is cold.'},
  {id:'brake',title:'Brake fluid',detail:'The reservoir is above the master cylinder on the left side of this left-hand-drive car.'},
  {id:'washer',title:'Washer fluid',detail:'The windshield washer tank is in the right front of the engine bay.'},
  {id:'gearbox',title:'Manual gearbox',detail:'This reference has a Getrag S5D 250G. Match the installed gearbox and lubricant label before servicing.'},
  {id:'differential',title:'Rear differential',detail:'Check the fitted final drive and its lubricant specification, including any limited-slip requirement.'},
  {id:'battery-rear',title:'Battery',detail:'The reference coupe has its battery under the right-side trunk cover.'},
  {id:'tires',title:'Wheels and tires',detail:'The reference wheels show 7J×15 rims and 205/60 R15 tires. Use the vehicle placard for cold pressures and approved combinations.'},
];
export function E36QuickReference({section,query}:{section?:string;query:Record<string,string|undefined>}){
  const title=section==='model'?'Component locations in 3D':section==='fuses'?'Fuses and relays':section==='fluids'?'Fluids and service points':section==='locations'?'Component locations':'Quick reference';
  return <div className="page qr-page"><PageIntro eyebrow="BMW E36 / SERVICE DESK" title={title} description="1995 325i Coupe · US 325is · M50TU"/>
    <nav className="qr-nav" aria-label="Quick reference sections"><DocumentLink href="/quick-reference">Overview</DocumentLink>{[['model','Interactive car'],['fluids','Fluids'],['locations','Locations'],['fuses','Fuses and relays']].map(([id,label])=><DocumentLink key={id} href={'/quick-reference/'+id} aria-current={section===id?'page':undefined}>{label}</DocumentLink>)}</nav>
    {section==='model'?<ModelReference initialReference={query.reference} initialFocus={query.focus}/>:section==='fuses'?<article className="qr-fluid-card"><h2>Use the circuit for the car’s production date</h2><p>{e36ElectricalManual.scope} Fuse numbers, ratings and relay positions must match the installed equipment.</p><DocumentLink className="button primary" href="/electrical"><BookOpen size={17}/> Open wiring diagrams</DocumentLink><p><DocumentLink href={e36ElectricalManual.url}>BMW electrical manual <ArrowUpRight size={15}/></DocumentLink></p></article>:<>
    {section==='fluids'&&<p>Use the linked BMW service information for fill quantities, fluid grades and level-setting procedures. A total system capacity is different from a service refill.</p>}
    <div className="qr-fluid-grid">{locations.filter(item=>section!=='fluids'||!['battery-rear','tires'].includes(item.id)).map(item=><article className="qr-fluid-card" id={item.id} key={item.id}><h2>{item.title}</h2><p>{item.detail}</p><div className="qr-card-footer"><DocumentLink className="qr-text-link" href={quickReferenceModelHref(item.id)}><Layers size={15}/> Show in the car</DocumentLink><DocumentLink className="qr-text-link" href={e36RepairManual}><BookOpen size={15}/> BMW service information</DocumentLink></div></article>)}</div></>}
  </div>;
}

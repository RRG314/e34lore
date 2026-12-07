'use client';
import {useState} from 'react';
import {BookOpen,Layers,Search} from 'lucide-react';
import {DocumentLink} from './DocumentLink';
import {Notice} from './common';
import {useApp} from './context';
import {FuseBoxDrawing,FuseButton,type FuseRow} from './FuseBoxDrawing';
import {e36ElectricalManual} from '../series/e36-manual';
import {e36FuseDrawing,e36FusePositions,e36FuseCircuits,filterE36Fuses} from '../series/e36-quick-reference';
import {compactFuseDrawing,compactFusePositions,compactFuseCircuits,filterCompactFuses,compactFuseCircuitHref} from '../series/e36-compact-fuses';
import {compactSelection} from '../series/e36-compact-quick-reference';
import {e36CompactId} from '../series/e36-compact';
import {quickReferenceModelHref} from '../data/quick-reference-model';
import {wiringCircuits} from '../data/wiring';
import {useReferenceSelection} from '../vehicle/use-reference-selection';

export function E36FuseReference({query}:{query:Record<string,string|undefined>}) {
 const {vehicle}=useApp(),selection=useReferenceSelection(query.reference),compact=compactSelection(vehicle.model,selection.selected?.id??query.reference);
 const positions=compact?compactFusePositions:e36FusePositions,drawing=compact?compactFuseDrawing:e36FuseDrawing,circuits=compact?compactFuseCircuits:e36FuseCircuits;
 const initial=positions.find(fuse=>String(fuse.number)===query.fuse);
 const [selected,setSelected]=useState<number|undefined>(initial?.number);
 const [panel,setPanel]=useState(initial?.panel??(query.panel==='dash'?'dash':'front'));
 const [search,setSearch]=useState((query.q??'').slice(0,90));
 const term=search.trim(),results=(compact?filterCompactFuses:filterE36Fuses)(search),active=positions.find(fuse=>fuse.number===selected);
 function updateQuery(nextPanel:string,fuse?:number,q=search){
  const url=new URL(window.location.href);
  for(const[key,value]of Object.entries({panel:nextPanel,fuse:fuse?String(fuse):'',q:q.trim()})){
   if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
  }
  window.history.replaceState(null,'',url);
 }
 function select(fuse:FuseRow){setSelected(fuse.number);setPanel(fuse.panel);updateQuery(fuse.panel,fuse.number,search);}
 return <div className="qr-fuse-reference">
  <Notice tone="warning">{compact?'1995 318ti Compact · M42.':'1995 North American E36, 9/94 edition.'} Match the cover, production date and fitted equipment. Replace a fuse only with its confirmed rating. If it blows again, diagnose the circuit.</Notice>
  <label className="e36-fuse-search"><Search size={18}/><input type="search" aria-label="Search fuse number or circuit" placeholder="Fuse number or circuit" value={search} maxLength={90} onChange={event=>{setSearch(event.target.value);setSelected(undefined);updateQuery(panel,undefined,event.target.value);}}/>{term&&<button type="button" onClick={()=>{setSearch('');updateQuery(panel,selected,'');}}>Clear</button>}</label>
  <div className="qr-switches" aria-label="Fuse panels">{[['front','Engine-bay box · F1–F46'],['dash',compact?'Separate alarm supply · F47':'Under-dash · F47–F48']].map(([id,label])=><button key={id} type="button" aria-pressed={panel===id&&!term} onClick={()=>{setPanel(id);setSearch('');setSelected(undefined);updateQuery(id,undefined,'');}}>{label}</button>)}</div>
  <section className="qr-fuse-board"><h2>{term?'Matching fuse positions':panel==='front'?'Front power distribution box':compact?'Separate alarm supply':'Left under-dash panels'}</h2>
   {term?<><p aria-live="polite">{results.length} matching positions</p><div className="qr-fuse-grid">{results.map(fuse=><FuseButton key={fuse.number} fuse={fuse} selected={selected} onSelect={select}/>)}</div>{!results.length&&<p>Try a fuse number, or a circuit such as wiper or horn.</p>}</>:panel==='front'?<>
    <p>{compact?'Fuse positions and relay keys follow the 1995 318ti front-box drawing.':'Left rear of the engine bay. Fuse positions and relay keys follow BMW drawing 0670.0-00.'}</p>
    <FuseBoxDrawing layout={drawing} positions={positions.filter(fuse=>fuse.panel==='front')} selected={selected} onSelect={select}/>
   </>:<>
    <p>{compact?'F47 is the separate 15 A alarm supply in the Compact chart. Match its equipment and circuit locator before replacing it.':'F47 is on the left splice panel; F48 is beside the left relay panel. These are separate from the engine-bay box.'}</p>
    <div className="qr-fuse-grid">{positions.filter(fuse=>fuse.panel==='dash').map(fuse=><FuseButton key={fuse.number} fuse={fuse} selected={selected} onSelect={select}/>)}</div>
    <div className="qr-links">{compact?<DocumentLink href={compactFusePositions[46].chart!}>Compact F30–F47 chart ↗</DocumentLink>:<><DocumentLink href={e36ElectricalManual.url+'#page=23'}>F47 location · 0670.0-02 ↗</DocumentLink><DocumentLink href={e36ElectricalManual.url+'#page=22'}>F48 location · 0670.0-01 ↗</DocumentLink></>}</div>
   </>}
   <div className="qr-fuse-detail" id="fuse-circuit" aria-live="polite">{active?<>
    <h3>F{active.number} · {active.amps?active.amps+' A':active.status}</h3><p>{active.circuits}</p><small>{active.source}</small>
    <div className="qr-links"><DocumentLink href={active.chart!}>BMW circuit chart ↗</DocumentLink>{active.panel==='front'&&<DocumentLink href={quickReferenceModelHref('front-fuse-'+active.number,compact?e36CompactId:undefined)}><Layers size={15}/> Show fuse box in the car</DocumentLink>}{term&&<button type="button" className="text-link" onClick={()=>{setSearch('');updateQuery(panel,selected,'');}}>Show position in the panel</button>}</div>
    <ul>{circuits.filter(c=>c.fuses.includes(active.number)).map(c=>{
     const href=compact?compactFuseCircuitHref(c.title):wiringCircuits.e36.find(row=>row.section.startsWith(c.section))?.href??e36ElectricalManual.url;
     return <li key={c.section}><DocumentLink href={href}>{c.title}{compact?'':' · BMW ETM '+c.section} ↗</DocumentLink></li>;
    })}</ul>
    {!compact&&active.number===48&&<DocumentLink href={e36ElectricalManual.url+'#page=29'}>Compare the second rating entry · 0670.1-04 ↗</DocumentLink>}
   </>:<p>Select a fuse for its rating, circuit assignments and source chart.</p>}</div>
   <DocumentLink className="qr-text-link" href={'/electrical'+(compact?'?reference='+e36CompactId:'')}><BookOpen size={16}/> Wiring diagrams and electrical manuals</DocumentLink>
  </section>
 </div>;
}

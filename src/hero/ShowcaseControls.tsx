"use client";
import {useState,type Dispatch,type RefObject,type SetStateAction} from 'react';
import type {ReferenceRenderer} from '../digital-twin/public/renderer';
import {defaultView,type ReaderView,type ReferenceModel,type Viewpoint} from '../digital-twin/public/model';
import {setAssemblyExplosion} from '../digital-twin/public/workspace';
import type {HeroShowcase} from './showcases';

type Props={showcase:HeroShowcase;model:ReferenceModel;view:ReaderView;setView:Dispatch<SetStateAction<ReaderView>>;renderer:RefObject<ReferenceRenderer|null>;ready:boolean};
export function ShowcaseControls({showcase,model,view,setView,renderer,ready}:Props){
 const label=showcase.controlLabel;
 const [query,setQuery]=useState('');
 const [steering,setSteering]=useState(0);
 const selected=model.nodes.find(node=>node.id===view.selected);
 const assemblies=model.nodes.filter(node=>!node.assetId&&node.id!=='vehicle'&&!node.id.startsWith('system:'));
 const parts=model.nodes.filter(node=>node.assetId&&(!query||[node.name,node.id].join(' ').toLowerCase().includes(query.toLowerCase())));
 const partNames=new Map<string,number>();for(const part of parts)partNames.set(part.name,(partNames.get(part.name)??0)+1);
 function scope(id:string){
  setView(old=>({...defaultView(),scope:id,internals:id!=='vehicle',assemblyExplosions:old.assemblyExplosions}));
  requestAnimationFrame(()=>renderer.current?.fit());
 }
 function select(id:string){
  setView(old=>({...old,selected:id,internals:true}));
 }
 const children=selected?model.nodes.some(node=>node.parentId===selected.id):false;
 const parent=selected?.parentId?model.nodes.find(node=>node.id===selected.parentId):undefined;
 const description=selected?.description||(parent&&parent.description)||model.nodes.find(node=>selected?.systemIds.includes(node.id)&&node.description)?.description;
 return <div className="showcase-inspection" aria-label={label+' component inspection'}>
  {!!showcase.featured?.length&&<label className="showcase-featured">{showcase.featuredLabel||'Featured modifications'}<select aria-label={label+' featured modification'} defaultValue="" disabled={!ready} onChange={event=>{
   const id=event.target.value;if(!model.nodes.some(node=>node.id===id))return;
   setView({...defaultView(),scope:id,selected:id,internals:true});requestAnimationFrame(()=>renderer.current?.viewpoint(showcase.featured?.find(part=>part.id===id)?.viewpoint??'overview'));
  }}><option value="" disabled>Inspect a modification</option>{showcase.featured.map(part=><option key={part.id} value={part.id}>{part.label}</option>)}</select></label>}
  <div className="showcase-tool-row">
   <label>Assembly<select aria-label={label+' assembly'} value={view.scope} disabled={!ready} onChange={event=>scope(event.target.value)}>
    <option value="vehicle">Complete vehicle</option>
    <optgroup label="Systems">{model.nodes.filter(node=>node.kind==='system').map(node=><option key={node.id} value={node.id}>{node.name}</option>)}</optgroup>
    <optgroup label="Assemblies">{assemblies.map(node=><option key={node.id} value={node.id}>{node.name}</option>)}</optgroup>
    {selected?.assetId&&<option value={selected.id}>{selected.name}</option>}
   </select></label>
   <label>View<select aria-label={label+' viewpoint'} defaultValue="overview" disabled={!ready} onChange={event=>{
    const preset=event.target.value as Viewpoint;
    setView(old=>({...old,cabin:preset==='driver'?'driver':preset==='rear-seat'?'rear':null}));
    requestAnimationFrame(()=>renderer.current?.viewpoint(preset));
   }}>{([['overview','Overview'],['front','Front'],['rear','Rear'],['left','Left side'],['right','Right side'],['top','Above'],['underbody','Underneath'],['driver','Driver’s seat'],['rear-seat','Rear seats']] as const).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
  </div>
  <div className="showcase-tool-row showcase-visibility">
   <label>Body<select aria-label={label+' body visibility'} value={view.shell} disabled={!ready} onChange={event=>setView(old=>({...old,shell:event.target.value as ReaderView['shell'],openPanels:[]}))}><option value="solid">Body on</option><option value="ghost">See through</option><option value="hidden">Body off</option></select></label>
   <label className="checkbox"><input type="checkbox" checked={view.internals} disabled={!ready} onChange={event=>setView(old=>({...old,internals:event.target.checked,openPanels:[]}))}/>Show internal parts</label>
  </div>
  {model.steering&&<label className="showcase-steering">Steering<input aria-label={label+' steering'} type="range" min={-model.steering.maxAngle} max={model.steering.maxAngle} step={1} value={steering} disabled={!ready||view.scope!=='vehicle'||view.explosion>0||Object.values(view.assemblyExplosions??{}).some(value=>value>0)} onChange={event=>{const value=Number(event.target.value);setSteering(value);renderer.current?.setSteering(value);}}/><button type="button" className="text-link" onClick={()=>{setSteering(0);renderer.current?.setSteering(0);}}>Straighten wheels</button></label>}
  {view.scope!=='vehicle'&&<div className="showcase-actions">
   <button type="button" className="button outline compact" onClick={()=>{
    setView(old=>({...setAssemblyExplosion(old,old.scope,old.explosion||4),scope:'vehicle',explosion:0,internals:true,openPanels:[]}));
    requestAnimationFrame(()=>renderer.current?.fit());
   }}>Explode assembly in car</button>
   <button type="button" className="button outline compact" onClick={()=>scope('vehicle')}>Show complete car</button>
  </div>}
  {!!Object.values(view.assemblyExplosions??{}).some(amount=>amount>0)&&<button type="button" className="text-link" onClick={()=>{
   setView(old=>({...old,assemblyExplosions:{},explosion:0}));requestAnimationFrame(()=>renderer.current?.fit());
  }}>Reassemble separated assemblies</button>}
  <details className="showcase-part-browser"><summary>Find a component</summary>
   <label>Part name<input type="search" value={query} placeholder="Piston, turbo, brake shoe…" onChange={event=>setQuery(event.target.value)}/></label>
   <select aria-label={label+' component'} size={5} value={view.selected??''} onChange={event=>select(event.target.value)}>
    <option value="" disabled>Choose a component</option>{parts.map(node=><option value={node.id} key={node.id}>{node.name}{(partNames.get(node.name)??0)>1?' · '+model.nodes.find(parent=>parent.id===node.parentId)?.name:''}</option>)}
   </select>
   <span className="small muted">{parts.length} components</span>
  </details>
  {selected&&<section className="showcase-component" aria-label={'Selected '+label+' component'}>
   <strong>{selected.name}</strong>
   {parent&&<span className="small muted">{parent.name}</span>}
   {selected.evidence&&<span className="showcase-evidence">{{'published-dimensions':'Published functional dimension','photo-matched':'Photo-matched surface',illustrative:'Reconstructed geometry'}[selected.evidence.basis]}</span>}
   {description&&<p>{description}</p>}
   <div className="showcase-actions">
    <button type="button" className="button outline compact" onClick={()=>renderer.current?.fit(selected.id)}>Focus</button>
    <button type="button" className="button outline compact" onClick={()=>setView(old=>({...old,hidden:old.hidden.includes(selected.id)?old.hidden.filter(id=>id!==selected.id):[...old.hidden,selected.id]}))}>{view.hidden.includes(selected.id)?'Restore part':'Hide part'}</button>
    <button type="button" className="button outline compact" onClick={()=>{
     setView(old=>({...old,isolated:old.isolated===selected.id?null:selected.id,internals:true,openPanels:[]}));requestAnimationFrame(()=>renderer.current?.fit());
    }}>{view.isolated===selected.id?'End isolation':'Isolate part'}</button>
    {(children||parent)&&<button type="button" className="button outline compact" onClick={()=>scope(children?selected.id:parent!.id)}>Inspect assembly</button>}
   </div>
   {!!selected.evidence?.sourceIds.length&&<div className="showcase-source-links">{model.sources?.filter(source=>selected.evidence?.sourceIds.includes(source.id)).map(source=><a key={source.id} href={source.url} target="_blank" rel="noreferrer">{source.title}</a>)}</div>}
  </section>}
  {!!view.hidden.length&&<button type="button" className="text-link" onClick={()=>setView(old=>({...old,hidden:[]}))}>Restore hidden parts ({view.hidden.length})</button>}
  {showcase.shopCredit&&<p className="small"><a href={showcase.shopCredit.url} target="_blank" rel="noreferrer">{showcase.shopCredit.label} ↗</a></p>}
  <details className="showcase-sources"><summary>Model coverage &amp; credits</summary>
   <p>{model.limits}</p>
   <p>{model.nodes.filter(node=>node.assetId).length} selectable components across {model.nodes.filter(node=>node.kind==='system').length} systems. Open a system or an assembly for a closer exploded view.</p>
   <p>No catalog fitment or repair procedure is implied by this demonstration.</p>
   {model.credits?.map(credit=><p key={credit.author}><a href={credit.url} target="_blank" rel="noreferrer">{credit.author}</a> · <a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a></p>)}
   <p>{showcase.creditText}</p>
  </details>
 </div>;
}

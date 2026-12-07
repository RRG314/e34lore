"use client";
import { useEffect, useMemo, useState } from 'react';
import { DocumentLink } from "../../components/DocumentLink";
import { ArrowUpRight } from 'lucide-react';
import { useApp } from '../../components/context';
import { catalogHref, componentCatalog as defaultCatalog, loadCatalogSearch,loadCatalogPage,catalogPagePositions,loadCatalogDrawings,type CatalogPage,type CatalogChoice, type CatalogSearchItem, type CatalogIndex } from './catalog';
import {componentSearchScore} from '../../domain/search';
import {Diagram} from '../../components/Diagram';
import {sourceDrawingAdapter,formatCatalogCondition} from '../../domain/catalog';
import type { ReferenceModel } from './model';
export function CatalogSearchMatches({ query, catalog=defaultCatalog,onSelect }: {
    query: string; catalog?:CatalogIndex;onSelect?:(item:CatalogSearchItem)=>void;
}) {
    const [items, setItems] = useState<CatalogSearchItem[]>([]), [error, setError] = useState(false);
    const {series} = useApp();
    const componentCatalog=catalog;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Remove results from the previous source catalog before starting its replacement request.
    useEffect(() => { let active = true; const abort = new AbortController(), deadline = setTimeout(() => abort.abort(), 12000); setItems([]);setError(false);loadCatalogSearch(abort.signal,catalog).then(rows => { if (active)
        setItems(rows); }).catch(() => { if (active)
        setError(true); }).finally(() => clearTimeout(deadline)); return () => { active = false; clearTimeout(deadline); abort.abort(); }; }, [catalog]);
    const rows=useMemo(()=>items.map(item=>({item,score:componentSearchScore(item.name+' '+(componentCatalog.assemblies[item.assemblyId]?.title||''),query,item.number)})).filter(row=>row.score>0).sort((a,b)=>b.score-a.score).slice(0,8).map(row=>row.item),[items,query,componentCatalog.assemblies]);
    return <div className="component-search-catalog"><strong>{series === 'e30' ? 'This reference’s catalog' : 'Catalog records'}</strong>{rows.map(r => onSelect?<button key={r.positionId} onClick={()=>onSelect(r)}><span>{r.name}<small>{r.number} · {componentCatalog.assemblies[r.assemblyId]?.title||''}</small></span><ArrowUpRight size={14}/></button>:<DocumentLink key={r.positionId} href={catalogHref(r.assemblyId, r.positionId,catalog)}><span>{r.name}<small>{r.number} · {componentCatalog.assemblies[r.assemblyId]?.title||''}</small></span><ArrowUpRight size={14}/></DocumentLink>)}{!items.length && !error && <p className="small">Loading catalog search…</p>}{error && <p className="small">Open the full catalog to continue searching.</p>}<DocumentLink href={'/parts/catalog?' + new URLSearchParams({ context: componentCatalog.context.id, q: query }).toString()}>{series === 'e30' ? 'Search all E30 catalogs' : 'Search the complete source selection'} <ArrowUpRight size={14}/></DocumentLink></div>;
}
export function WorkshopCatalogBrowser({ model, scope,onAssembly,expanded=false }: {
    model: ReferenceModel | null;
    scope: string;onAssembly?:(id:string)=>void;expanded?:boolean;
}) {
    const componentCatalog=model?.catalog||defaultCatalog;
    const [system, setSystem] = useState('system:engine'), [query, setQuery] = useState('');
    useEffect(() => { if (scope.startsWith('system:')){
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Synchronize the external workshop system selection with this catalog filter.
        setSystem(scope); } }, [scope]);
    const current = system;
    const ids = current==='all'?Object.keys(componentCatalog.assemblies):componentCatalog.systems[current] || [];
    const assemblies = ids.map(id => componentCatalog.assemblies[id]).filter(a => a&&a.title.toLowerCase().includes(query.toLowerCase()));
    return <details className="workshop-catalog-browser" open={expanded}><summary>Browse parts by system <span>{componentCatalog.coverage.distinctNumbers.toLocaleString()} source-listed BMW numbers</span></summary><p>Browse service parts, seals, fixings and trim beyond the individual modeled surfaces. Source options and production restrictions remain attached to each catalog position.</p><div className="workshop-catalog-filters"><label>System<select value={current} onChange={e => setSystem(e.target.value)}><option value="all">Entire catalog selection</option>{(model?.nodes.filter(n => n.kind === 'system') || []).map(n => <option key={n.id} value={n.id}>{n.name}</option>)}</select></label><label>Find an assembly<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="For example, steering linkage"/></label></div><div className="workshop-catalog-assemblies">{assemblies.map(a => onAssembly?<button key={a.id} onClick={()=>onAssembly(a.id)}><strong>{a.title}</strong><span>{a.itemCount} source positions <ArrowUpRight size={14}/></span></button>:<DocumentLink key={a.id} href={catalogHref(a.id,undefined,componentCatalog)}><strong>{a.title}</strong><span>{a.itemCount} source positions <ArrowUpRight size={14}/></span></DocumentLink>)}</div>{!assemblies.length && <p>No assemblies match this filter.</p>}<p className="small muted">The displayed reference is {model?.reference||'the 1995 525i Sedan'}. Individual catalog records do not certify fitment to your car, and not every catalog item has its own mesh.</p></details>;
}

export function WorkshopCatalogPage({catalog,assemblyId,positionId,onSelect,onClose}:{catalog:CatalogIndex;assemblyId:string;positionId?:string;onSelect:(choice:CatalogChoice)=>void;onClose:()=>void}){
 const [art,setArt]=useState<NonNullable<CatalogPage['drawings']>>([]),[artLoading,setArtLoading]=useState(true),[artError,setArtError]=useState('');
 const [page,setPage]=useState<CatalogPage|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0),[drawingId,setDrawing]=useState(''),[query,setQuery]=useState(''),[limit,setLimit]=useState(30);
 useEffect(()=>{let current=true;const controller=new AbortController();
  loadCatalogPage(assemblyId,controller.signal,catalog).then(async value=>{if(!current)return;setPage(value);try{const rows=await loadCatalogDrawings(value,controller.signal);if(current){setArt(rows);setDrawing(rows[0]?.id||'');}}catch{if(current)setArtError('The source illustration could not load. Retry or open the original source listing.');}finally{if(current)setArtLoading(false);}}).catch(()=>{if(current)setError('This assembly could not load. Retry or open the source catalog.');});
  return()=>{current=false;controller.abort();};
 },[catalog,assemblyId,retry]);
 const positions=useMemo(()=>page?catalogPagePositions(page):[],[page]);
 const names=useMemo(()=>Object.fromEntries(positions.map(position=>[position.id,position.parts.name])),[positions]);
 const drawing=art.find(d=>d.id===drawingId),adapted=drawing?sourceDrawingAdapter({...drawing,pixel_width:null,pixel_height:null},positions):null;
 const selected=page?.items.find(item=>item.id===positionId);
 const rows=page?.items.filter(item=>!query.trim()||componentSearchScore(item.name,query,item.number)>0)||[];
 const choose=(id:string)=>{const item=page?.items.find(row=>row.id===id);if(item)onSelect({...item,assemblyId,contextId:page!.contextId});};
 return <section className="workshop-catalog-page" aria-label="Component catalog diagram">
  <div className="workshop-catalog-heading"><h2>{page?.title||catalog.assemblies[assemblyId]?.title||'Catalog assembly'}</h2><button type="button" onClick={onClose}>Back to component</button></div>
  {!page&&!error&&<p role="status">Loading catalog drawing and positions…</p>}
  {error&&<p role="status">{error} <button onClick={()=>{setError('');setRetry(n=>n+1);}}>Retry</button></p>}
  {page&&<>
   <p className="small muted">{page.sourceSelection}</p>
   {art.length>1&&<label>Illustration<select value={drawingId} onChange={event=>setDrawing(event.target.value)}>{art.map((drawing,index)=><option key={drawing.id} value={drawing.id}>{drawing.source_label||`Drawing ${index+1}`}</option>)}</select></label>}
   {adapted?.image?<Diagram key={drawing?.id} assembly={assemblyId} selected={positionId||''} onSelect={choose} drawingOverride={adapted} partNames={names}/>:<p role="status">{artLoading?'Loading the source illustration…':artError||'No illustration is available for this source assembly. Its catalog positions remain available below.'}{artError&&<button onClick={()=>{setArtError('');setArtLoading(true);setRetry(value=>value+1);}}>Retry drawing</button>}</p>}
   {selected&&<div className="workshop-catalog-item"><h3>{selected.name}</h3><strong>{selected.number}</strong><p>Callout {selected.reference||'unmarked'}{selected.quantity!==null&&` · ${selected.quantity} required`}</p>{selected.conditions.length>0&&<dl>{selected.conditions.map((condition,index)=><div key={index}><dt>{condition.name}</dt><dd>{formatCatalogCondition(condition.name,condition.value)}</dd></div>)}</dl>}{selected.replacedBy.length>0&&<p>Source-listed replacements: {selected.replacedBy.join(', ')}</p>}</div>}
   <label>Find in this assembly<input type="search" value={query} onChange={event=>{setQuery(event.target.value);setLimit(30);}} placeholder="Part name or BMW number"/></label>
   <ul className="workshop-catalog-positions">{rows.slice(0,limit).map(item=><li key={item.id}><button aria-pressed={positionId===item.id} onClick={()=>choose(item.id)}><small>{item.reference||'—'}</small><span>{item.name}<strong>{item.number}</strong></span></button></li>)}</ul>
   {rows.length>limit&&<button onClick={()=>setLimit(n=>n+40)}>Show more positions ({rows.length-limit})</button>}
   {!rows.length&&<p>No positions match. Try another name or clear the search.</p>}
   <details><summary>Source and applicability</summary><p>{page.sourceConditions}</p>{page.unselectedOptions&&<p>{page.unselectedOptions}</p>}<DocumentLink href={page.sourceUrl} target="_blank" rel="noreferrer">Original source listing ↗</DocumentLink></details>
  </>}
 </section>;
}

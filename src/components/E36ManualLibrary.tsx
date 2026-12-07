"use client";
import {useState} from 'react';
import {BookOpen,Search} from 'lucide-react';
import {DocumentLink} from './DocumentLink';
import {PageIntro} from './common';
import {e36Sources} from '../series/e36-manual';
import procedures from '../series/e36-repair-sources.json';
import {useApp} from './context';
import {useReferenceSelection} from '../vehicle/use-reference-selection';
import {compactSelection} from '../series/e36-compact-quick-reference';
import {e36CompactId,e36CompactSources} from '../series/e36-compact';
import {guidesForReference} from '../repair/library';

export function E36ManualLibrary({chapterId,initialQuery='',initialReference}:{chapterId?:string;initialQuery?:string;pdfPage?:string;initialReference?:string}){
  const {vehicle}=useApp(),selection=useReferenceSelection(initialReference);
  const compact=compactSelection(vehicle.model,selection.selected?.id??initialReference);
  const[query,setQuery]=useState(initialQuery);
  const allSources=compact?e36CompactSources:e36Sources;
  const sources=chapterId==='EWD'?allSources.filter(s=>s.id==='EWD'):allSources;
  const entries=compact?guidesForReference('e36',e36CompactId).map(guide=>({id:guide.slug,title:guide.title,systems:[guide.system]})):procedures;
  const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return <div className="page">
    <PageIntro eyebrow="BMW E36 / SERVICE LITERATURE" title="Manuals and factory procedures." description={compact?'1995 318ti Compact · M42B18':'1995 325i Coupe · US 325is · M50TU'}/>
    <div className="chapter-list">{sources.map(source=><a key={source.id} href={source.url} target="_blank" rel="noreferrer"><span className="chapter-code"><BookOpen size={21}/></span><div><h3>{source.title}</h3><p>{source.scope}</p></div></a>)}</div>
    {chapterId!=='EWD'&&<><label className="input-icon"><Search size={18}/><input aria-label="Find an E36 manual procedure" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Component or repair"/></label>
      <div className="article-rows">{entries.filter(p=>words.every(w=>(p.title+' '+p.systems.join(' ')).toLowerCase().includes(w))).map(p=><DocumentLink key={p.id} href={'/repairs/'+p.id+(compact?'?reference='+e36CompactId:'')}><BookOpen size={18}/><div><h3>{p.title}</h3><p>Factory procedure and related component references</p></div></DocumentLink>)}</div></>}
  </div>;
}

"use client";
import {lazy,Suspense,useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import {DocumentLink} from './DocumentLink';
import {useApp} from './context';
import {quickReferenceModelTopic,quickReferenceModelTopics} from '../data/quick-reference-model';
const WorkshopExplorer=lazy(()=>import('../digital-twin/public/WorkshopExplorer').then(module=>({default:module.WorkshopExplorer})));
function updateQuery(values:Record<string,string|undefined>){const url=new URL(window.location.href);for(const[key,value]of Object.entries(values)){if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);}window.history.replaceState(window.history.state,'',url);}
export function ModelReference({initialReference, initialFocus=""}:{initialReference?:string;initialFocus?:string}) {
  const {series} = useApp();
  const [focus,setFocus] = useState(initialFocus);
  const topic = quickReferenceModelTopic(focus,series);
  const lookup=topic?new URL(topic.lookup.href,'https://e34lore.com'):undefined;
  if(lookup&&initialReference)lookup.searchParams.set('reference',initialReference);
  return <>
    <div className="qr-model-topic">
    <label className="reference-model-choice">
      <span>Highlight on the car</span>
      <select value={topic ? focus : ""} onChange={event=>{
        const value=event.target.value;
        setFocus(value);
        updateQuery({focus:value||undefined});
      }}>
        <option value="">Whole car</option>
        {topic?.fuse&&<option value={focus}>{topic.label}</option>}
        {quickReferenceModelTopics(series).map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
    </label>
    {topic&&lookup&&<DocumentLink className="qr-text-link" href={lookup.pathname+lookup.search+lookup.hash}>{topic.lookup.label}<ArrowUpRight size={14}/></DocumentLink>}
    </div>
    <Suspense fallback={<p role="status">Loading the 3D view…</p>}>
      <WorkshopExplorer quickReference initialReference={initialReference} referenceFocus={topic ? focus : ""}/>
    </Suspense>
  </>;
}

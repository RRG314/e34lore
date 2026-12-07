"use client";
import {useState} from 'react';
import {ChevronRight,Layers} from 'lucide-react';
import {assemblyChildren,assemblyPath} from './workspace';
import type {ReferenceModel} from './model';

export function WorkshopHierarchy({model,scope,selected,onOpen,onSelect}:{model:ReferenceModel;scope:string;selected:string|null;onOpen:(id:string)=>void;onSelect:(id:string)=>void}){
 const [limit,setLimit]=useState(40),children=assemblyChildren(model,scope),selectedPath=selected?assemblyPath(model,selected):[],path=selectedPath.some(node=>node.id===scope)?selectedPath:assemblyPath(model,scope);
 return <div className="workshop-hierarchy">
  <nav aria-label="Assembly path">{path.map((node,index)=><span key={node.id}>{index>0&&<ChevronRight size={12}/>}<button aria-current={node.id===scope?'location':undefined} onClick={()=>onOpen(node.id)}>{node.id==='vehicle'?'Complete car':node.name}</button></span>)}</nav>
  <details key={scope} open={scope!=='vehicle'}><summary><Layers size={14}/>{scope==='vehicle'?'Systems and assemblies':'Parts in this assembly'}<span>{children.length}</span></summary>
   <ul>{children.slice(0,limit).map(node=>{const nested=model.nodes.some(child=>child.parentId===node.id);return <li key={node.id}><button aria-pressed={selected===node.id} onClick={()=>nested||!node.assetId?onOpen(node.id):onSelect(node.id)}><span>{node.name}</span>{nested&&<ChevronRight size={14}/>}</button></li>;})}</ul>
   {children.length>limit&&<button onClick={()=>setLimit(n=>n+40)}>Show more parts</button>}
   {!children.length&&<p>This component has no separately modeled children.</p>}
  </details>
 </div>;
}

export function ComponentPanelResize(){
 const [width,setWidth]=useState(350);
 function resize(element:HTMLElement,value:number){const frame=element.closest<HTMLElement>('.reference-frame');if(!frame)return;const next=Math.round(Math.max(280,Math.min(value,Math.min(640,frame.clientWidth*.58))));frame.style.setProperty('--part-width',next+'px');setWidth(next);}
 return <div className="component-panel-resize" role="separator" tabIndex={0} aria-label="Resize component panel" aria-orientation="vertical" aria-valuemin={280} aria-valuemax={640} aria-valuenow={width}
  onKeyDown={event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();resize(event.currentTarget,width+(event.key==='ArrowLeft'?20:-20));}}}
  onPointerDown={event=>{event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);}}
  onPointerMove={event=>{if(event.currentTarget.hasPointerCapture(event.pointerId)){const frame=event.currentTarget.closest('.reference-frame');if(frame)resize(event.currentTarget,frame.getBoundingClientRect().right-event.clientX);}}}
  onPointerUp={event=>{if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);}}/>
}

"use client";
import{DocumentLink}from"../../components/DocumentLink";
import { lazy, Suspense,useCallback,useEffect,useState,useRef,type MouseEvent } from 'react';
import {componentWorkshopHref,requestedComponent,type ComponentContext} from '../../servicing/context';
import {seriesForModel} from '../../series/registry';
import {useApp}from'../../components/context';
import {rememberReferenceChoice,useReferenceSelection}from'../../vehicle/use-reference-selection';
import {referenceRelease} from './load-reference';
import { VehicleReferenceSelector } from './VehicleReferenceSelector';
import { BookOpen } from 'lucide-react';
const Build=lazy(()=>import('../../build-studio/BuildStudio').then(m=>({default:m.BuildStudio})));
const Catalog = lazy(() => import('../../components/CatalogBrowser').then(m => ({ default: m.CatalogBrowser })));
const Model = lazy(() => import('./ReferenceWorkshop').then(m => ({ default: m.ReferenceWorkshop })));
type Props = Parameters<typeof import('./ReferenceWorkshop').ReferenceWorkshop>[0] & { diagrams?: boolean;buildMode?:boolean;buildProject?:string;workshopMode?:string;quickReference?:boolean;buildPreview?:boolean };

export function WorkshopExplorer({ diagrams,buildMode,buildProject,workshopMode,quickReference,buildPreview, ...modelProps }: Props) {
  const{vehicleReady,series,vehicle}=useApp();
  const initialMode=diagrams?'diagrams':buildMode?'build':workshopMode==='repair'||modelProps.repairMode||modelProps.repairTask?'repair':workshopMode==='explore'||modelProps.initialPart||modelProps.initialNode?'explore':'repair';
  const [mode,setMode]=useState<string>(initialMode);
  const [component,setComponent]=useState<Partial<ComponentContext>>(()=>({partId:modelProps.initialPart,nodeId:modelProps.initialNode,positionId:modelProps.initialCatalogPosition,assemblyId:modelProps.initialAssembly,catalogContextId:modelProps.initialSourceContext}));
  const componentRef=useRef(component);useEffect(()=>{componentRef.current=component;},[component]);
  const [resumeSelection,setResumeSelection]=useState<Partial<ComponentContext>|null>(null);
  const [serviceId,setServiceId]=useState(modelProps.initialService||'');
  const [entry,setEntry]=useState<{context:Partial<ComponentContext>;sequence:number;diagrams:boolean}|undefined>();
  useEffect(()=>{const back=()=>{const q=new URLSearchParams(location.search);setMode(q.get('tab')==='diagrams'?'diagrams':q.get('mode')||'repair');const next=requestedComponent(Object.fromEntries(q));componentRef.current=next;setComponent(next);setServiceId(q.get('service')||'');setEntry(old=>({context:next,sequence:(old?.sequence||0)+1,diagrams:q.get('tab')==='diagrams'}));};window.addEventListener('popstate',back);return()=>window.removeEventListener('popstate',back);},[]);
  const selectionChanged=useCallback((next:Partial<ComponentContext>)=>{componentRef.current=next;setComponent(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);const current=new URL(location.href),selected=new URL(componentWorkshopHref(next),'https://e34lore.com');for(const key of ['part','node','assembly','context','catalog_position'])current.searchParams.delete(key);for(const [key,value] of selected.searchParams)current.searchParams.set(key,value);history.replaceState(history.state,'',current.pathname+current.search+current.hash);},[]);
  const resolution=useReferenceSelection(modelProps.initialReference);
  const explicit=!!modelProps.initialReference||!!modelProps.initialModelRevision;
  const pinned=explicit?referenceRelease(modelProps.initialModelRevision,modelProps.initialReference):null;
  const chosen=explicit ? (pinned && seriesForModel(pinned.id)===series ? pinned : null) : resolution.selected;
  const effectiveReference=chosen?.id;
  useEffect(()=>{if(explicit&&effectiveReference)rememberReferenceChoice(series,effectiveReference,vehicle);},[explicit,effectiveReference,series,vehicle]);
  const reference=chosen;
  const referenceProps={...modelProps,initialReference:effectiveReference||modelProps.initialReference,...(resumeSelection?{initialPart:resumeSelection.partId,initialNode:resumeSelection.nodeId,initialCatalogPosition:resumeSelection.positionId,initialAssembly:resumeSelection.assemblyId,initialSourceContext:resumeSelection.catalogContextId}:{})};
  if(quickReference) return <section className="qr-model" aria-label="Interactive car">
    <VehicleReferenceSelector reference={referenceProps.initialReference} unselected={!chosen} destination="/quick-reference/model"/>
    {!vehicleReady ? <p role="status">Loading your vehicle selection…</p> : chosen ?
      <Suspense fallback={<p role="status">Loading the 3D view…</p>}><Model {...referenceProps} embedded/></Suspense> :
      <p>Choose an available 3D reference from the car model list.</p>}
  </section>;
  const repair=mode==='repair';
  const navigation={vehicle:referenceProps.initialVehicle,scan:referenceProps.initialScan};
  const link=(target:string,service=serviceId,selected=component)=>{
    const url=new URL(componentWorkshopHref({...selected,referenceId:effectiveReference,modelRevision:referenceProps.initialModelRevision?Number(referenceProps.initialModelRevision):selected.modelRevision},navigation),'https://e34lore.com');
    url.searchParams.set('mode',target==='diagrams'?'explore':target);
    if(target==='repair'&&service)url.searchParams.set('service',service);
    if(target==='diagrams'){url.searchParams.set('tab','diagrams');if(reference&&'contextId' in reference&&reference.contextId&&!component.catalogContextId)url.searchParams.set('context',reference.contextId);}
    return url.pathname+url.search;
  };
  const changeMode=(target:string,service?:string)=>{if(target===mode&&service===undefined)return;if(service!==undefined)setServiceId(service);if(mode==='build')setResumeSelection(componentRef.current);setMode(target);const href=link(target,service??serviceId,componentRef.current);history.pushState({...history.state,workshopMode:target},'',(series==='e34'?'':`/${series}`)+href);};
  const modeClick=(event:MouseEvent<HTMLAnchorElement>,target:string)=>{if(event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();changeMode(target);};
  const controls=<nav className="reference-mode-controls" aria-label="Workshop">
    {!buildProject&&<VehicleReferenceSelector reference={referenceProps.initialReference} revision={referenceProps.initialModelRevision} unselected={!chosen} mode={mode}/> }
    <DocumentLink href={link('repair')} onClick={event=>modeClick(event,'repair')} aria-current={mode==='repair'?'page':undefined}>Repair</DocumentLink>
    <DocumentLink href={link('explore')} onClick={event=>modeClick(event,'explore')} aria-current={mode==='explore'?'page':undefined}>Explore</DocumentLink>
    <DocumentLink href={link('diagrams')} onClick={event=>modeClick(event,'diagrams')} aria-current={mode==='diagrams'?'page':undefined}><BookOpen size={15}/>Catalog diagrams</DocumentLink>
    <DocumentLink href={link('build')} onClick={event=>modeClick(event,'build')} aria-current={mode==='build'?'page':undefined}>Build</DocumentLink>
  </nav>;
  if(mode==='build')return <Suspense fallback={<p className="page" role="status">Loading Build Studio…</p>}><Build project={buildProject} reference={effectiveReference} controls={controls} preview={buildPreview}/></Suspense>;
  if(!referenceProps.repairMode&&(!vehicleReady||!chosen)&&mode!=='diagrams')return <section className="page reference-choice">
    <h1>{repair?'Repair':'Explore'} your {series.toUpperCase()}</h1>{controls}
    <p>{!vehicleReady?'Loading your vehicle selection…':resolution.status==='ambiguous'?'Choose a body and transmission reference. More than one illustrated model matches your selection.':'Choose an available 3D reference or open the repair guides for this car.'}</p>
    {vehicleReady&&repair&&<DocumentLink href="/repairs">Browse repair guides</DocumentLink>}
  </section>;
  return <Suspense fallback={<p className="page" role="status">Loading workshop references…</p>}>
    {mode==='diagrams'&&!chosen ? <Catalog presentation="workshop" initialPart={referenceProps.initialPart} workshopControls={controls}/>
      : <Model {...referenceProps} componentRequest={entry} initialService={repair?serviceId:undefined} guidedRepair={repair} catalogMode={mode==='diagrams'} referenceControls={controls} onModeChange={changeMode} onComponentChange={selectionChanged}/> }
  </Suspense>;
}

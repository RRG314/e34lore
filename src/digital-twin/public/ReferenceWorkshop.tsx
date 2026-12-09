"use client";
import { demoAssets } from "../../lib/backend";
import { isCenterSupportServicePart, supplementalPartLocation } from "../../servicing/part-location";
import { DocumentLink } from "../../components/DocumentLink";
import { ModelCredits, modelNotice } from "../../components/ModelCredits";
import { previewFeatures } from "../../release/features";
import { track } from "../../analytics/client";
import { useCallback, useEffect,useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, EyeOff, Focus, Layers, Maximize2, Minimize2, RotateCcw, Search, SlidersHorizontal, X, Save, Trash2 } from 'lucide-react';
import { loadReference, referenceRelease } from './load-reference';
import { garageIdentificationHref, journeyHref } from '../../domain/repair-journey';
import { componentHref, componentRepairHref, componentScannerHref, type ComponentContext } from '../../servicing/context';
import { guidedRepairHref } from './assembly-links';
import { GuidedRepairs, RepairAccess } from './GuidedRepairs';
import { assemblyProcedures, assemblyScene, availableAssemblyServices,assemblyCatalogParts, type AssemblyProcedure, type ManualLink } from './assembly-service';
import currentRelease from '../../../data/digital-twin/public-reference.json';
import { ComponentPartReference } from './ComponentPartReference';
import {repairRelationshipIndex,repairRelationshipQuery} from '../../repair/relationships';
import { CatalogSearchMatches, WorkshopCatalogBrowser,WorkshopCatalogPage } from './WorkshopCatalogBrowser';
import { catalogModelMatches, findCatalogNode, bindingFor,loadCatalogPage,type CatalogChoice,type CatalogSearchItem } from './catalog';
import {WorkshopHierarchy,ComponentPanelResize} from './WorkshopHierarchy';
import {componentSelection,nodeComponentContext,catalogChoiceContext,browseAssembly,setAssemblyExplosion,assemblyChildren,readWorkshopInspection,writeWorkshopInspection,type WorkshopInspection} from './workspace';
import {componentSearchScore} from '../../domain/search';
import { PageIntro } from '../../components/common';
import { ShareControls } from '../../components/ShareControls';
import { seriesHref } from '../../series/registry';
import { useApp } from '../../components/context';
import { useFullscreen } from '../../components/useFullscreen';
import { automaticGearboxScope, manualGearboxScope, isGearboxInspection, bodyTrimScope, isCabinTrimInspection, isEngineInspection, engineBayScope, frontSuspensionScope, rearSuspensionScope, defaultView, canOpenPanels, toggleOpening, hasCabinOpening, findNode, matches, members, visibleNodes, resolveInitial, savedView, mergeReferenceViews,scopedExplosion,hasExplosion, type OpeningPanel, type ReferenceModel, type ReaderView, type Viewpoint } from './model';
import { isWiringNode, isWiringScope, wiringFor, wiringNodeId, wiringScope } from '../../data/wiring-routes';
import { wiringBranch, withWiring } from './wiring-model';
import { WiringDetails } from './WiringDetails';
import type { ReferenceRenderer, ModelCamera } from './renderer';
import { WorkshopVehicle } from '../../vehicle/WorkshopVehicle';
import { engineMatches } from '../../vehicle/reference-context';
import { useOwnedCars } from '../../vehicle/use-owned-cars';
import { BearingInspection } from '../../repair/BearingInspection';
import { RepairPanel } from '../../repair/RepairPanel';
import { useRepairJourney } from '../../repair/use-journey';
import { quickReferenceHighlights } from '../../data/quick-reference-model';
import { featureActivity } from '../../lib/feature-activity';
import {CameraControls} from './CameraControls';
type Saved = {
    name: string;
    view: ReaderView;
    camera: ModelCamera | null;
    revision: number;
};
function ServiceReferences({step,sources}:{step?:ManualLink;sources:readonly ManualLink[]}){
    const primary=step??sources[0];
    const others=[...new Map(sources.filter(source=>source.href!==primary?.href).map(source=>[source.href,source])).values()];
    const link=(source:ManualLink)=><DocumentLink key={source.href} href={source.href} target="_blank" rel="noreferrer">{source.title} <ArrowUpRight size={13}/></DocumentLink>;
    return <div className="reference-assembly-sources">
        {primary&&link(primary)}
        {others.length>0&&<details><summary>Other references ({others.length})</summary><div>{others.map(link)}</div></details>}
    </div>;
}
export function ReferenceWorkshop({embedded=false,referenceControls,buildAppearance,guidedRepair=false,initialService,repairComponent,repairMode,repairTask,initialVehicle,initialScan, initialPart, initialNode, initialSystem, initialCatalogPosition, initialModelRevision,initialReference, referenceFocus,initialAssembly,initialSourceContext,catalogMode=false,onModeChange,onComponentChange,componentRequest }: {
    embedded?:boolean;
    buildAppearance?:import("../../build-studio/schema").BuildAppearance;
    referenceControls?:import("react").ReactNode;
    guidedRepair?:boolean;initialService?:string;repairTask?:string;repairMode?:boolean;initialVehicle?:string;initialScan?:string;
    initialModelRevision?:string;initialReference?:string;
    initialPart?: string;
    initialNode?: string;
    initialSystem?: string;
    initialCatalogPosition?: string;
    repairComponent?: Partial<ComponentContext>;
    referenceFocus?: string;
    componentRequest?:{context:Partial<ComponentContext>;sequence:number;diagrams?:boolean};
    initialAssembly?:string;initialSourceContext?:string;catalogMode?:boolean;onModeChange?:(mode:string,service?:string)=>void;onComponentChange?:(context:Partial<ComponentContext>)=>void;
}) {
    const { user, toast,vehicle,series } = useApp(); const owned = useOwnedCars(),journey=useRepairJourney(initialScan);
    const[appearanceStatus,setAppearanceStatus]=useState('');
    const appearanceRef=useRef(buildAppearance);
    const wiringEnabled = !embedded && !buildAppearance && !repairMode;
    useEffect(()=>{appearanceRef.current=buildAppearance;renderer.current?.setBuildAppearance(buildAppearance||null);},[buildAppearance]);
    const[configurationHidden,setConfigurationHidden]=useState<string[]>([]);
    const[repairXray,setRepairXray]=useState(true),[repairSelection,setRepairSelection]=useState<{node:string|null;seq:number}>({node:null,seq:0});
    const procedureFocus=useRef(true),pendingRepairScene=useRef<{hidden:string[];selected:string}|null>(null);
    const requestedRelease=referenceRelease(initialModelRevision,repairMode?undefined:initialReference);
    const release=requestedRelease||currentRelease,referenceAvailable=!!requestedRelease;
    const resumeKey=!embedded&&!repairMode&&!buildAppearance ? 'e34.workshop.inspection.v2.'+[user?.id||'guest',release.id,release.revision].join('.') : '';
    const modelRef=useRef<ReferenceModel|null>(null),selectionRef=useRef<Partial<ComponentContext>>({partId:initialPart,nodeId:initialNode,positionId:initialCatalogPosition,assemblyId:initialAssembly,catalogContextId:initialSourceContext});
    const callbackRef=useRef(onComponentChange);useEffect(()=>{callbackRef.current=onComponentChange;},[onComponentChange]);
    const [selectionContext,setSelectionContext]=useState<Partial<ComponentContext>>({partId:initialPart,nodeId:initialNode,positionId:initialCatalogPosition,assemblyId:initialAssembly,catalogContextId:initialSourceContext});
    const publishContext=useCallback((next:Partial<ComponentContext>)=>{selectionRef.current=next;setSelectionContext(next);callbackRef.current?.(next);},[]);
    const loadRequest=useRef({guidedRepair,initialService,initialPart,initialNode,initialSystem,initialCatalogPosition,initialSourceContext,catalogMode});useLayoutEffect(()=>{loadRequest.current={guidedRepair,initialService,initialPart,initialNode,initialSystem,initialCatalogPosition,initialSourceContext,catalogMode};},[guidedRepair,initialService,initialPart,initialNode,initialSystem,initialCatalogPosition,initialSourceContext,catalogMode]);
    const [panelExpanded,setPanelExpanded]=useState(false),[catalogOpen,setCatalogOpen]=useState(catalogMode),[catalogAssembly,setCatalogAssembly]=useState(initialAssembly||''),[catalogChoice,setCatalogChoice]=useState<CatalogChoice|null>(null),[catalogNotice,setCatalogNotice]=useState('');
    const explorationRef=useRef<WorkshopInspection|null>(null),repairViewRef=useRef<WorkshopInspection|null>(null),modeRef=useRef(guidedRepair);
    const[earlier,setEarlier]=useState<{revision:number;count:number}[]>([]);
    const [model, setModel] = useState<ReferenceModel | null>(null), [view, setView] = useState<ReaderView>(defaultView), [query, setQuery] = useState(''), [details, setDetails] = useState(false), [status, setStatus] = useState('Loading the vehicle model…'), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0), [cameraAction, setCameraAction] = useState({ seq: 0, preset: 'overview' as Viewpoint }), [fitAction, setFitAction] = useState<{seq:number;id?:string;parts?:readonly string[];preset?:Viewpoint}>({ seq: 0 }), [saved, setSaved] = useState<Saved[]>([]), [name, setName] = useState('My inspection'), [options, setOptions] = useState(false);
    const referenceScene=useMemo(()=>model&&referenceFocus?quickReferenceHighlights(model,referenceFocus):null,[model,referenceFocus]);
    const detailRef = useRef<HTMLElement>(null), host = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null), renderer = useRef<ReferenceRenderer | null>(null), previous = useRef<ReaderView>(view), fullscreen = useFullscreen(), savedKey = 'e34.reference.views.v1.' + (user?.id || 'visitor');
    const pick=useCallback((id:string,reveal=false)=>{
        track('component_select','node:'+id);const m=modelRef.current,node=m?.nodes.find(node=>node.id===id);
        if(m&&node){publishContext(nodeComponentContext(m,node));const binding=m.catalog?.bindings[id];setCatalogAssembly(binding?.assemblyIds[0]||'');if(!binding?.assemblyIds.length)setCatalogOpen(false);}
        setCatalogChoice(null);setCatalogNotice('');setPanelExpanded(false);setDetails(true);setQuery('');
        setRepairSelection(value=>({node:id,seq:value.seq+1}));
        setView(value=>{
            if(isWiringNode(id))return {...value,scope:isWiringScope(value.scope)?value.scope:wiringScope,selected:id,shell:'hidden',cabin:null};
            const within=m&&members(m,value.scope).has(id);
            return {...value,selected:id,isolated:reveal?null:value.isolated,cabin:reveal?null:value.cabin,
                ...(reveal||!within?{scope:'vehicle'}:{}),...(reveal?{shell:'ghost' as const,internals:true,highlights:m?[...members(m,id)]:[id]}:{highlights:undefined}),
                hidden:reveal&&m?value.hidden.filter(hidden=>!members(m,hidden).has(id)):value.hidden};
        });
        if(reveal){setFitAction(action=>({seq:action.seq+1,id}));requestAnimationFrame(()=>frame.current?.querySelector('.reference-stage')?.scrollIntoView({block:'nearest'}));}
    },[publishContext]);
    const selectOpeningPanel = useCallback((model: ReferenceModel, panelId: string, selectedId=panelId) => {
        track('component_select', 'node:' + selectedId);
        publishContext(nodeComponentContext(model,model.nodes.find(node=>node.id===selectedId)!));
        setDetails(true);setPanelExpanded(false);setCatalogChoice(null);
        setQuery('');
        setView(view => toggleOpening(model, { ...view, selected: selectedId }, panelId));
    }, [publishContext]);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset the external model load status when its pinned URL changes.
    useEffect(() => { let active = true, ready = false; const abort = new AbortController(); setStatus('Loading the vehicle model…'); setFailed(false); const loadStarted=performance.now();let loadReported=false; Promise.all([referenceAvailable?loadReference(abort.signal,release.revision,release.id):Promise.reject(Error('That saved reference is unavailable.')), import('./renderer')]).then(([data, module]) => { if (!active || !host.current)
        return; const m = wiringEnabled ? withWiring(data) : data; if (m.id !== release.id || m.revision !== release.revision)
        throw Error('The vehicle reference version did not match.'); const {guidedRepair,initialService,initialPart,initialNode,initialSystem,initialCatalogPosition,catalogMode}=loadRequest.current; const validSource=!loadRequest.current.initialSourceContext||loadRequest.current.initialSourceContext===m.catalog?.context.id; const initial = resolveInitial(m, validSource?initialPart:undefined, validSource?initialNode:undefined, initialSystem); if(!validSource)setCatalogNotice('This catalog selection belongs to a different vehicle reference. Choose a position from this car’s catalog.'); if(repairMode){initial.scope='vehicle';initial.selected=pendingRepairScene.current?.selected||'m50:water-pump';initial.hidden=pendingRepairScene.current?.hidden.filter(n=>n!==initial.selected)||[];initial.internals=true;initial.shell='ghost';} if(embedded&&initial.selected){initial.internals=true;initial.shell="ghost";} if(initial.selected&&!initialSystem&&!repairMode){initial.scope='vehicle';initial.shell='ghost';initial.internals=true;} if(isWiringScope(initial.scope))initial.shell='hidden'; const resolved=componentSelection(m,selectionRef.current);const catalogNode=resolved.node||(validSource&&!initialCatalogPosition?supplementalPartLocation(m,initialPart)?.node:null); if(catalogNode&&!repairMode){initial.selected=catalogNode.id;initial.scope='vehicle';initial.internals=true;initial.shell='ghost';} if(initial.selected&&!repairMode&&!initialSystem)initial.highlights=[...members(m,initial.selected)];
        const requestedService=guidedRepair&&initialService
            ? availableAssemblyServices(m).find(service=>service.id===initialService) : undefined;
        if(requestedService){
            Object.assign(initial,serviceView(requestedService));
            setCameraAction(action=>({seq:action.seq+1,preset:'underbody'}));
        }
        const retained=resumeKey?readWorkshopInspection(resumeKey,m):null;
        const explicit=!!(initialPart||initialNode||initialCatalogPosition||initialService||initialSystem);
        const sameSelection=retained&&(!initialCatalogPosition||retained.component.positionId===initialCatalogPosition)&&(!initialNode||retained.component.nodeId===initialNode)&&(!initialPart||retained.component.partId===initialPart)&&(!initialService||retained.view.assemblyService?.id===initialService)&&!initialSystem;
        const resume=retained&&(!explicit||sameSelection);
        if(resume){const snapshot=!guidedRepair&&retained.view.assemblyService?retained.exploration:retained;Object.assign(initial,snapshot?.view||defaultView());selectionRef.current=snapshot?.component||retained.component;explorationRef.current=retained.exploration||null;if(retained.view.assemblyService)repairViewRef.current=retained;}
        else if(initial.selected){selectionRef.current={...nodeComponentContext(m,m.nodes.find(node=>node.id===initial.selected)!),...selectionRef.current,referenceId:m.id,modelRevision:m.revision};}
        const restoreCamera=resume?(!guidedRepair&&retained.view.assemblyService?retained.exploration?.camera:retained.camera):null;
        modelRef.current=m;publishContext({...selectionRef.current,referenceId:m.id,modelRevision:m.revision});
        ready=true;setModel(m); setView(initial); setDetails(!embedded&&!repairMode&&(!!initial.selected||catalogMode)); previous.current = initial; renderer.current = new module.ReferenceRenderer(host.current, m, initial, pick, (text, error = false) => { if (active) {
        setStatus(text);
        setFailed(error);
        if(error)track(loadReported?'render_error':'model_error','/workshop',{code:loadReported?'webgl':'model'});
        else if(!text&&!loadReported){loadReported=true;if(restoreCamera)requestAnimationFrame(()=>renderer.current?.restoreCamera(restoreCamera));if(embedded&&initial.selected&&isCenterSupportServicePart(initialPart||''))setCameraAction(a=>({seq:a.seq+1,preset:'underbody'}));track('model_loaded','/workshop',{value:Math.min(300000,performance.now()-loadStarted)});}
    } },setAppearanceStatus,embedded||repairMode?undefined:(id,partId)=>selectOpeningPanel(m,id,partId));renderer.current.setBuildAppearance(appearanceRef.current||null);renderer.current.setProcedureFocus(!!repairMode&&procedureFocus.current); }).catch(() => { if (active && !abort.signal.aborted) {
        track('model_error','/workshop',{code:'model'});setFailed(true);
        setStatus(referenceAvailable?'The car model could not load. Check your connection and reload it.':'That saved reference is not available. Open the current workshop to continue.');
    } }); return () => { if(ready&&resumeKey&&modelRef.current)writeWorkshopInspection(resumeKey,modelRef.current,{view:previous.current,camera:renderer.current?.cameraPose()||null,component:selectionRef.current,exploration:explorationRef.current||undefined}); active = false; abort.abort(); renderer.current?.dispose(); renderer.current = null; }; }, [resumeKey,retry,referenceAvailable,pick,selectOpeningPanel,publishContext,repairMode,embedded,wiringEnabled,release.id,release.revision]);
    useEffect(()=>{if(!model||!resumeKey)return;const remember=()=>writeWorkshopInspection(resumeKey,model,{view:previous.current,camera:renderer.current?.cameraPose()||null,component:selectionRef.current,exploration:explorationRef.current||undefined});window.addEventListener('pagehide',remember);return()=>window.removeEventListener('pagehide',remember);},[model,resumeKey]);
    useEffect(()=>{
        if(modeRef.current===guidedRepair)return;modeRef.current=guidedRepair;
        if(!guidedRepair&&previous.current.assemblyService){repairViewRef.current={view:previous.current,camera:renderer.current?.cameraPose()||null,component:selectionRef.current};const prior=explorationRef.current;if(prior){publishContext(prior.component);setView(prior.view);setDetails(!!prior.view.selected);setPanelExpanded(false);if(prior.camera)requestAnimationFrame(()=>renderer.current?.restoreCamera(prior.camera!));}else setView({...defaultView(),scope:previous.current.scope});}
        else if(guidedRepair&&repairViewRef.current){const prior=repairViewRef.current;publishContext(prior.component);setView(prior.view);setDetails(!!prior.view.selected);setPanelExpanded(false);if(prior.camera)requestAnimationFrame(()=>renderer.current?.restoreCamera(prior.camera!));}
    },[guidedRepair,publishContext]);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Synchronize the inspector with Workshop route navigation.
    useEffect(()=>{setCatalogOpen(catalogMode);if(catalogMode)setDetails(true);},[catalogMode]);
    useEffect(() => {
        if (!model || referenceFocus === undefined) return;
        const parts = referenceScene?.parts.map(part=>part.id) ?? [];
        const preset = referenceScene?.viewpoint ?? 'overview';
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Reposition the shared WebGL viewer for a reference lookup.
        setView(v=>({...defaultView(), explosion:v.explosion, ...(parts.length ? {shell:'ghost',internals:true,highlights:parts,highlightViewpoint:preset} : {})}));
        setDetails(false);
        setFitAction(action=>({seq:action.seq+1,parts:parts.length?parts:undefined,preset}));
    }, [model, referenceFocus, referenceScene]);
    useEffect(() => { const r = renderer.current; if (!r)
        return; r.update({...view,hidden:[...view.hidden,...(repairMode?configurationHidden:[])]}); const old = previous.current; if (view.cabin !== old.cabin && view.cabin)
        r.viewpoint(view.cabin === 'driver' ? 'driver' : 'rear-seat');
    else if(old.cabin&&!view.cabin)r.viewpoint('overview'); previous.current = view; }, [view,configurationHidden,repairMode]);
    useEffect(() => { if (cameraAction.seq)
        renderer.current?.viewpoint(cameraAction.preset); }, [cameraAction]);
    useEffect(() => { if (fitAction.seq)
        renderer.current?.fit(fitAction.parts??fitAction.id,fitAction.preset); }, [fitAction]);
    useEffect(() => { try {
        const rows = JSON.parse(localStorage.getItem(savedKey) || '[]');
        const valid=Array.isArray(rows)?rows.map(s=>savedView(s)).filter((s):s is Saved=>!!s).slice(0,640):[];
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Restore bounded device views from the active account/revision storage key.
        setSaved(valid.filter(s=>s.revision===release.revision).slice(0,20));
        setEarlier([...new Set(valid.filter(s=>s.revision!==release.revision&&referenceRelease(s.revision)).map(s=>s.revision))].map(revision=>({revision,count:valid.filter(s=>s.revision===revision).length})));
    }
    catch {
        setSaved([]);
        setEarlier([]);
    } }, [savedKey,release.revision]);
    const serviceParts = view.assemblyService ? assemblyScene(view.assemblyService).parts : null;
    const relationshipQuery=repairRelationshipQuery(query),searchTerm=relationshipQuery?.term??query;
    const selected = model?.nodes.find(n => n.id === view.selected), systems = model?.nodes.filter(n => n.kind === 'system') || [], scope = model?.nodes.find(n => n.id === view.scope), results = useMemo(() => model && query.trim() ? model.nodes.filter(n => (n.assetId||n.kind==='assembly'||n.kind==='system') && (!serviceParts || serviceParts.has(n.id)) && (matches(n, searchTerm)||!!model.catalog&&catalogModelMatches(n,searchTerm,model.catalog))).sort((a,b)=>Number(b.kind==='assembly')-Number(a.kind==='assembly')||Number(!!b.oem)-Number(!!a.oem)).slice(0, 30) : [], [model, query, searchTerm, serviceParts]);
    const activeExplosion=scopedExplosion(view);
    const explosionTarget=selected&&model&&assemblyChildren(model,selected.id).length?selected.id:view.scope;
    const explosionAmount=scopedExplosion(view,explosionTarget);
    const selectedBinding=selected&&model?.catalog?bindingFor(selected.id,model.catalog):undefined;
    const activeCatalogAssembly=model?.catalog?.assemblies[catalogAssembly]?catalogAssembly:selectedBinding?.assemblyIds[0]||model?.catalog?.systems[view.scope]?.[0]||'';
    const panelVisible=details&&!!(selected||catalogOpen||catalogChoice);

    const fit = (id?: string) => setFitAction(a => ({ seq: a.seq + 1, id }));
    function openReferencePart(id:string) {
        setView(v=>({...v,scope:'vehicle',cabin:null,shell:'ghost',internals:true,hidden:[],highlights:referenceScene?.parts.map(part=>part.id)}));
        pick(id);
        fit(id);
    }
    function expandDetails(){
        setPanelExpanded(true);
        if(matchMedia('(max-width:700px)').matches)requestAnimationFrame(()=>frame.current?.querySelector('.reference-stage')?.scrollIntoView({block:'start'}));
    }
    function focusSelected() {
        if(!selected)return;
        // A close camera inside the assembled car can be blocked by neighboring
        // meshes. Embedded inspection isolates the selected modeled assembly.
        if(embedded)openScope(selected.id);
        fit(selected.id);
    }
    function isolateSelected() {
        if(!selected||!model)return;
        track('isolate','node:'+selected.id);
        setView(value=>value.isolated
            ? {...browseAssembly(model,value,'vehicle'),selected:selected.id,isolated:null,shell:'ghost',internals:true,highlights:[...members(model,selected.id)]}
            : {...value,isolated:selected.id,internals:true});
        fit(view.isolated?'vehicle':selected.id);
    }
    function wholeCar() {
        setView(v=>({...v,scope:'vehicle',hidden:[],explosion:0,assemblyExplosions:{},isolated:null,cabin:null,internals:true,shell:'ghost'}));
        setCameraAction(a=>({seq:a.seq+1,preset:model&&isCenterSupportServicePart(initialPart||'')?'underbody':'overview'}));
    }
    function openScope(id:string){
        if(!model)return;track('assembly_view','node:'+id);
        const wiring=isWiringScope(id);
        setView(value=>({...browseAssembly(model,value,id),highlights:undefined,shell:wiring?'hidden':isWiringScope(value.scope)?'solid':value.shell,
            internals:!wiring&&(isGearboxInspection(id)||isEngineInspection(id)||value.internals)}));
        setDetails(false);setPanelExpanded(false);setCatalogChoice(null);setCatalogNotice('');
        setFitAction(action=>({seq:action.seq+1,id}));
    }
    function openDiagram(id:string,position?:string){
        if(!model?.catalog?.assemblies[id])return;
        const same=selectedBinding?.assemblyIds.includes(id);
        publishContext({...selectionRef.current,assemblyId:id,catalogContextId:model.catalog.context.id,positionId:position,...(!same?{partId:undefined,nodeId:undefined}:{})});
        onModeChange?.('diagrams');setCatalogAssembly(id);setCatalogOpen(true);setDetails(true);setPanelExpanded(true);
        if(!same){const scope=model.catalog.assemblies[id].systemIds.find(id=>model.nodes.some(node=>node.id===id));if(scope){setView(value=>({...browseAssembly(model,value,scope),selected:null}));setFitAction(action=>({seq:action.seq+1,id:scope}));}}
    }
    function chooseCatalog(choice:CatalogChoice,showDiagram=true){
        if(!model)return;const request=catalogChoiceContext(choice,model),resolved=componentSelection(model,request);
        if(resolved.node)pick(resolved.node.id,true);
        else {setView(value=>({...browseAssembly(model,value,resolved.scope),selected:null,isolated:null,shell:'ghost',internals:true}));setFitAction(action=>({seq:action.seq+1,id:resolved.scope}));}
        publishContext(resolved.context);setCatalogChoice(choice);setCatalogAssembly(choice.assemblyId);setCatalogOpen(showDiagram);setDetails(true);setQuery('');if(showDiagram)onModeChange?.('diagrams');
        setCatalogNotice(resolved.geometry==='none'?'No individual 3D model is linked to this catalog position. The associated assembly is shown.':resolved.geometry==='assembly'?'The model shows the containing assembly. This catalog item is not a separate mesh.':'');
    }
    async function chooseCatalogSearch(item:CatalogSearchItem){
        if(!model?.catalog)return;setCatalogNotice('Loading this catalog position…');
        try{const page=await loadCatalogPage(item.assemblyId,undefined,model.catalog),choice=page.items.find(row=>row.id===item.positionId);if(choice)chooseCatalog({...choice,assemblyId:page.assemblyId,contextId:page.contextId});else setCatalogNotice('That source position is unavailable. Choose another catalog result.');}catch{setCatalogNotice('The catalog position could not load. Try it again.');}
    }
    const catalogPick=useRef(chooseCatalog);useEffect(()=>{catalogPick.current=chooseCatalog;});
    useEffect(()=>{
        if(!model?.catalog||!initialAssembly||!initialCatalogPosition||!model.catalog.assemblies[initialAssembly]||initialSourceContext&&initialSourceContext!==model.catalog.context.id)return;
        let live=true;const controller=new AbortController();
        loadCatalogPage(initialAssembly,controller.signal,model.catalog).then(page=>{const item=page.items.find(item=>item.id===initialCatalogPosition);if(live&&item){const choice={...item,assemblyId:page.assemblyId,contextId:page.contextId};if(previous.current.assemblyService||componentSelection(model,catalogChoiceContext(choice,model)).node?.id===previous.current.selected){setCatalogChoice(choice);setCatalogAssembly(page.assemblyId);}else catalogPick.current(choice,loadRequest.current.catalogMode);}}).catch(()=>{if(live)setCatalogNotice('The requested catalog position could not load. Retry from its assembly.');});
        return()=>{live=false;controller.abort();};
    },[model,initialAssembly,initialCatalogPosition,initialSourceContext]);
    useEffect(()=>{
        if(!model||!componentRequest)return;const request=componentRequest.context;
        const resolved=componentSelection(model,request);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Apply the component carried by a browser history entry.
        publishContext(resolved.context);
        if(resolved.node)pick(resolved.node.id,true);
        if(request.assemblyId&&model.catalog?.assemblies[request.assemblyId]){setCatalogAssembly(request.assemblyId);if(request.positionId)loadCatalogPage(request.assemblyId,undefined,model.catalog).then(page=>{const item=page.items.find(item=>item.id===request.positionId);if(item)catalogPick.current({...item,assemblyId:page.assemblyId,contextId:page.contextId},componentRequest.diagrams??false);}).catch(()=>setCatalogNotice('The saved catalog selection could not load.'));}
    },[model,componentRequest,pick,publishContext]);
    const serviceChoices = useMemo(() => !embedded && !repairMode && !buildAppearance
        ? availableAssemblyServices(model) : [], [embedded, repairMode, buildAppearance, model]);
    useEffect(()=>{
        if(!model||!guidedRepair||!initialService||previous.current.assemblyService?.id===initialService)return;
        const requested=availableAssemblyServices(model).find(service=>service.id===initialService);if(!requested)return;
        if(!previous.current.assemblyService)explorationRef.current={view:previous.current,camera:renderer.current?.cameraPose()||null,component:selectionRef.current};
        setView(repairViewRef.current?.view.assemblyService?.id===initialService?repairViewRef.current.view:serviceView(requested));setDetails(false);setCameraAction(action=>({seq:action.seq+1,preset:'underbody'}));
    },[model,guidedRepair,initialService]);
    const selectedRepairs=selected?serviceChoices.filter(service=>assemblyCatalogParts(service).includes(selected.id)):[];
    const relatedSearch=relationshipQuery&&model?repairRelationshipIndex.find(model.id,model.revision,results.map(node=>node.id)).filter(relation=>!relationshipQuery.access||relation.roles.some(role=>['access','remove','disconnect','reposition','open'].includes(role))):[];
    const relatedIds=new Set(relatedSearch.map(relation=>relation.procedure.id));
    const repairMatches=query.trim()?serviceChoices.filter(service=>relationshipQuery?relatedIds.has(service.id):componentSearchScore(service.title,query)>0).slice(0,4):[];
    const progress = view.assemblyService;
    const procedure = progress ? assemblyProcedures[progress.id] : undefined;
    const serviceSide = procedure?.side && serviceChoices.find(choice=>
        choice.side && choice.side!==procedure.side && choice.title===procedure.title);
    const serviceStep = progress ? procedure?.steps[progress.completed] : undefined;
    const serviceFocus = progress ? assemblyScene(progress).focus[0] : undefined;
    useEffect(() => {
        if (progress?.id) frame.current?.scrollIntoView({block:'start'});
    }, [progress?.id]);
    function startAssemblyService(choice: AssemblyProcedure) {
        featureActivity('repair_job');
        explorationRef.current={view:previous.current,camera:renderer.current?.cameraPose()||null,component:selectionRef.current};
        onModeChange?.('repair',choice.id);setCatalogOpen(false);
        setView(serviceView(choice));
        setDetails(false);
        setCameraAction(action => ({ seq: action.seq + 1, preset: 'underbody' }));
    }
    function advanceAssemblyService(direction: -1 | 1) {
        featureActivity('repair_step');
        setView(current => {
            if (!current.assemblyService) return current;
            const { id, completed } = current.assemblyService;
            const next = { id, completed: Math.min(assemblyProcedures[id].steps.length, Math.max(0, completed + direction)) };
            const scene = assemblyScene(next);
            return { ...current, assemblyService: next, selected: null, highlights: scene.focus, openPanels:scene.openPanels };
        });
        setFitAction(action=>({seq:action.seq+1}));
        setDetails(false);
    }
    function inspectServicePart(id: string) {
        pick(id);
        fit(id);
        frame.current?.querySelector('.reference-stage')?.scrollIntoView({block:'nearest'});
    }
    function fitAssemblyService() {
        setDetails(false);
        setView(current => current.selected ? { ...current, selected: null } : current);
        fit();
    }
    function exitAssemblyService() {
        repairViewRef.current=null;onModeChange?.('repair','');setView(explorationRef.current?.view||{...defaultView(),scope:procedure?.scope??view.scope});
        setDetails(false);
        requestAnimationFrame(()=>document.getElementById('guided-repairs')?.scrollIntoView({block:'nearest'}));
        setCameraAction(action => ({ seq: action.seq + 1, preset: 'overview' }));
    }
    function showInspectionMode(internals: boolean) {
        setView(v=>({...setAssemblyExplosion(v,v.scope,0),internals,hidden:[],selected:null}));
        setDetails(false);
        setCameraAction(action=>({seq:action.seq+1,preset:'overview'}));
    }
    function viewpoint(value: Viewpoint) { if (value === 'driver' || value === 'rear-seat') {
        setView(v=>({ ...defaultView(), openPanels:v.openPanels, cabin: value === 'driver' ? 'driver' : 'rear' }));
        setDetails(false);
    }
    else {
        setView(v => ({ ...v, cabin: null, ...(value === 'underbody' ? { shell: 'hidden' as const } : {}) }));
        setCameraAction(a => ({ seq: a.seq + 1, preset: value }));
    } }
    function storeViews(rows: Saved[]) { try {
        const existing=JSON.parse(localStorage.getItem(savedKey)||"[]");
        localStorage.setItem(savedKey, JSON.stringify(mergeReferenceViews(existing,rows,release.revision)));
        setSaved(rows);
    }
    catch {
        toast('This browser could not save the view. You can still share a part link.');
    } }
    function loadSaved(value: Saved) { if (!model)
        return; const s = savedView(value, model); if (!s) {
        toast('This saved view does not match the current model.');
        return;
    } setView(s.view); setDetails(!!s.view.selected); if (s.camera)
        requestAnimationFrame(() => renderer.current?.restoreCamera(s.camera!)); }
    useEffect(()=>{procedureFocus.current=repairXray;renderer.current?.setProcedureFocus(!!repairMode&&repairXray);},[repairXray,repairMode]);
    const locationHint=model?supplementalPartLocation(model,initialPart):null;
    const initialMissing = model && !locationHint && !!(initialPart || initialNode) && !findNode(model, initialPart) && !findNode(model, initialNode) && !findCatalogNode(model,initialPart,initialCatalogPosition);
    const automaticInternals = release.revision >= 14 && hasExplosion(view);
    const gearboxScope = isGearboxInspection(view.scope);
    const engineInspection = isEngineInspection(view.scope);
    const trimInspection = view.scope === bodyTrimScope || isCabinTrimInspection(view.scope);
    const wireView = isWiringScope(view.scope);
    const wireReference = model && wiringFor(model);
    const selectedWire = model && selected && wiringBranch(model, selected.id);
    const isolatedWire = model && scope && wiringBranch(model, scope.id);
    const wireParts = model?.nodes.filter(node=>node.parentId===wiringScope) ?? [];
    const inspectionControls = gearboxScope||engineInspection||trimInspection||wireView;
    const axle = view.scope === frontSuspensionScope ? 'front' : view.scope === rearSuspensionScope ? 'rear' : null;
    const exteriorOnly = model?.exteriorOnly || ('exteriorOnly' in release && release.exteriorOnly);
    const hasBay = model?.nodes.some(node=>node.id===engineBayScope);
    const hoodId = model?.openingPanels?.find(panel=>panel.label==='Hood')?.id || model?.nodes.find(node=>node.assetId&&node.id.endsWith('body:hood'))?.id || '';
    const hoodHidden = view.hidden.includes(hoodId);
    const openingPanels=!embedded&&!repairMode&&canOpenPanels(view)?(model?.openingPanels??[]).filter(panel=>!panel.follows):[];
    const selectedOpening = openingPanels.find(panel => panel.id === selected?.id);
    function revealDetails() {
        featureActivity('part_details');
        if (!selected) return;
        setDetails(true);
        if (window.matchMedia('(max-width:700px)').matches) {
            requestAnimationFrame(()=>frame.current?.querySelector('.reference-stage')?.scrollIntoView({block:'nearest'}));
        }
    }
    function openPanelFromControl(panel: OpeningPanel) {
        if (!model) return;
        const opening = !view.openPanels?.includes(panel.id);
        const showCabin = opening && panel.label === 'Glove box' && !model.exteriorOnly;
        const keepCabin = !!view.cabin && hasCabinOpening(model,panel.id);
        selectOpeningPanel(model, panel.id);
        setView(v => ({
            ...v,
            cabin: showCabin ? 'driver' : opening && !keepCabin ? null : v.cabin,
            hidden: v.hidden.filter(id => id !== panel.id && id !== panel.requires),
        }));
        const camera = panel.camera;
        if (opening && camera && (showCabin || !keepCabin)) requestAnimationFrame(() => renderer.current?.restoreCamera({ ...camera, fov: 48 }));
        else if (view.cabin && opening && !showCabin && !keepCabin) {
            setCameraAction(action => ({ seq: action.seq + 1, preset: 'overview' }));
        }
    }
    function toggleHood() {
        setView(v=>({...v,hidden:hoodHidden?v.hidden.filter(id=>id!==hoodId):[...v.hidden,hoodId]}));
    }
    const axleWheels = axle ? [`wheel:${axle}-left`, `wheel:${axle}-right`] : [];
    const wheelsHidden = axleWheels.every(id => view.hidden.includes(id));
    function toggleAxleWheels() {
        setView(v=>({...v,hidden:wheelsHidden?v.hidden.filter(id=>!axleWheels.includes(id)):
            [...new Set([...v.hidden,...axleWheels])]}));
    }
    const manualGearbox = model?.nodes.some(node => node.id === manualGearboxScope);
    const gearboxSystem = manualGearbox ? manualGearboxScope : automaticGearboxScope;
    const hasGearbox = model?.nodes.some(node => node.id === gearboxSystem);
    const transmission = manualGearbox ? 'manual' : 'automatic';
    const transmissionDiagrams = model?.catalog
        ? '/workshop?' + new URLSearchParams({
            tab:'diagrams', reference:model.id, context:model.catalog.context.id, transmission,
            category:manualGearbox ? 'Manual Transmission' : 'Automatic Transmission',
        })
        : '/workshop?tab=diagrams';
    const transmissionScope = view.scope === 'system:transmission' || selected?.systemIds.includes('system:transmission');
    const primaryServiceChoices = serviceChoices.filter(choice =>
        isGearboxInspection(choice.scope) && (gearboxScope || transmissionScope));
    const systemServiceChoices = serviceChoices.filter(choice => !isGearboxInspection(choice.scope)
        && (choice.scope === view.scope || choice.relatedScopes?.includes(view.scope)
            || selected?.systemIds.includes(choice.scope) && assemblyScene({id:choice.id,completed:0}).parts.has(selected.id)));
    const repairPart = selectionContext.partId ? {...selectionContext,partId:selectionContext.partId} : repairComponent?.partId ? { ...repairComponent, partId: repairComponent.partId } : undefined;
    const repairNavigation = { vehicle: journey.activeId, scan: journey.scanId };
    const savedPartMatches = !!journey.scan && (!repairPart || (
        journey.scan.part_id === repairPart.partId &&
        (!repairPart.positionId || journey.scan.catalog_position_id === repairPart.positionId)
    ));
    const repairLink=(service:string)=>journeyHref('/workshop?'+new URLSearchParams({
        mode:'repair',reference:release.id,model_revision:String(release.revision),service,
    }).toString(),{vehicle:journey.activeId,scan:journey.scanId});
    const detailedEngine=systems.find(n=>isEngineInspection(n.id)&&n.id.endsWith('-engine'));
    const selectableSystems=systems.flatMap(n=>{
        if(isEngineInspection(n.id))return [];
        if(n.id==='system:transmission'&&series==='e30'&&!manualGearbox)return [{...n,name:'Transmission'}];
        if(n.id!=='system:engine'||!detailedEngine)return [n];
        return view.scope===n.id?[n,detailedEngine]:[detailedEngine];
    });
    const trimParts=trimInspection&&model?visibleNodes(model,view).filter(n=>n.trimCover||n.behindTrim||n.cabinVisible):[];
    const gearboxParts = gearboxScope && model ? visibleNodes(model,view).filter(node=>node.gearbox) : [];
    return <div className={'page reference-workshop'+(guidedRepair?' workshop-repair-mode':'')}>
 {!embedded&&<PageIntro eyebrow={"BMW "+series.toUpperCase()+" / WORKSHOP"}
   title={guidedRepair?'Repair your '+series.toUpperCase():'Explore the '+series.toUpperCase()+'.'}
   description={guidedRepair?'Remove and refit parts in the 3D model.':"Select a system or part to explore its catalog records and service information."}
   share={!guidedRepair}>
   {guidedRepair&&<ShareControls title={procedure?.title??'Guided repairs'} href={seriesHref(procedure
     ? guidedRepairHref(procedure,release.revision)
     : '/workshop?'+new URLSearchParams({mode:'repair',reference:release.id,model_revision:String(release.revision)}),series)}/>}
 </PageIntro>}
 <div className="reference-context"><span>{repairMode?'1995 525i Sedan · M50TU':('label' in release?release.label+' · '+release.engine:'1995 525i Sedan · M50TU')}</span><DocumentLink href="#reference-about">About this reference <ArrowUpRight size={13}/></DocumentLink></div>{release.id===currentRelease.id&&release.revision!==currentRelease.revision&&<p className="reference-notice">Viewing an earlier reference for your saved views. <DocumentLink href="/workshop">Open the current workshop <ArrowUpRight size={13}/></DocumentLink></p>}{locationHint&&<p className="reference-notice">{locationHint.note}</p>}{initialMissing && <p className="reference-notice">That catalog part does not have a linked model yet. <DocumentLink href={'/parts/catalog?part=' + encodeURIComponent(initialPart || '')}>Open its catalog record <ArrowUpRight size={13}/></DocumentLink></p>}
 {catalogNotice&&!panelVisible&&<p role="status" className="reference-notice">{catalogNotice}</p>}
 {referenceScene&&<section className="qr-model-parts" aria-label="Highlighted parts">
    {referenceScene.parts.length>0&&<ul>{referenceScene.parts.map(part=><li key={part.id}>
        <button type="button" className="text-link" onClick={()=>openReferencePart(part.id)}>{part.name}</button>
    </li>)}</ul>}
    {referenceScene.note&&<p role="status">{referenceScene.note}</p>}
 </section>}
 {repairMode&&<WorkshopVehicle model={model} onHidden={setConfigurationHidden} showSelector={false}/>}
 <div className={repairMode?"repair-workspace":undefined}>
 {embedded&&selected&&<div className="embedded-location-heading"><strong>Selected location: {selected.name}</strong><div><button className="button outline" onClick={focusSelected}>Inspect part</button><button className="button outline" onClick={wholeCar}>Whole car</button></div></div>}
 <div ref={frame} tabIndex={-1} className={'reference-frame' + (fullscreen.expanded ? ' reference-expanded' : '') + (progress ? ' reference-service-active' : '')}>
 {referenceControls}

 <div className="reference-toolbar"><label className="reference-system"><span className="sr-only">Vehicle system</span><select aria-label="Vehicle system" disabled={!!progress} value={view.scope} onChange={e => openScope(e.target.value)}><option value="vehicle">Complete car</option>{view.scope!=='vehicle'&&!selectableSystems.some(n=>n.id===view.scope)&&<option value={view.scope}>{scope?.name}</option>}{selectableSystems.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}</select></label><div className="reference-search"><Search size={16}/><input type="search" data-guide="model-search" aria-label="Search model parts" placeholder="Find a part or BMW number" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && results[0])
        pick(results[0].id,true); if (e.key === 'Escape')
        setQuery(''); }}/>{query.trim() && <div className="reference-results"><div className="reference-results-heading">{results.length ? 'Matching components' : 'No modeled component found'}<button aria-label="Close part search" onClick={() => setQuery('')}><X size={15}/></button></div>{results.map(n => <button key={n.id} onClick={() => pick(n.id,true)}>{n.thumbnail && <img src={n.thumbnail} alt="" width={44} height={44}/>}<span>{bindingFor(n.id,model?.catalog)?.title||n.name}{n.oem && <small>{n.oem}</small>}</span></button>)}{repairMatches.length>0&&<div className="component-search-repairs"><strong>Guided repairs</strong>{repairMatches.map(service=><button key={service.id} onClick={()=>{setQuery('');startAssemblyService(service);}}>{service.title}</button>)}</div>}{demoAssets ? <DocumentLink href={'/parts/catalog?q='+encodeURIComponent(searchTerm)}>Search the sample catalog <ArrowUpRight size={14}/></DocumentLink> : (series==='e34'||model?.catalog) ? <CatalogSearchMatches query={searchTerm} catalog={model?.catalog} onSelect={chooseCatalogSearch}/> : <DocumentLink href={'/parts/catalog?q='+encodeURIComponent(searchTerm)}>Search all E30 catalogs <ArrowUpRight size={14}/></DocumentLink>}</div>}</div><select data-guide="model-camera" aria-label="Model viewpoint" disabled={!!status} value="" onChange={e => e.target.value && viewpoint(e.target.value as Viewpoint)}><option value="">Viewpoint</option>{[['overview', 'Overview'], ['front', 'Front'], ['rear', 'Rear'], ['left', 'Left side'], ['right', 'Right side'], ['top', 'Above'], ['underbody', 'Underneath'], ['driver', 'Driver’s seat'], ['rear-seat', 'Rear seats']].filter(([value])=>(!exteriorOnly||!['underbody','driver','rear-seat'].includes(value))&&(!(wireView||progress)||!['driver','rear-seat'].includes(value))).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select><button className="icon-button" aria-label={fullscreen.expanded ? 'Exit expanded model' : 'Expand model'} onClick={() => fullscreen.toggle(frame.current)}>{fullscreen.expanded ? <Minimize2 size={18}/> : <Maximize2 size={18}/>}</button></div>
 <CameraControls renderer={renderer} ready={!status} cabin={!!view.cabin}/>
 {!embedded&&!repairMode&&model&&!progress&&<WorkshopHierarchy model={model} scope={view.scope} selected={view.selected} onOpen={openScope} onSelect={id=>pick(id,true)}/>}
 {wireView&&wireReference&&<div className="reference-gearbox-controls" aria-label="Wiring harness controls">
  <div className="reference-gearbox-modes" aria-label="Harness visibility">
    <button type="button" aria-pressed={view.shell==='hidden'} onClick={()=>setView(v=>({...v,shell:'hidden'}))}>Wiring only</button>
    <button type="button" aria-pressed={view.shell==='ghost'} onClick={()=>setView(v=>({...v,shell:'ghost'}))}>Show in car</button>
  </div>
  <select aria-label="Harness branch" value={isolatedWire ? wiringNodeId(isolatedWire.id) : ''}
    onChange={e=>openScope(e.target.value || wiringScope)}>
    <option value="">All harness branches</option>
    {wireParts.map(node=><option key={node.id} value={node.id}>{node.name}</option>)}
  </select>
  <button type="button" aria-pressed={activeExplosion>0} onClick={()=>{
    setView(v=>setAssemblyExplosion(v,v.scope,scopedExplosion(v)>0?0:4));
    fit();
  }}>{activeExplosion>0?'Reassemble harnesses':'Explode harnesses'}</button>
  <DocumentLink href={'/electrical?reference='+encodeURIComponent(release.id)}>Wiring diagrams <ArrowUpRight size={13}/></DocumentLink>
 </div>}
 {wireView&&wireReference&&<p className="reference-comparison-note">{wireReference.coverage}</p>}
 {buildAppearance&&appearanceStatus&&<p className="build-asset-status" role="status">{appearanceStatus}</p>}
 {engineInspection&&!progress&&<div className="reference-gearbox-controls" aria-label="Engine inspection controls">
  <div className="reference-gearbox-modes" aria-label="Engine view">
    <button type="button" aria-pressed={!view.internals&&!activeExplosion} onClick={()=>showInspectionMode(false)}>Assembled</button>
    <button type="button" aria-pressed={view.internals&&!activeExplosion} onClick={()=>showInspectionMode(true)}>Cutaway</button>
  </div>
  <select aria-label="Engine assembly" value={view.scope} onChange={e=>openScope(e.target.value)}>
    {systems.filter(n=>isEngineInspection(n.id)).map(n=><option key={n.id} value={n.id}>{n.name}</option>)}
  </select>
 </div>}
 {trimInspection&&!progress&&<div className="reference-gearbox-controls" aria-label="Trim inspection controls">
  <div className="reference-gearbox-modes" aria-label="Trim view">
    <button type="button" aria-pressed={!view.internals&&!activeExplosion} onClick={()=>showInspectionMode(false)}>Trim fitted</button>
    <button type="button" aria-pressed={view.internals&&!activeExplosion} onClick={()=>showInspectionMode(true)}>Clips exposed</button>
  </div>
  <select aria-label="Trim part" value={trimParts.some(n=>n.id===view.selected)?view.selected||'':''} onChange={e=>e.target.value&&pick(e.target.value)}>
    <option value="">Choose a trim part</option>
    {trimParts.map(n=><option key={n.id} value={n.id}>{n.name}</option>)}
  </select>
 </div>}
 {hasGearbox&&(gearboxScope||transmissionScope)&&!progress&&<div className="reference-gearbox-controls" aria-label={manualGearbox ? "Manual gearbox controls" : "Automatic gearbox controls"}>
  {gearboxScope?<><div className="reference-gearbox-modes" aria-label="Gearbox view">
    <button type="button" aria-pressed={!view.internals&&!activeExplosion} onClick={()=>showInspectionMode(false)}>Assembled</button>
    <button type="button" aria-pressed={view.internals&&!activeExplosion} onClick={()=>showInspectionMode(true)}>Cutaway</button>
  </div><select aria-label="Gearbox component" value={gearboxParts.some(node=>node.id===view.selected)?view.selected||'':''} onChange={event=>{if(event.target.value)pick(event.target.value);}}>
    <option value="">Choose a gearbox part</option>
    {gearboxParts.map(node=><option key={node.id} value={node.id}>{node.name}</option>)}
  </select></>:<button type="button" onClick={()=>openScope(gearboxSystem)}>Inspect gearbox</button>}
  {!guidedRepair&&primaryServiceChoices.map(choice=><DocumentLink key={choice.id} href={repairLink(choice.id)}>
   {choice.title} <ArrowUpRight size={13}/></DocumentLink>)}
  <DocumentLink href={transmissionDiagrams}>Transmission diagrams <ArrowUpRight size={13}/></DocumentLink>
 </div>}
 {!guidedRepair&&!progress&&systemServiceChoices.length>0&&<nav className="reference-gearbox-controls" aria-label="Related guided repairs">
    {systemServiceChoices.map(choice=><DocumentLink key={choice.id} href={repairLink(choice.id)}>
      {choice.title} <ArrowUpRight size={13}/></DocumentLink>)}
 </nav>}
 {!hasGearbox&&!buildAppearance&&model?.id==='e34-525i-sedan-automatic'&&transmissionScope&&<p className="reference-comparison-note" role="status">{model.nodes.some(n=>n.id==='e34auto:case')?'External transmission parts are illustrated; gearbox internals are not modeled.':'Automatic gearbox internals are not modeled.'} Use this reference’s transmission diagrams. <DocumentLink href="/workshop?tab=diagrams&reference=e34-525i-sedan-automatic&context=e34-context-b69b1a9062bd8352b127fef1&transmission=automatic&category=Automatic%20Transmission">Open its automatic-transmission diagrams ↗</DocumentLink></p>}
 {!buildAppearance&&model?.vehicleReference&&vehicle.model&&(!engineMatches(model.vehicleReference.engine,vehicle.engine,model.vehicleReference.model)||model.vehicleReference.model!==vehicle.model||!!vehicle.year&&String(model.vehicleReference.year)!==vehicle.year||!!vehicle.body&&model.vehicleReference.body!==vehicle.body||!!vehicle.transmission&&model.vehicleReference.transmission.toLowerCase()!==vehicle.transmission.toLowerCase()||vehicle.steering==='RHD')&&<p className="reference-comparison-note">This is the {model.vehicleReference.year} {model.vehicleReference.model} {model.vehicleReference.body} · {model.vehicleReference.transmission} reference. Some details differ from your selected vehicle; use its exact catalog conditions before ordering.</p>}
 <div className={'reference-stage' + (panelVisible ? ' has-details' : '')}><div className="reference-viewport"><div ref={host} className="reference-canvas"/>{status && <div className={'reference-loading' + (failed ? ' failed' : '')} role="status"><span>{status}</span>{failed && <button className="button outline" onClick={() => setRetry(n => n + 1)}>Reload model</button>}{failed&&!referenceRelease(initialModelRevision,initialReference)&&<DocumentLink className="button outline" href="/workshop">Open current workshop</DocumentLink>}</div>}<div className="reference-view-caption"><strong>{view.cabin ? view.cabin === 'driver' ? 'Driver’s seat' : 'Rear seats' : scope?.name || 'Complete car'}</strong>{!progress && view.scope !== 'vehicle' && <button onClick={() => openScope('vehicle')}><ChevronLeft size={13}/>Complete car</button>}{view.cabin && <button onClick={() => openScope('vehicle')}><ChevronLeft size={13}/>Outside view</button>}</div>{!progress && !exteriorOnly && !view.cabin && !inspectionControls && view.scope!==engineBayScope && !axle && <div className="reference-body" aria-label="Exterior visibility">{(['solid', 'ghost', 'hidden'] as const).map(mode => <button key={mode} aria-pressed={view.shell === mode} onClick={() => setView(v => ({ ...v, shell: mode }))}>{mode === 'solid' ? 'Body on' : mode === 'ghost' ? 'See through' : 'Body off'}</button>)}</div>}</div>
 {panelVisible&&<aside ref={detailRef} className="reference-part workshop-component-panel" data-expanded={panelExpanded||catalogOpen} aria-label="Selected part details">
  <ComponentPanelResize/>
  <div className="reference-part-heading"><span className="eyebrow">{catalogOpen?'CATALOG DIAGRAM':selectedWire?'HARNESS REFERENCE':'COMPONENT'}</span><button className="icon-button" aria-label="Close part details" onClick={()=>{setDetails(false);setCatalogOpen(false);}}><X size={17}/></button></div>
  {selected&&<div className="workshop-part-actions"><button onClick={focusSelected}><Focus size={14}/>Focus</button><button onClick={isolateSelected}>{view.isolated?'Show in car':'Isolate'}</button><button onClick={()=>setView(value=>({...value,hidden:[...new Set([...value.hidden,selected.id])]}))}>Hide</button>
   {selectedRepairs[0]&&<button onClick={()=>startAssemblyService(selectedRepairs[0])}>View repair</button>}
   {selectedOpening&&<button onClick={()=>openPanelFromControl(selectedOpening)}>{view.openPanels?.includes(selectedOpening.id)?'Close':'Open'} {selectedOpening.label.toLowerCase()}</button>}
  </div>}
  {catalogNotice&&<p className="workshop-geometry-note" role="status">{catalogNotice}</p>}
  {catalogOpen&&model?.catalog&&activeCatalogAssembly?<WorkshopCatalogPage key={activeCatalogAssembly} catalog={model.catalog} assemblyId={activeCatalogAssembly} positionId={catalogChoice?.id||selectionContext.positionId} onSelect={chooseCatalog} onClose={()=>{setCatalogOpen(false);if(catalogMode)onModeChange?.('explore');}}/>:catalogOpen&&model?<WorkshopCatalogBrowser model={model} scope={view.scope} expanded onAssembly={id=>openDiagram(id)}/>:selectedWire?<WiringDetails route={selectedWire} name={selected!.name} node={selected!.id} series={series} referenceId={release.id}/>:selected&&<>
   {panelExpanded&&<button className="workshop-collapse" onClick={()=>setPanelExpanded(false)}>Collapse details</button>}
   <ComponentPartReference key={selected.id} node={selected} initialPosition={catalogChoice?.id||selectionContext.positionId||initialCatalogPosition} referenceRevision={release.revision} catalog={model?.catalog} referenceId={model?.id} services={serviceChoices} onStartRepair={startAssemblyService} navigation={{vehicle:journey.activeId,scan:journey.scanId}} assetSha256={model?.assets.find(asset=>asset.id===selected.assetId)?.sha256} visible={!!model&&visibleNodes(model,view).some(node=>node.id===selected.id)} expanded={panelExpanded} onExpand={expandDetails} onChoose={choice=>chooseCatalog(choice,false)} onDiagram={openDiagram}/>
  </>}
  {!selected&&!catalogOpen&&catalogChoice&&<><h2>{catalogChoice.name}</h2><p className="reference-oem">{catalogChoice.number}</p><button onClick={()=>openDiagram(catalogChoice.assemblyId,catalogChoice.id)}>View catalog diagram</button></>}
 </aside>}

 </div>
 {guidedRepair&&!progress&&<div className="workshop-job-picker"><label>Repair job<select aria-label="Guided repair job" value="" disabled={!!status} onChange={event=>{const job=serviceChoices.find(job=>job.id===event.target.value);if(job)startAssemblyService(job);}}><option value="">Choose a repair</option>{serviceChoices.map(job=><option key={job.id} value={job.id}>{job.title}{job.side?' · '+job.side+' side':''}</option>)}</select></label><DocumentLink href="/repairs">Written guides & manual references ↗</DocumentLink></div>}
 {procedure && progress && model && <div className="repair-service-header" data-guide="repair-preparation">
   <div className="reference-assembly-heading">
     <h2>{procedure.title}{procedure.side && <small> · {procedure.side==='left'?'Left side':'Right side'}</small>}</h2>
     <nav aria-label="3D walkthrough navigation">
       {repairPart && !journey.scanLoading && <DocumentLink className="button outline" href={componentHref(repairPart,repairNavigation)}>Back to part in catalog</DocumentLink>}
       {procedure.topic && !journey.scanLoading && <DocumentLink className="button outline" href={componentRepairHref(procedure.topic,{...repairPart,referenceId:release.id,modelRevision:release.revision},repairNavigation)}>Repair guide & discussion</DocumentLink>}
       {savedPartMatches
         ? <DocumentLink className="button primary" href={garageIdentificationHref(repairNavigation)}>View saved part in My Garage</DocumentLink>
         : repairPart && !journey.scanLoading && <DocumentLink className="button outline" href={componentScannerHref(repairPart,{vehicle:journey.activeId})}>Save this part to My Garage</DocumentLink>}
       {serviceSide && !journey.scanLoading && <DocumentLink className="button outline" href={guidedRepairHref(serviceSide,release.revision,repairNavigation,repairPart)}>Switch to {serviceSide.side} side</DocumentLink>}
       <button type="button" className="button outline" disabled={!!status} onClick={exitAssemblyService}>All guided repairs</button>
     </nav>
   </div>
   <RepairAccess key={procedure.id} model={model} procedure={procedure} completed={progress.completed} onInspect={inspectServicePart}/>
 </div>}
 {procedure && progress && model && <section data-guide="repair-sequence" className="reference-assembly-service" aria-label={procedure.title}>
   <div aria-live="polite">
     <p className="repair-step-status">{serviceStep ? 'Step '+(progress.completed+1)+' of '+procedure.steps.length : 'Reassembled'}</p>
     <p>{serviceStep?.description ?? procedure.completed}</p>
     {serviceStep?.tools && <p><strong>Tools</strong> · {serviceStep.tools}</p>}
   </div>
   <div className="reference-assembly-actions">
     <button type="button" className="button outline" disabled={!!status || progress.completed === 0} onClick={() => advanceAssemblyService(-1)}>Back</button>
     {serviceStep && <button type="button" className="button primary" disabled={!!status} onClick={() => advanceAssemblyService(1)}>{serviceStep.action}</button>}
     {serviceFocus && <button type="button" className="button outline" disabled={!!status} onClick={() => inspectServicePart(serviceFocus)}>Inspect part</button>}
     <button type="button" className="button outline" disabled={!!status} onClick={fitAssemblyService}>Fit service view</button>
   </div>
   <ServiceReferences step={serviceStep?.manual} sources={procedure.manuals}/>
 </section>}
 {!progress && <div className="reference-selection" aria-label="Part controls">{!panelVisible&&<><button disabled={!selected?.assetId} onClick={focusSelected}><Focus size={15}/>Focus</button><button disabled={!selected?.assetId} aria-pressed={!!view.isolated} onClick={isolateSelected}><Layers size={15}/>Isolate</button></>}<button onClick={() => { setView(v => ({ ...v, selected:wireView?null:v.selected, hidden: [], openPanels:[], scope: 'vehicle', cabin: null, shell: 'solid', explosion: 0, highlights:undefined, internals:false,isolated:null,assemblyExplosions:{} })); fit(); }}>Show all</button>{view.hidden.length>0&&<button onClick={()=>setView(value=>({...value,hidden:[]}))}>Restore hidden parts ({view.hidden.length})</button>}{!panelVisible&&<button disabled={!selected?.assetId} onClick={() => selected && setView(v => ({ ...v, hidden: v.hidden.includes(selected.id) ? v.hidden.filter(id => id !== selected.id) : [...v.hidden, selected.id] }))}><EyeOff size={15}/>{selected && view.hidden.includes(selected.id) ? 'Show part' : 'Hide part'}</button>}{(!exteriorOnly&&(hasBay||hoodId==='e30body:hood'))&&view.scope==='vehicle'&&view.shell==='solid'&&!view.cabin&&!model?.openingPanels?.length&&<button aria-pressed={hoodHidden} onClick={toggleHood}>{hoodHidden?'Show hood':'Hide hood'}</button>}{axle&&<button aria-pressed={wheelsHidden} onClick={toggleAxleWheels}>{wheelsHidden?'Show wheels':'Hide wheels'}</button>}<button disabled={!selected} hidden={panelVisible} data-guide="model-details" onClick={revealDetails}>Part details</button>{!inspectionControls&&<button className="reference-options" aria-expanded={options} onClick={() => setOptions(o => !o)}><SlidersHorizontal size={15}/>View options</button>}</div>}
 {openingPanels.length>0&&<details className="reference-opening-controls">
  <summary>Open panels</summary>
  <div>{openingPanels.map(panel=><button key={panel.id} type="button" aria-pressed={!!view.openPanels?.includes(panel.id)}
    onClick={()=>openPanelFromControl(panel)}>{panel.label}</button>)}
    {!!view.openPanels?.length&&<button type="button" onClick={()=>setView(v=>({...v,openPanels:[]}))}>Close all</button>}
  </div>
 </details>}
 {!progress&&<><div className="reference-explosion" data-guide="model-explode"><label htmlFor="e34-explosion">{explosionTarget==='vehicle'?'Complete car':model?.nodes.find(node=>node.id===explosionTarget)?.name||'Assembly'}</label><input id="e34-explosion" aria-label="Exploded view separation" type="range" min={0} max={4} step={.01} value={explosionAmount} onChange={event=>setView(value=>setAssemblyExplosion(value,explosionTarget,Number(event.target.value)))} onPointerUp={()=>{track('explode','/workshop',{value:explosionAmount});fit();}} onKeyUp={event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key))fit();}}/><output>{Math.round(explosionAmount*25)}%</output><button onClick={()=>{setView(value=>setAssemblyExplosion(value,explosionTarget,explosionAmount?0:4));fit();}}>{explosionAmount?'Reassemble assembly':'Explode assembly'}</button><button onClick={()=>{setView(value=>({...value,scope:'vehicle',isolated:null,explosion:0,assemblyExplosions:{},openPanels:[],cabin:null}));setFitAction(action=>({seq:action.seq+1,id:'vehicle'}));}}><RotateCcw size={15}/>Reassemble car</button></div>
 {options && !inspectionControls && <div className="reference-options-panel"><label><input type="checkbox" checked={view.internals || automaticInternals} disabled={automaticInternals} onChange={e => setView(v => ({ ...v, internals: e.target.checked }))}/>Show internal parts</label>{automaticInternals&&<p>Internal parts are shown in the exploded view.</p>}</div>}
 </>}

 </div>
 {previewFeatures.interactiveRepairs&&repairTask==='center-support-bearing'&&<BearingInspection initialScan={initialScan} onLocate={()=>{setView(v=>({...v,scope:'system:driveshaft',selected:null,hidden:[],internals:true,shell:'hidden',explosion:0}));setFitAction(a=>({seq:a.seq+1,id:'system:driveshaft'}));frame.current?.scrollIntoView({behavior:'smooth',block:'start'});}}/>}
 {repairMode&&<RepairPanel key={(user?.id || "reference") + ":" + owned.activeId} selection={repairSelection} xray={repairXray} onXray={setRepairXray} initialVehicle={initialVehicle} initialScan={initialScan} onScene={scene=>{pendingRepairScene.current=scene;setView(v=>({...v,scope:'vehicle',selected:scene.selected,hidden:scene.hidden.filter(id=>id!==scene.selected),shell:'ghost',internals:true,explosion:0,cabin:null}));setFitAction(a=>({seq:a.seq+1,id:scene.selected}));}}/>}
 </div>
 {guidedRepair&&!progress&&<details className="workshop-job-library"><summary>Browse all guided repairs</summary><GuidedRepairs choices={serviceChoices} referenceId={release.id} loading={!!status&&!failed} onStart={startAssemblyService}/></details>}
 {!embedded&&!progress&&!catalogOpen&&model?.catalog&&!wireView&&<WorkshopCatalogBrowser model={model} scope={view.scope} onAssembly={id=>openDiagram(id)}/>}<div className="reference-after">{!embedded&&!guidedRepair&&!progress&&<details className="reference-saved"><summary>Saved views</summary><p>Save a view on this device. Your account’s earlier workshop inspections are kept separately.</p><label>View name<input value={name} maxLength={80} onChange={e => setName(e.target.value)}/></label><button className="button outline" disabled={!model || !name.trim() || saved.length >= 20} onClick={() => { storeViews([...saved, { name: name.trim(), view, camera: renderer.current?.cameraPose() || null, revision: release.revision }]); toast('View saved on this device.'); }}><Save size={14}/>Save this view</button>{saved.map((s, i) => <div className="reference-saved-row" key={i}><button onClick={() => loadSaved(s)}>{s.name}</button><button aria-label={'Delete saved view ' + s.name} onClick={() => storeViews(saved.filter((_, j) => j !== i))}><Trash2 size={14}/></button></div>)}{earlier.map(s=><DocumentLink className="reference-earlier-views" key={s.revision} href={"/workshop?model_revision="+s.revision}>Open {s.count} saved {s.count===1?"view":"views"} from an earlier reference <ArrowUpRight size={14}/></DocumentLink>)}{user && !user.is_anonymous && <DocumentLink href="/workshop/inspections">Open earlier private inspections <ArrowUpRight size={14}/></DocumentLink>}</details>}<details id="reference-about"><summary>About this reference</summary><p>{modelNotice(release.id)?.description || model?.limits || 'Visual vehicle reference. Check the catalog for your configuration.'} {series === 'e34' && 'The seated cabin and mechanical systems use separate representations.'}</p><ModelCredits model={model} referenceId={release.id}/><DocumentLink href="/resources#evidence">Sources and coverage <ArrowUpRight size={13}/></DocumentLink></details></div></div>;
}

function serviceView(choice: AssemblyProcedure): ReaderView {
    const progress = { id: choice.id, completed: 0 };
    return { ...defaultView(), scope: choice.scope, assemblyService: progress,
        highlights: assemblyScene(progress).focus };
}

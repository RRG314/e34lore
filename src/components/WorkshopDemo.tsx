"use client";
import {useSponsorActivity} from "../sponsorship/SponsorRecognition";
import {track} from "../analytics/client";
import { DocumentLink } from "./DocumentLink";
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, RotateCcw, Maximize2, Minimize2 } from 'lucide-react';
import { useApp } from './context';
import { canOpenPanels, defaultView, toggleOpening, type OpeningPanel, type ReferenceModel } from '../digital-twin/public/model';
import { loadReference, loadPinnedReference } from '../digital-twin/public/load-reference';
import { seriesDefinitions, type Series } from '../series/registry';
import type { ReferenceRenderer } from '../digital-twin/public/renderer';
import {CameraControls} from '../digital-twin/public/CameraControls';
import type {HeroShowcase} from '../hero/showcases';
import {ShowcaseControls} from '../hero/ShowcaseControls';
import {useFullscreen} from './useFullscreen';
export function WorkshopDemo({ onInteraction, series: requestedSeries, referenceId: requestedReference,showcase }: {
    onInteraction: () => void;
    series?: Series;
    referenceId?: string;
    showcase?:HeroShowcase;
}) {
    const sponsorActivity=useSponsorActivity(),sponsorActivityRef=useRef(sponsorActivity);
    useEffect(()=>{sponsorActivityRef.current=sponsorActivity;},[sponsorActivity]);
    const host = useRef<HTMLDivElement>(null), renderer = useRef<ReferenceRenderer | null>(null);
    const shell=useRef<HTMLDivElement>(null),fullscreen=useFullscreen();
    const context=useApp();
    const series = requestedSeries || context.series;
    const referenceId = requestedReference || seriesDefinitions[series].reference;
    const seriesCode = series.toUpperCase();
    const [model, setModel] = useState<ReferenceModel | null>(null);
    const lastFraming=useRef('');
    const [resetVersion,setResetVersion]=useState(0);
    const loadingLabel=showcase?'Loading the '+showcase.title+'…':'Loading the 3D '+seriesCode+'…';
    const [view, setView] = useState(defaultView), [status, setStatus] = useState(loadingLabel), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0);
    const currentView=useRef(view);
    useEffect(() => {
        let active = true;
        const abort = new AbortController();
        const deadline = setTimeout(() => abort.abort(), 20000);
        const select = (id: string) => {
            track('component_select', 'node:' + id);
            onInteraction();
        };
        Promise.all([showcase?loadPinnedReference(abort.signal,showcase):loadReference(abort.signal, undefined, referenceId), import('../digital-twin/public/renderer')])
            .then(([loadedModel, module]) => {
                if (!active || !host.current) return;
                setModel(loadedModel);
                renderer.current = new module.ReferenceRenderer(host.current, loadedModel, currentView.current,
                    (id,isolate) => {
                        select(id);
                        setView(view => ({ ...view, selected: id,...(showcase&&isolate?{isolated:id,internals:true}:{}) }));
                    },
                    (text, error = false) => {
                        if (!active) return;
                        setStatus(text);
                        if(!text&&!error)sponsorActivityRef.current('model_open');
                        setFailed(error);
                    },
                    undefined,
                    (id,selectedId=id) => {
                        select(selectedId);
                        setView(view => toggleOpening(loadedModel, { ...view, selected: selectedId }, id));
                    },
                );
            }).catch(() => {
                if (!active) return;
                setStatus('The 3D preview could not load. Try again or open the workshop.');
                setFailed(true);
            }).finally(() => clearTimeout(deadline));
        return () => {
            active = false;
            clearTimeout(deadline);
            abort.abort();
            renderer.current?.dispose();
            renderer.current = null;
        };
    }, [retry, onInteraction, referenceId,showcase]);
    useEffect(() => {
        currentView.current=view;
        renderer.current?.update(view);
        const framing=JSON.stringify([view.scope,view.isolated,view.assemblyExplosions]);
        if(showcase&&framing!==lastFraming.current)renderer.current?.fit();
        lastFraming.current=framing;
    }, [view,showcase]);
    useEffect(() => {
        if (!showcase || view.cabin) return;
        const frame = requestAnimationFrame(() => renderer.current?.fit());
        return () => cancelAnimationFrame(frame);
    }, [fullscreen.expanded, showcase, view.cabin]);
    const selected = model?.nodes.find(n => n.id === view.selected);
    function reassemble() {
        onInteraction();
        setView(defaultView());
        setResetVersion(value=>value+1);
        renderer.current?.setSteering(0);
        requestAnimationFrame(() => renderer.current?.viewpoint('overview'));
    }
    function choosePanel(panel: OpeningPanel) {
        if (!model) return;
        const opening = !view.openPanels?.includes(panel.id);
        onInteraction();
        const cabin = opening && panel.label === 'Glove box';
        setView(view => toggleOpening(model, { ...view, selected: panel.id, cabin: cabin ? 'driver' : null }, panel.id));
        const camera = panel.camera;
        if (opening && camera) requestAnimationFrame(() => renderer.current?.restoreCamera({ ...camera, fov: 48 }));
        else if (view.cabin) requestAnimationFrame(() => renderer.current?.viewpoint('overview'));
    }
    return <div ref={shell} tabIndex={fullscreen.expanded?-1:undefined} className={'hero-workshop-demo'+(showcase?' showcase-demo':'')+(fullscreen.expanded?' showcase-expanded':'')}
      {...(fullscreen.fallback?{role:'dialog','aria-modal':true,'aria-label':showcase?.title??'Interactive vehicle'}:{})} onPointerDown={onInteraction} onWheel={onInteraction} onKeyDown={onInteraction}>
        <div className="hero-demo-stage">
            <div className="hero-demo-canvas" ref={host}/>
            <div className="hero-demo-label">
                {showcase&&<DocumentLink className="hero-featured-label" href={showcase.detailHref}>{showcase.presentationLabel || "Featured car"} <ArrowUpRight size={14} aria-hidden="true"/></DocumentLink>}
                <span className="eyebrow">{showcase?showcase.title.toUpperCase():'EXPLORE THE '+seriesCode}</span>
            </div>
            {showcase&&<button className="showcase-expand" aria-label={fullscreen.expanded?'Close expanded vehicle':'Expand '+showcase.controlLabel+' viewer'} onClick={()=>void fullscreen.toggle(shell.current)}>{fullscreen.expanded?<Minimize2 size={18}/>:<Maximize2 size={18}/>}</button>}
            {status && <div className="hero-demo-loading" role="status"><span>{status}</span>{failed && <button className="button outline" onClick={() => {
                setStatus(loadingLabel);
                setFailed(false);
                setModel(null);
                setView(defaultView());
                setRetry(r => r + 1);
            }}>Retry 3D preview</button>}</div>}
            {selected && !showcase && <DocumentLink series={series} className="hero-demo-part" href={'/workshop?' + new URLSearchParams({ reference: referenceId, node: selected.id })}>
                {selected.name.replace(/ reference$| envelope only$/g, '')} <ArrowUpRight size={13}/>
            </DocumentLink>}
        </div>
        <CameraControls renderer={renderer} ready={!status} cabin={!!view.cabin}/>
        <div className="hero-demo-controls">
            <label htmlFor="hero-separation">Assembled</label>
            <input aria-label="Exploded view separation" id="hero-separation" type="range" min={0} max={4} step={.01} value={view.explosion} disabled={!!status}
                onChange={event => {
                    onInteraction();
                    setView(view => ({ ...view, explosion: Number(event.target.value), openPanels: [], cabin: null }));
                }}
                onPointerUp={() => { track('explode', '/', { value: view.explosion }); renderer.current?.fit(); }}
                onKeyUp={event => {
                    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) {
                        track('explode', '/', { value: view.explosion });
                        renderer.current?.fit();
                    }
                }}/>
            <span>Exploded</span>
            {!status && !!model?.openingPanels?.length && canOpenPanels(view) && <select aria-label="Open or close a body panel" value="" onChange={event => {
                const panel = model.openingPanels?.find(panel => panel.id === event.target.value);
                if (panel) choosePanel(panel);
            }}>
                <option value="">Panels</option>
                {model.openingPanels.map(panel => <option value={panel.id} key={panel.id}>
                    {view.openPanels?.includes(panel.id) ? 'Close ' : 'Open '}{panel.label.toLowerCase()}
                </option>)}
            </select>}
            <button aria-label="Reassemble car" title="Reassemble" onClick={reassemble}><RotateCcw size={16}/></button>
        </div>
        {showcase&&model&&<ShowcaseControls key={resetVersion} showcase={showcase} model={model} view={view} setView={setView} renderer={renderer} ready={!status}/>}
    </div>;
}

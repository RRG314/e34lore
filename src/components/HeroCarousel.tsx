"use client";

import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { DocumentLink } from './DocumentLink';
import { useApp } from './context';
import { seriesDefinitions, seriesIds, type Series } from '../series/registry';
import { seriesAvailable } from '../series/availability';
import { modelChoices, photoReference, vehiclePhotos } from '../series/gallery';
import { referencesForSeries } from '../digital-twin/public/load-reference';
import {rememberReferenceChoice,useReferenceSelection} from '../vehicle/use-reference-selection';
import { useSearchParams } from 'next/navigation';
import { heroShowcases, heroShowcase, heroVehicleOrder, type HeroShowcase, type HeroVehicleIdentity } from '../hero/showcases';

const WorkshopDemo = lazy(() => import('./WorkshopDemo').then(module => ({ default: module.WorkshopDemo })));
const availableSeries = seriesIds.filter(seriesAvailable);
const availableModels = availableSeries.flatMap(series => referencesForSeries(series).map(reference => ({ ...reference, series })));
type GalleryModel = (typeof availableModels[number] & {showcase?:undefined}) | (HeroShowcase & {series:Series;showcase:HeroShowcase});

type HeroLayout = (gallery: ReactNode, heroVehicle: HeroVehicleIdentity | null) => ReactNode;
export function HeroCarousel({ allSeries = false, render }: { allSeries?: boolean; render?: HeroLayout }) {
    const placeholder = <div className="hero-photo"><div className="hero-demo-placeholder" role="status">Loading the interactive cars…</div></div>;
    return <Suspense fallback={render ? render(placeholder, null) : placeholder}><HeroGallery allSeries={allSeries} render={render}/></Suspense>;
}

function HeroGallery({ allSeries, render }: { allSeries: boolean; render?: HeroLayout }) {
    const context = useApp();
    const params=useSearchParams();
    const eligibleShowcases=heroShowcases.filter(vehicle=>vehicle.home||vehicle.landingSeries===context.series);
    const [showcaseChoice,setShowcaseChoice]=useState(()=>heroShowcase(params.get('hero'))?.id??null);
    const featuredModels:GalleryModel[]=eligibleShowcases.map(showcase=>({...showcase,series:showcase.landingSeries??context.series,showcase}));
    const models=heroVehicleOrder<GalleryModel>(allSeries?availableModels:availableModels.filter(model=>model.series===context.series),featuredModels,seriesDefinitions[context.series].reference);
    const firstReference=models.find(model=>!model.showcase);
    const resolution=useReferenceSelection();
    const [choice, setChoice] = useState<{key:string;id:string}|null>(null);
    const [index, setIndex] = useState(0);
    const [paused, setPaused] = useState(false);
    const [hovered, setHovered] = useState(false);
    const [reduced, setReduced] = useState(true);
    const [hidden, setHidden] = useState(false);
    const stop = useCallback(() => setPaused(true), [setPaused]);
    const featuredSelection=showcaseChoice?models.find(model=>model.showcase&&model.id===showcaseChoice):undefined;
    const reference = featuredSelection ?? (context.vehicleReady ? models.find(model=>model.id===(choice?.key===resolution.key?choice.id:resolution.selected?.id)) : undefined);
    const photos = reference?.showcase ? [] : vehiclePhotos[reference?.series||context.series];
    const featuredSlides=reference?.showcase?[]:featuredModels;
    const count = photos.length + featuredSlides.length + 1;
    const slideIndex=index%count;
    const selected = slideIndex>0&&slideIndex<=featuredSlides.length?featuredSlides[slideIndex-1]:reference;
    const series = selected?.series || context.series;
    const photoIndex=slideIndex-featuredSlides.length;
    const photo = photoIndex>0 ? photos[photoIndex-1] : null;
    const matchingReference = photo ? photoReference(photo, referencesForSeries(series)) : undefined;
    const modelIndex = models.findIndex(model => model.id === selected?.id);
    const rotating = !!reference && !paused && !hovered && !reduced && !hidden;

    useEffect(() => {
        const media = matchMedia('(prefers-reduced-motion: reduce)');
        const update = () => setReduced(media.matches);
        const visibility = () => setHidden(document.hidden);
        update();
        visibility();
        media.addEventListener('change', update);
        document.addEventListener('visibilitychange', visibility);
        return () => {
            media.removeEventListener('change', update);
            document.removeEventListener('visibilitychange', visibility);
        };
    }, []);
    useEffect(() => {
        if (!rotating||count<2) return;
        const timer = setTimeout(() => setIndex(value => (value + 1) % count), index === 0 ? 10000 : 7000);
        return () => clearTimeout(timer);
    }, [rotating, index, count]);

    function updateShowcaseUrl(id?:string) {
        const url=new URL(window.location.href);
        if(id)url.searchParams.set('hero',id);else url.searchParams.delete('hero');
        window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
    }
    function chooseSeries(next: Series) {
        updateShowcaseUrl();
        setShowcaseChoice(null);
        stop();
        setIndex(0);
        const reference=models.find(model => model.id === seriesDefinitions[next].reference)||models.find(model => model.series === next);
        if(reference){setChoice({key:resolution.key,id:reference.id});rememberReferenceChoice(next,reference.id,next===context.series?context.vehicle:undefined);context.selectSeries(next);}
    }
    function chooseModel(id: string) {
        if (!models.some(model => model.id === id)) return;
        stop();
        const next=models.find(model=>model.id===id)!;
        if(next.showcase){updateShowcaseUrl(next.showcase.id);setShowcaseChoice(next.showcase.id);setIndex(0);return;}
        updateShowcaseUrl();
        setShowcaseChoice(null);
        setChoice({key:resolution.key,id});
        rememberReferenceChoice(next.series,id,next.series===context.series?context.vehicle:undefined);
        context.selectSeries(next.series);
        setIndex(0);
    }
    function advance(direction: number) {
        stop();
        setIndex(value => (value + direction + count) % count);
    }
    function workshopHref(id: string, revision: number) {
        return '/workshop?' + new URLSearchParams({ mode: 'explore', reference: id, revision: String(revision) });
    }

    const gallery = <section id={allSeries||eligibleShowcases.length?'hero-vehicles':undefined} className={'hero-photo'+(selected?.showcase?' hero-showcase':'')} aria-roledescription="carousel" aria-label={allSeries ? 'Explore BMW vehicles' : 'Explore the BMW ' + series.toUpperCase()}
        onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(true); }}
        onPointerLeave={event => { if (event.pointerType === 'mouse') setHovered(false); }}
        onFocusCapture={event => { if (!(event.target as HTMLElement).closest('[data-rotation-toggle]')) stop(); }}>
        <div className="hero-gallery-toolbar">
            {allSeries && <div className="hero-chassis-tabs" role="group" aria-label="Gallery chassis">{availableSeries.map(id =>
                <button key={id} aria-pressed={!selected?.showcase&&series === id} onClick={() => chooseSeries(id)}>{id.toUpperCase()}</button>)}</div>}
            <div className="hero-gallery-choice">
                <button aria-label="Previous interactive car" onClick={() => chooseModel(models[(modelIndex - 1 + models.length) % models.length].id)} disabled={models.length < 2}><ChevronLeft size={17}/></button>
                <label><span>3D reference</span><select aria-label="Interactive car" value={selected?.id || ''} onChange={event => chooseModel(event.target.value)}>
                    {!selected&&<option value="" disabled>{context.vehicleReady?'Choose a 3D reference':'Loading your vehicle…'}</option>}
                    {firstReference&&<option value={firstReference.id}>{firstReference.series.toUpperCase()} · {firstReference.label}</option>}
                    {!!eligibleShowcases.length&&<optgroup label="Featured builds">{eligibleShowcases.map(vehicle=><option key={vehicle.id} value={vehicle.id}>{vehicle.label}</option>)}</optgroup>}
                    {(allSeries ? availableSeries : [context.series]).map(id => <optgroup label={id.toUpperCase()} key={id}>
                        {modelChoices(id, referencesForSeries(id)).filter(model=>model.id!==firstReference?.id).map(model => <option value={model.id} key={model.id} disabled={!model.available}>
                            {model.label}{!model.available ? ' · Coming soon' : ''}
                        </option>)}
                    </optgroup>)}
                </select></label>
                <button aria-label="Next interactive car" onClick={() => chooseModel(models[(modelIndex + 1) % models.length].id)} disabled={models.length < 2}><ChevronRight size={17}/></button>
            </div>
        </div>
        <div className="hero-slide-media">
            {photo ? <div className="hero-image-frame">
                <img key={photo.id} src={photo.localPath} alt={photo.alt} width={photo.width} height={photo.height}/>
                <div className="photo-top"><span>BMW {series.toUpperCase()}</span><span>{photo.bodyStyle.toUpperCase()}</span></div>
            </div> : selected ? <Suspense fallback={<div className="hero-demo-placeholder" role="status">Loading {selected.showcase?.title||'the interactive '+series.toUpperCase()}…</div>}>
                <WorkshopDemo key={selected.id} series={selected.series} referenceId={selected.id} showcase={selected.showcase} onInteraction={stop}/>
            </Suspense> : <div className="hero-demo-placeholder">{context.vehicleReady?'3D model coming soon for this configuration. Catalogs and manuals are available in the technical library.':'Loading your vehicle…'}</div>}
        </div>
        <div className="photo-bottom" aria-live={rotating ? 'off' : 'polite'}>
            {photo ? <>
                <p><strong>{photo.title}</strong><br/>{series.toUpperCase()} · Photo {photoIndex} of {photos.length}</p>
                <div className="hero-photo-credit">
                    {matchingReference ? <DocumentLink series={series} className="hero-workshop-link" href={workshopHref(matchingReference.id, matchingReference.revision)}>Explore {matchingReference.model} {matchingReference.body} in 3D</DocumentLink>
                        : <><span className="hero-coming-soon">3D model coming soon</span><br/><DocumentLink series="e34" className="hero-workshop-link" href={'/library?series=' + series}>Catalogs &amp; manuals</DocumentLink></>}<br/>
                    <a href={photo.filePageUrl} target="_blank" rel="noreferrer">Photo: {photo.creator}</a><br/>
                    <a href={photo.licenseUrl} target="_blank" rel="noreferrer" title={photo.changes}>{photo.license}</a> · <span title={photo.changes}>Resized</span>
                </div>
            </> : selected && <>
                <p><strong>{selected.showcase?`${selected.showcase.years} · ${selected.label}`:`${series.toUpperCase()} · ${selected.year} ${selected.label}`}</strong><br/>Interactive car {modelIndex + 1} of {models.length}</p>
                {selected.showcase?<DocumentLink className="hero-workshop-link" href={selected.showcase.detailHref}>Explore featured car ↗</DocumentLink>:<DocumentLink series={selected.series} className="hero-workshop-link" href={workshopHref(selected.id, selected.revision)}>Explore the full car</DocumentLink>}
            </>}
        </div>
        <div className="hero-carousel-controls">
            <button aria-label="Previous hero slide" disabled={count<2} onClick={() => advance(-1)}><ChevronLeft size={18}/></button>
            <button className="hero-show-model" aria-current={index === 0 ? 'true' : undefined} onClick={() => { stop(); setIndex(0); }}>3D car</button>
            <span>{selected?.showcase?selected.showcase.controlLabel:`${series.toUpperCase()} · ${photos.length} photos`}</span>
            <button aria-label="Next hero slide" disabled={count<2} onClick={() => advance(1)}><ChevronRight size={18}/></button>
            <button data-rotation-toggle disabled={count<2} aria-label={paused || reduced ? 'Play slideshow' : 'Pause slideshow'} onClick={() => {
                if (reduced) { setReduced(false); setPaused(false); }
                else setPaused(value => !value);
            }}>{paused || reduced ? <Play size={15}/> : <Pause size={15}/>}</button>
        </div>
    </section>;
    const heroVehicle: HeroVehicleIdentity | null = photo || !selected ? null : selected.showcase
        ? {kind:'featured',id:selected.showcase.detailHref.split('/').at(-1)!}
        : {kind:'reference',id:selected.id};
    return render ? render(gallery, heroVehicle) : gallery;
}

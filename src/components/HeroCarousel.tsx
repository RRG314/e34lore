"use client";

import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { DocumentLink } from './DocumentLink';
import { useApp } from './context';
import { seriesDefinitions, seriesIds, type Series } from '../series/registry';
import { seriesAvailable } from '../series/availability';
import { modelChoices, photoReference, vehiclePhotos } from '../series/gallery';
import { referencesForSeries } from '../digital-twin/public/load-reference';

const WorkshopDemo = lazy(() => import('./WorkshopDemo').then(module => ({ default: module.WorkshopDemo })));
const availableSeries = seriesIds.filter(seriesAvailable);
const availableModels = availableSeries.flatMap(series => referencesForSeries(series).map(reference => ({ ...reference, series })));

export function HeroCarousel({ allSeries = false }: { allSeries?: boolean }) {
    const context = useApp();
    const models = allSeries ? availableModels : availableModels.filter(model => model.series === context.series);
    const initial = models.find(model => model.id === seriesDefinitions[context.series].reference) || models[0];
    const [referenceId, setReferenceId] = useState<string | undefined>(initial?.id);
    const [mode, setMode] = useState<'models' | 'photos'>('models');
    const [photoSeries, setPhotoSeries] = useState<Series>(context.series);
    const [photoIndex, setPhotoIndex] = useState(0);
    const [paused, setPaused] = useState(false);
    const [hovered, setHovered] = useState(false);
    const [reduced, setReduced] = useState(true);
    const [hidden, setHidden] = useState(false);
    const stop = useCallback(() => setPaused(true), [setPaused]);
    const selected = models.find(model => model.id === referenceId) || initial;
    const series = mode === 'photos' ? photoSeries : selected?.series || context.series;
    const photos = vehiclePhotos[series];
    const photo = photos[photoIndex % photos.length];
    const matchingReference = photoReference(photo, referencesForSeries(series));
    const modelIndex = models.findIndex(model => model.id === selected?.id);
    const rotating = mode === 'photos' && !paused && !hovered && !reduced && !hidden;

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
        if (!rotating) return;
        const timer = setTimeout(() => setPhotoIndex(index => (index + 1) % photos.length), 8000);
        return () => clearTimeout(timer);
    }, [rotating, photoIndex, photos.length]);

    function chooseSeries(next: Series) {
        stop();
        setPhotoSeries(next);
        setPhotoIndex(0);
        setReferenceId(models.find(model => model.id === seriesDefinitions[next].reference)?.id || models.find(model => model.series === next)?.id);
    }
    function chooseMode(next: typeof mode) {
        stop();
        if (next === 'photos') { setPhotoSeries(series); setPaused(false); }
        else if (selected?.series !== photoSeries) chooseSeries(photoSeries);
        setMode(next);
    }
    function advance(direction: number) {
        stop();
        if (mode === 'photos') setPhotoIndex(index => (index + direction + photos.length) % photos.length);
        else if (models.length) setReferenceId(models[(modelIndex + direction + models.length) % models.length].id);
    }
    function workshopHref(id: string, revision: number) {
        return '/workshop?' + new URLSearchParams({ mode: 'explore', reference: id, revision: String(revision) });
    }

    return <section className="hero-photo" aria-roledescription="carousel" aria-label={allSeries ? 'Explore BMW vehicles' : 'Explore the BMW ' + series.toUpperCase()}
        onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
        onFocusCapture={event => { if (!(event.target as HTMLElement).closest('[data-rotation-toggle]')) stop(); }}>
        <div className="hero-gallery-toolbar">
            <div className="hero-gallery-modes" role="group" aria-label="Gallery view">
                <button aria-pressed={mode === 'models'} onClick={() => chooseMode('models')}>Interactive cars</button>
                <button aria-pressed={mode === 'photos'} onClick={() => chooseMode('photos')}>Photos</button>
            </div>
            {allSeries && <div className="hero-chassis-tabs" role="group" aria-label="Gallery chassis">{availableSeries.map(id =>
                <button key={id} aria-pressed={series === id} onClick={() => chooseSeries(id)}>{id.toUpperCase()}</button>)}</div>}
            {mode === 'models' ? <label className="hero-gallery-choice"><span>3D model</span><select aria-label="Interactive car" value={selected?.id || ''} onChange={event => {
                if (models.some(model => model.id === event.target.value)) setReferenceId(event.target.value);
            }}>{(allSeries ? availableSeries : [context.series]).map(id => <optgroup label={id.toUpperCase()} key={id}>
                {modelChoices(id, referencesForSeries(id)).map(model => <option value={model.id} key={model.id} disabled={!model.available}>
                    {model.label}{!model.available ? ' · Coming soon' : ''}
                </option>)}
            </optgroup>)}</select></label> : <label className="hero-gallery-choice"><span>Photo</span><select aria-label="Vehicle photo" value={photo.id} onChange={event => setPhotoIndex(photos.findIndex(item => item.id === event.target.value))}>
                {photos.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {item.title}</option>)}
            </select></label>}
        </div>
        <div className="hero-slide-media">
            {mode === 'photos' ? <div className="hero-image-frame">
                <img key={photo.id} src={photo.localPath} alt={photo.alt} width={photo.width} height={photo.height}/>
                <div className="photo-top"><span>BMW {series.toUpperCase()}</span><span>{photo.bodyStyle.toUpperCase()}</span></div>
            </div> : selected ? <Suspense fallback={<div className="hero-demo-placeholder" role="status">Loading the interactive {series.toUpperCase()}…</div>}>
                <WorkshopDemo key={selected.id} series={selected.series} referenceId={selected.id} onInteraction={stop}/>
            </Suspense> : <div className="hero-demo-placeholder">3D model coming soon. Catalogs and manuals are available in the technical library.</div>}
        </div>
        <div className="photo-bottom" aria-live={rotating ? 'off' : 'polite'}>
            {mode === 'photos' ? <>
                <p><strong>{photo.title}</strong><br/>{series.toUpperCase()} · Photo {photoIndex + 1} of {photos.length}</p>
                <div className="hero-photo-credit">
                    {matchingReference ? <DocumentLink series={series} className="hero-workshop-link" href={workshopHref(matchingReference.id, matchingReference.revision)}>Explore {matchingReference.model} {matchingReference.body} in 3D</DocumentLink>
                        : <><span className="hero-coming-soon">3D model coming soon</span><br/><DocumentLink series="e34" className="hero-workshop-link" href={'/library?series=' + series}>Catalogs &amp; manuals</DocumentLink></>}<br/>
                    <a href={photo.filePageUrl} target="_blank" rel="noreferrer">Photo: {photo.creator}</a><br/>
                    <a href={photo.licenseUrl} target="_blank" rel="noreferrer" title={photo.changes}>{photo.license}</a> · <span title={photo.changes}>{/^Original/i.test(photo.changes) ? 'Unaltered' : 'Resized'}</span>
                </div>
            </> : selected && <>
                <p><strong>{series.toUpperCase()} · {selected.year} {selected.label}</strong><br/>Interactive car {modelIndex + 1} of {models.length}</p>
                <DocumentLink series={selected.series} className="hero-workshop-link" href={workshopHref(selected.id, selected.revision)}>Explore the full car</DocumentLink>
            </>}
        </div>
        <div className="hero-carousel-controls">
            <button aria-label={mode === 'models' ? 'Previous interactive car' : 'Previous vehicle photo'} onClick={() => advance(-1)}><ChevronLeft size={18}/></button>
            <span>{mode === 'models' ? 'Rotate the car or choose another model.' : series.toUpperCase() + ' · ' + photos.length + ' photos'}</span>
            <button aria-label={mode === 'models' ? 'Next interactive car' : 'Next vehicle photo'} onClick={() => advance(1)}><ChevronRight size={18}/></button>
            {mode === 'photos' && <button data-rotation-toggle aria-label={paused || reduced ? 'Play slideshow' : 'Pause slideshow'} onClick={() => {
                if (reduced) { setReduced(false); setPaused(false); }
                else setPaused(value => !value);
            }}>{paused || reduced ? <Play size={15}/> : <Pause size={15}/>}</button>}
        </div>
    </section>;
}

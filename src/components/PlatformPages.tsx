"use client";
import {RecognitionSlot} from "../sponsorship/SponsorRecognition";
import { useState } from 'react';
import { Search, ScanLine, Wrench, BookOpen, Car, Users } from 'lucide-react';
import { manufacturers, seriesDefinitions, seriesHomeHref, seriesHref, seriesIds, type Series } from '../series/registry';
import { seriesAvailable } from '../series/availability';
import { libraryNavigation } from '../domain/navigation';
import { roadmap } from '../data/roadmap';
import { useApp } from './context';
import { DocumentLink } from './DocumentLink';
import { HeroCarousel } from './HeroCarousel';
import { HomeInstallSection } from './HomeInstallSection';
import { MemberCount } from './MemberCount';
import {SpecialistQuickSearch} from './SpecialistQuickSearch';
import {FeaturedDemoCards} from './FeaturedDemoCars';
import { PageIntro } from './common';

function VehicleEntries({ids, detailed=false}:{ids:Series[];detailed?:boolean}) {
  return <div className="platform-vehicles">{ids.map(id=>{
    const car=seriesDefinitions[id];
    return <article className="platform-vehicle" key={id}>
      <DocumentLink series="e34" href={seriesHomeHref(id)} className="platform-vehicle-image"><img src={car.image.src} alt={car.image.alt} width={640} height={420} loading="lazy"/></DocumentLink>
      <div className="platform-vehicle-copy"><span className="eyebrow">{manufacturers[car.manufacturer].ranges[car.range]} · {car.years.join('–')}</span><h3><DocumentLink series="e34" href={seriesHomeHref(id)}>{car.chassis} <span>{car.designation}</span></DocumentLink></h3><p>{car.summary}</p>
        <p className="vehicle-scope">{detailed?car.referenceScope:car.coverage==='focused'?'Current reference: 1995 325i Coupe / US 325is.':'Multiple catalog selections and service references.'}</p>
        {detailed&&<dl className="vehicle-resource-list">{Object.entries(car.resources).map(([key,text])=><div key={key}><dt>{{models:'3D models',repairs:'Repairs',catalog:'Catalog',electrical:'Electrical',diagnostics:'Diagnosis'}[key]}</dt><dd>{text}</dd></div>)}</dl>}
        <div className="platform-vehicle-actions"><DocumentLink series="e34" className="text-link" href={seriesHomeHref(id)}>Open {car.chassis} reference</DocumentLink><DocumentLink series="e34" href={seriesHref('/workshop?mode=explore&reference='+encodeURIComponent(car.reference),id)}>Explore 3D</DocumentLink></div>
        <small className="platform-image-credit">{car.image.caption} · <DocumentLink series="e34" href={car.image.creditUrl} target="_blank" rel="noreferrer">{car.image.credit}</DocumentLink> · <DocumentLink series="e34" href={car.image.licenseUrl} target="_blank" rel="noreferrer">{car.image.license}</DocumentLink></small>
      </div>
    </article>;
  })}</div>;
}

export function PlatformHome() {
  const {user,authRevision,series}=useApp();
  const available=seriesIds.filter(seriesAvailable);
  const chassis=new Intl.ListFormat('en',{style:'long',type:'conjunction'}).format(available.map(id=>seriesDefinitions[id].chassis));
  return <div className="platform-home">
    <HeroCarousel allSeries render={(gallery, featuredBuild) => <><section className="platform-hero">
      <div className="platform-hero-copy"><span className="eyebrow">{seriesDefinitions[series].name.toUpperCase()} / BMW TECHNICAL REFERENCE</span><h1>Workshop, parts<br/>&amp; repair reference.</h1><p>Explore the car in 3D, find an OEM part and follow the service information. {chassis} references share one account and one Garage.</p>
        <form className="platform-search" action="/search"><input type="hidden" name="scope" value="all"/><Search size={21} aria-hidden="true"/><input type="search" name="q" aria-label="Search all vehicles and references" placeholder="Part number, repair, symptom or model" required/><button type="submit">Search</button></form>
        <div className="platform-hero-actions"><DocumentLink className="button primary" href="/workshop"><Wrench size={18} aria-hidden="true"/>Open Workshop</DocumentLink><DocumentLink series="e34" href="/vehicles" className="button outline">Choose a vehicle</DocumentLink></div><DocumentLink className="home-get-started text-link" series="e34" href="/help">New here? Find your way around.</DocumentLink>
        <MemberCount refreshKey={(user?.id||'')+':'+authRevision}/>
      </div>
      <div className="platform-hero-model">{gallery}</div>
    </section>
    <RecognitionSlot slot="home" featuredBuild={featuredBuild}/></>}/>
    <section className="platform-vehicle-section" aria-labelledby="home-vehicles"><div className="section-heading"><div><span className="eyebrow">THE VEHICLES</span><h2 id="home-vehicles">Choose your BMW.</h2></div><DocumentLink series="e34" className="text-link" href="/vehicles">Browse vehicles &amp; coverage</DocumentLink></div><VehicleEntries ids={available.slice(0,3)}/></section>
    <section className="platform-workbench" aria-labelledby="home-workbench">
      <div><span className="eyebrow">AT THE CAR</span><h2 id="home-workbench">Find the part.<br/>Plan the repair.</h2><p>Start with a photo, a known number or the assembled car. Keep the catalog conditions and manual references with the job.</p>
        <ol className="platform-journey"><li><DocumentLink href="/scanner"><ScanLine size={21}/><strong>Identify a part</strong><span>Photograph one part and compare candidates.</span></DocumentLink></li><li><DocumentLink href="/parts/catalog"><BookOpen size={21}/><strong>Check the catalog</strong><span>Compare diagrams, numbers and source conditions.</span></DocumentLink></li><li><DocumentLink href="/workshop?mode=repair"><Wrench size={21}/><strong>Open the repair</strong><span>Use a supported 3D job or its manual procedure.</span></DocumentLink></li><li><DocumentLink href="/garage"><Car size={21}/><strong>Save the work</strong><span>Keep notes, parts and photos with your car.</span></DocumentLink></li></ol>
      </div>
      <aside className="platform-bench-tools"><h3>Keep the reference close.</h3>{libraryNavigation.filter(item=>['/quick-reference','/electrical','/manual'].includes(item.href)).map(item=><DocumentLink href={item.href} key={item.href}><strong>{item.title}</strong><span>{item.description}</span></DocumentLink>)}<DocumentLink href="/diagnostics"><strong>Diagnose a symptom</strong><span>Record observations and find the next inspection.</span></DocumentLink><DocumentLink series="e34" className="text-link" href="/library">Open the technical library</DocumentLink></aside>
    </section>
    <SpecialistQuickSearch/>
    <FeaturedDemoCards/>
    <section className="platform-owners"><div><span className="eyebrow">MY GARAGE</span><h2>Keep a record of the work.</h2><p>Save cars from any supported chassis, add photos and maintenance, and plan a build. Publish only the stories or projects you choose to share.</p><div className="platform-hero-actions"><DocumentLink series="e34" className="button primary" href="/garage">Open My Garage</DocumentLink><DocumentLink className="text-link" href="/workshop?mode=build">Plan a build</DocumentLink></div></div><div><span className="eyebrow">OWNERS &amp; WORKSHOPS</span><h2>Ask owners.<br/>Find a specialist.</h2><p>Discuss a repair, show a finished project or recommend a workshop.</p><nav aria-label="Owner resources"><DocumentLink series="e34" href="/community">Community discussions</DocumentLink><DocumentLink series="e34" href="/community/garages">Member garages &amp; journals</DocumentLink><DocumentLink series="e34" href="/builds">Published builds</DocumentLink><DocumentLink series="e34" href="/community/specialists">BMW specialists</DocumentLink></nav></div></section>
    <section className="platform-development" aria-labelledby="home-development"><div><span className="eyebrow">THE ROAD AHEAD</span><h2 id="home-development">A reference for<br/>every BMW.</h2><p>Starting with E34, the goal is to explore the whole car: its parts, repairs, wiring and equipment. Then bring the same detail to more of the BMW family.</p><DocumentLink series="e34" className="button outline" href="/roadmap">Explore the roadmap</DocumentLink></div><div>{['repair-workshop','installed-configuration','e-generations'].map(id=>{const item=roadmap.find(row=>row.id===id)!;return <DocumentLink series="e34" href={'/roadmap#'+id} key={id}><span>{item.phase}</span><h3>{item.title}</h3><p>{item.intro}</p></DocumentLink>;})}</div></section>
    <section className="platform-contribute"><Users size={28} aria-hidden="true"/><div><h2>Help improve the reference.</h2><p>Share a repair, report a correction or contribute a source. Part photos can be submitted through the Scanner for review.</p></div><DocumentLink className="button outline" href="/community/new">Share your experience</DocumentLink></section>
    <HomeInstallSection/>
  </div>;
}

export function VehicleDirectory() {
  const [query,setQuery]=useState(''),[manufacturer,setManufacturer]=useState(''),[range,setRange]=useState(''),[coverage,setCoverage]=useState('');
  const available=seriesIds.filter(seriesAvailable),term=query.trim().toLowerCase();
  const matches=available.filter(id=>{const car=seriesDefinitions[id];return (!manufacturer||car.manufacturer===manufacturer)&&(!range||car.range===range)&&(!coverage||car.coverage===coverage)&&(!term||[car.chassis,car.designation,car.summary,...car.models.map(model=>model.id+' '+model.engines.join(' '))].join(' ').toLowerCase().includes(term));});
  const ranges=[...new Set(available.filter(id=>!manufacturer||seriesDefinitions[id].manufacturer===manufacturer).map(id=>seriesDefinitions[id].range))];
  return <div className="page platform-directory"><PageIntro eyebrow="E34 LORE / VEHICLES" title="Find your vehicle reference." description="Browse by chassis, model or engine. Each entry describes its actual catalog, model and service coverage."/>
    <div className="vehicle-directory-filters"><label>Find a vehicle<div className="input-icon"><Search size={18}/><input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="E30, 525i, M50…"/></div></label><label>Manufacturer<select value={manufacturer} onChange={event=>{setManufacturer(event.target.value);setRange('');}}><option value="">All manufacturers</option>{Object.entries(manufacturers).map(([id,maker])=><option value={id} key={id}>{maker.name}</option>)}</select></label><label>Series<select value={range} onChange={event=>setRange(event.target.value)}><option value="">All series</option>{ranges.map(id=><option value={id} key={id}>{Object.values(manufacturers).flatMap(maker=>Object.entries(maker.ranges)).find(([key])=>key===id)?.[1]||id}</option>)}</select></label><label>Coverage<select value={coverage} onChange={event=>setCoverage(event.target.value)}><option value="">All references</option><option value="established">Multiple reference selections</option><option value="focused">Focused configuration</option></select></label></div>
    <p className="directory-result-count" role="status">{matches.length} {matches.length===1?'vehicle reference':'vehicle references'}</p>
    {matches.length?<VehicleEntries ids={matches} detailed/>:<div className="empty-state"><h2>No matching vehicle reference.</h2><p>Try another chassis, model or engine.</p><button className="button outline" onClick={()=>{setQuery('');setManufacturer('');setRange('');setCoverage('');}}>Clear filters</button></div>}
    <section className="directory-future"><h2>Looking for another chassis?</h2><p>Additional vehicles need their own sources, model assets and checked configurations. Unreleased coverage is listed on the roadmap.</p><DocumentLink series="e34" className="text-link" href="/roadmap#e-generations">Future vehicle platforms</DocumentLink></section>
  </div>;
}

export function TechnicalLibrary() {
  const {series}=useApp(),car=seriesDefinitions[series];
  return <div className="page platform-library"><PageIntro eyebrow={'TECHNICAL LIBRARY / '+car.chassis} title="The reference for the job." description={'Quick information, repair procedures and original sources for the BMW '+car.chassis+'.'}/>
    <div className="library-contents">{libraryNavigation.map(item=><DocumentLink key={item.href} href={item.href}><BookOpen size={24} aria-hidden="true"/><div><h2>{item.title}</h2><p>{item.description}</p></div></DocumentLink>)}</div>
    <section className="library-coverage"><h2>{car.chassis} coverage</h2><p>{car.referenceScope}</p><dl className="vehicle-resource-list">{Object.entries(car.resources).map(([key,text])=><div key={key}><dt>{{models:'3D models',repairs:'Repairs',catalog:'Catalog',electrical:'Electrical',diagnostics:'Diagnosis'}[key]}</dt><dd>{text}</dd></div>)}</dl><div className="platform-hero-actions"><DocumentLink className="button primary" href="/workshop?mode=repair">Open a repair</DocumentLink><DocumentLink series="e34" className="text-link" href="/vehicles">Compare vehicle references</DocumentLink><DocumentLink series="e34" className="text-link" href="/roadmap#repair-workshop">See the next improvements</DocumentLink></div></section>
  </div>;
}

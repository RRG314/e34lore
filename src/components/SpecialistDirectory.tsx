"use client";
import {lazy,Suspense,useState,useEffect,useEffectEvent,useRef} from 'react';
import {MapPin,LocateFixed,Search,SlidersHorizontal,ArrowUpRight,Plus} from 'lucide-react';
import {PageIntro,Modal} from './common';
import {DocumentLink} from './DocumentLink';
import {db,useApp} from './context';
import {useKeyedResource} from '../hooks/use-keyed-resource';
import {seriesDefinitions,seriesIds} from '../series/registry';
import {geocodeDirectory,searchDirectory} from '../lib/specialist-api';
import {businessSummary,shopMapLinks,evidenceReasons,specialistCategories,specialistServices,safeBusinessUrl,type DirectoryFilters,type SearchPoint} from '../domain/specialist-directory';
import {BusinessProfilePage,DirectoryContribution} from './SpecialistProfile';
import '../../app/directory.css';
const MapView=lazy(()=>import('./SpecialistMap').then(module=>({default:module.SpecialistMap})));
type Props={slug?:string;requestedSeries?:string;service?:string;engine?:string;initialPlace?:string};
export function SpecialistDirectory(props:Props){return props.slug?<BusinessProfilePage slug={props.slug}/>:<SpecialistSearch {...props}/>;}
function SpecialistSearch({requestedSeries,service='',engine='',initialPlace=''}:Props){
 const {series,user}=useApp();
 const [location,setLocation]=useState(initialPlace),[country,setCountry]=useState(''),[point,setPoint]=useState<SearchPoint|null>(null),[locations,setLocations]=useState<SearchPoint[]>([]);
 const [radius,setRadius]=useState(25),[unit,setUnit]=useState<'mi'|'km'>('mi'),[advanced,setAdvanced]=useState(false),[mobileMap,setMobileMap]=useState(false);
 const [filters,setFilters]=useState<DirectoryFilters>({query:'',category:service?'':'repair',service,chassis:requestedSeries||series,engine,manufacturer:'bmw',scope:'nearby',sort:'relevance',business_type:'',classic:false,recommended:false,owner_verified:false});
 const [request,setRequest]=useState(()=>({filters,point:null as SearchPoint|null,radiusKm:25*1.609344,serial:0,offset:0,started:false}));
 const [locating,setLocating]=useState(false),[error,setError]=useState(''),[selected,setSelected]=useState<string|null>(null),[contribute,setContribute]=useState(false),[exportBusy,setExportBusy]=useState(false),[exportMessage,setExportMessage]=useState('');
 const locator=useRef<AbortController|null>(null),locationRevision=useRef(0);
 useEffect(()=>()=>{locator.current?.abort();locationRevision.current++;},[]);
 const result=useKeyedResource(JSON.stringify(request),signal=>searchDirectory({...request.filters,...(request.point?{latitude:request.point.latitude,longitude:request.point.longitude,...(request.point.bounds?{bounds:request.point.bounds}:{})}:{}),radius_km:request.radiusKm,offset:request.offset,limit:40},signal),{enabled:request.started,timeoutMs:30000,failureMessage:'The directory could not load. Please try the search again.'});
 const autoLocate=useEffectEvent(()=>currentLocation());
 const initialSearch=useEffectEvent(()=>locate());
 useEffect(()=>{if(!initialPlace)return;const timer=setTimeout(()=>void initialSearch(),80);return()=>clearTimeout(timer);},[initialPlace]);
 useEffect(()=>{let active=true;if(!initialPlace&&navigator.permissions)navigator.permissions.query({name:'geolocation'}).then(permission=>{if(active&&permission.state==='granted')autoLocate();}).catch(()=>{});return()=>{active=false;};},[initialPlace]);
 const response=result.data,matches=response?.businesses||[],busy=result.loading||locating,radiusKm=radius*(unit==='mi'?1.609344:1);
 function search(nextPoint=point,nextRadius=radiusKm,nextFilters=filters){setPoint(nextPoint);setLocations([]);setError('');setRequest(current=>({filters:nextFilters,point:nextPoint,radiusKm:nextRadius,serial:current.serial+1,offset:0,started:true}));}
 async function locate(){
  locator.current?.abort();const abort=new AbortController();locator.current=abort;
  setLocating(true);setError('');
  try{
   const rows=await geocodeDirectory(location,country,abort.signal);
   if(abort.signal.aborted)return;
   if(rows.length===1){setLocation(rows[0].label);chooseLocation(rows[0]);}
   else if(rows.length)setLocations(rows);
   else setError('No location matched. Try a city and country, or choose a point on the map.');
  }catch(failure){if(!abort.signal.aborted)setError(failure instanceof Error?failure.message:'Location search is not available.');}
  finally{if(!abort.signal.aborted)setLocating(false);}
 }
 function chooseLocation(p:SearchPoint){const miles=['US','GB','LR','MM'].includes(p.country_code||'');setUnit(miles?'mi':'km');search(p,radius*(miles?1.609344:1));}
 function currentLocation(){
  if(!navigator.geolocation){setError('Location is unavailable. Enter a ZIP/postal code or city.');return;}
  setLocating(true);setError('');const revision=++locationRevision.current;
  navigator.geolocation.getCurrentPosition(position=>{
   if(revision!==locationRevision.current)return;
   const p={latitude:Number(position.coords.latitude.toFixed(2)),longitude:Number(position.coords.longitude.toFixed(2)),label:'Near your current location'};
   setLocation(p.label);setLocating(false);search(p);
  },()=>{if(revision===locationRevision.current){setLocating(false);setError('Location was not shared. Enter a ZIP/postal code or city, or choose a point on the map.');}},{enableHighAccuracy:false,timeout:10000,maximumAge:300000});
 }
 async function downloadOpenData(){
  setExportBusy(true);setExportMessage('');
  try{let cursor='',finished=false;const records:unknown[]=[];
   for(let page=0;page<100;page++){
    const r=await db.rpc('specialist_open_data',{after_slug:cursor}).abortSignal(AbortSignal.timeout(15000));if(r.error)throw r.error;
    const data=r.data as {records:unknown[];next_cursor:string|null};records.push(...data.records);if(!data.next_cursor){finished=true;break;}cursor=data.next_cursor;
   }
   if(!finished)throw Error('The directory is too large for one browser download. Use the documented paginated data endpoint.');
   const blob=new Blob([JSON.stringify({license:'https://opendatacommons.org/licenses/odbl/1-0/',attribution:'© OpenStreetMap contributors',records},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='e34lore-map-business-facts.json';link.click();URL.revokeObjectURL(url);setExportMessage('Map-sourced business facts downloaded. Owner experiences and photographs are excluded.');
  }catch(failure){setExportMessage(failure instanceof Error?failure.message:'Open data could not be downloaded.');}finally{setExportBusy(false);}
 }
 function update<K extends keyof DirectoryFilters>(key:K,value:DirectoryFilters[K]){setFilters(current=>({...current,[key]:value,...(key==='service'&&value&&current.category==='repair'?{category:''}:{})}));}
 return <div className="page specialist-finder">
  <PageIntro eyebrow="E34 LORE / PEOPLE & PLACES" title="Find a workshop near you." description="BMW specialists, repair shops and restoration businesses, close to where you need them." share={false}>
   <button className="button outline" onClick={()=>setContribute(true)}><Plus size={16}/>Suggest a business</button>
  </PageIntro>
  <form className="specialist-location-search" onSubmit={event=>{event.preventDefault();if(location.trim()&&location!==point?.label)void locate();else search();}}>
   <label className="directory-location"><span>ZIP/postal code, city or region</span><div><MapPin size={18}/><input value={location} onChange={event=>{locator.current?.abort();locationRevision.current++;setLocating(false);setLocation(event.target.value);setLocations([]);}} placeholder="Town, city or postal code" autoComplete="off"/></div></label>
   <label>Country<select value={country} onChange={event=>{setCountry(event.target.value);setUnit(['us','gb'].includes(event.target.value)?'mi':'km');}}><option value="">All countries</option><option value="us">United States</option><option value="gb">United Kingdom</option><option value="ie">Ireland</option><option value="fr">France</option><option value="it">Italy</option><option value="es">Spain</option><option value="nl">Netherlands</option><option value="se">Sweden</option><option value="nz">New Zealand</option><option value="za">South Africa</option><option value="ca">Canada</option><option value="de">Germany</option><option value="au">Australia</option></select></label>
   <label>Distance<div className="directory-radius"><select value={radius} onChange={event=>{setRadius(Number(event.target.value));setPoint(p=>p?{...p,bounds:undefined}:p);}}>{[...new Set([5,10,25,50,100,200,radius])].sort((a,b)=>a-b).map(n=><option key={n} value={n}>{n}</option>)}</select><select aria-label="Distance units" value={unit} onChange={event=>{setUnit(event.target.value as 'mi'|'km');setPoint(p=>p?{...p,bounds:undefined}:p);}}><option value="mi">mi</option><option value="km">km</option></select></div></label>
   <button className="button outline" disabled={busy}><Search size={17}/>{busy?'Searching…':'Search'}</button>
   <button type="button" className="button primary" onClick={currentLocation} disabled={busy}><LocateFixed size={17}/>Use my location</button>
  </form>
  {locations.length>0&&<div className="directory-place-choices" aria-label="Matching locations">{locations.map(p=><button key={p.label} className="button outline" onClick={()=>{setLocation(p.label);chooseLocation(p);}}>{p.label}</button>)}</div>}
  {!request.started&&<p className="directory-start">Use your location to find the closest workshops, or enter a town or postal code.</p>}
  {!request.started&&error&&<p role="alert" className="directory-notice">{error}</p>}
  {request.started&&<><form className="directory-main-filters" onSubmit={event=>{event.preventDefault();search();}}>
   <label>Business or keyword<input value={filters.query} onChange={event=>update('query',event.target.value)} placeholder="Name, service or location" maxLength={100}/></label>
   <label>Work needed<select value={filters.service} onChange={event=>update('service',event.target.value)}><option value="">Any work</option>{Object.entries(specialistServices).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <label>Vehicle experience<select value={filters.chassis} onChange={event=>update('chassis',event.target.value)}><option value="">Any BMW</option>{seriesIds.map(id=><option key={id} value={id}>{id.toUpperCase()}</option>)}</select></label>
   <label>Show<select value={filters.scope} onChange={event=>update('scope',event.target.value as DirectoryFilters['scope'])}><option value="nearby">Nearby, specialists first</option><option value="bmw">BMW experience documented</option><option value="european">European vehicle experience</option><option value="exact">Selected chassis experience</option></select></label>
   <button className="button outline" type="button" aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)}><SlidersHorizontal size={16}/>Advanced filters</button>
   <button className="button outline" disabled={busy}>Apply filters</button>
   {advanced&&<div className="directory-extra-filters">
    <label>Category<select value={filters.category} onChange={event=>update('category',event.target.value)}><option value="">All categories</option>{Object.entries(specialistCategories).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <label>Business type<select value={filters.business_type} onChange={event=>update('business_type',event.target.value)}><option value="">Any type</option>{['independent','dealership','mobile','supplier','salvage'].map(id=><option key={id} value={id}>{id[0].toUpperCase()+id.slice(1)}</option>)}</select></label>
    <label>Manufacturer experience<select value={filters.manufacturer} onChange={event=>update('manufacturer',event.target.value)}><option value="">Any manufacturer</option>{['bmw','mini','mercedes-benz','audi','volkswagen','porsche','volvo','saab'].map(id=><option key={id} value={id}>{id==='bmw'?'BMW':id==='mini'?'MINI':id[0].toUpperCase()+id.slice(1)}</option>)}</select></label>
    <label>Engine<select value={filters.engine} onChange={event=>update('engine',event.target.value)}><option value="">Any engine</option>{[...new Set(Object.values(seriesDefinitions).flatMap(s=>s.models.flatMap(m=>m.engines)))].sort().map(value=><option key={value}>{value}</option>)}</select></label>
    <label>Minimum customer rating<select value={filters.minimum_rating||0} onChange={event=>update('minimum_rating',Number(event.target.value))}><option value={0}>Any rating</option><option value={3}>3 stars & up</option><option value={4}>4 stars & up</option><option value={4.5}>4.5 stars & up</option></select></label>
    <label><input type="checkbox" checked={!!filters.has_reviews} onChange={event=>update('has_reviews',event.target.checked)}/>Customer reviews available</label><label><input type="checkbox" checked={!!filters.has_website} onChange={event=>update('has_website',event.target.checked)}/>Website available</label><label><input type="checkbox" checked={!!filters.has_phone} onChange={event=>update('has_phone',event.target.checked)}/>Phone number available</label>
    <label><input type="checkbox" checked={filters.classic} onChange={event=>update('classic',event.target.checked)}/>Classic vehicle experience</label>
    <label><input type="checkbox" checked={filters.recommended} onChange={event=>update('recommended',event.target.checked)}/>Owner recommendations</label>
    <label><input type="checkbox" checked={filters.owner_verified} onChange={event=>update('owner_verified',event.target.checked)}/>Verified business owner</label>
   </div>}
  </form>
  {(error||result.error)&&<p role="alert" className="directory-notice">{error||result.error}<button className="text-link" onClick={result.retry}>Try again</button></p>}
  {response&&['unavailable','limited'].includes(response.discovery||'')&&<p className="directory-notice" role="status">Nearby map listings are temporarily unavailable. Saved directory listings are shown below.</p>}
  {response?.discovery==='partial'&&<p className="directory-notice" role="status">Some map records could not be imported. Available listings are shown below.</p>}
  {response?.discovery==='offline'&&<p className="directory-notice">This demo includes the original sourced listings. Nearby discovery and member submissions need a configured backend.</p>}
  {response?.truncated&&<p className="directory-notice">This area contains more map listings. Narrow the radius or search another part of the map.</p>}
  {response?.featured?.length?<h2 className="directory-featured-title">Featured nearby & dealer service</h2>:null}
  <div className="directory-featured-grid">{response?.featured?.map(b=><section className="directory-featured" key={b.id} aria-label={b.details.business_type==='dealership'?'Nearby dealer service':'Featured local workshop'}><div><span className="eyebrow">{b.details.business_type==='dealership'?'DEALER SERVICE':'FEATURED LOCALLY'}</span><h2><a href={'/community/specialists/'+b.slug} onClick={event=>{if(!event.metaKey&&!event.ctrlKey&&!event.shiftKey){event.preventDefault();setSelected(b.slug);}}}>{b.name}</a></h2><p>{[b.city,b.region].filter(Boolean).join(', ')}{b.distance_km!=null?' · '+(b.distance_km/(unit==='mi'?1.609344:1)).toFixed(1)+' '+unit:''}</p><p>{b.details.description}</p><span className="small">{b.details.business_type==='dealership'?'Nearby dealer option':'Selected by E34 Lore'} · <a href={safeBusinessUrl(b.details.source_urls[0]||'')}>Business information source</a></span></div><div className="directory-featured-actions"><button className="button primary" onClick={()=>setSelected(b.slug)}>{b.details.business_type==='supplier'?'View business':'View workshop'}</button><a className="button outline" href={'tel:'+b.details.phone.replace(/[^+0-9]/g,'')}>Call {b.details.phone}</a><a className="text-link" href={safeBusinessUrl(b.details.website)} target="_blank" rel="noreferrer">Visit website ↗</a></div></section>)}</div>
  <div className="directory-results-heading"><p role="status">{busy?'Updating results…':response?'Showing '+matches.length+' '+(matches.length===1?'business':'businesses')+(request.point?' near '+request.point.label:' in the directory'):'No results loaded.'}</p>
   <label>Sort<select value={filters.sort} onChange={event=>{const next={...filters,sort:event.target.value as DirectoryFilters['sort']};setFilters(next);search(point,radiusKm,next);}}><option value="relevance">Best match</option><option value="distance">Nearest in each group</option><option value="recommendations">Owner recommendations</option></select></label>
   <button className="button outline directory-map-toggle" aria-pressed={mobileMap} onClick={()=>setMobileMap(!mobileMap)}>{mobileMap?'Show list':'Show map'}</button>
  </div>
  <div className={'directory-results '+(mobileMap?'map-active':'')}>
   <section className="directory-result-list" aria-label="Business results" aria-busy={busy}>
    {matches.map(b=><article key={b.id} className={'directory-result '+(selected===b.slug?'selected':'')}>
     <div><h2><a href={'/community/specialists/'+b.slug} onClick={event=>{if(!event.metaKey&&!event.ctrlKey&&!event.shiftKey){event.preventDefault();setSelected(b.slug);}}}>{b.name}</a></h2>
      {b.distance_km!==null&&b.distance_km!==undefined&&<span>{(b.distance_km/(unit==='mi'?1.609344:1)).toFixed(1)} {unit}</span>}</div>
     <p className="directory-business-location">{b.details.address||[b.city,b.region,b.country].filter(Boolean).join(', ')||'Location listed on the map'}</p>
     <p className="directory-evidence">{evidenceReasons(b,request.filters).join(' · ')}</p>
     <p className="directory-card-summary">{businessSummary(b)}</p>
     <p className="directory-services">{b.details.business_type!=='unknown'&&<strong>{b.details.business_type==='dealership'?'Dealer service':b.details.business_type==='supplier'?'Parts & performance supplier':b.details.business_type==='independent'?'Independent workshop':b.details.business_type} · </strong>}{b.details.services.map(id=>specialistServices[id as keyof typeof specialistServices]||id).slice(0,4).join(' · ')}</p>
     <div className="directory-card-actions"><button className="text-link" onClick={()=>setSelected(b.slug)}>View business</button>
      {b.review_count>0&&<span>★ {b.average_rating?.toFixed(1)} · {b.review_count} customer {b.review_count===1?'review':'reviews'}</span>}<a href={shopMapLinks(b).directions} target="_blank" rel="noreferrer">Directions ↗</a>{b.details.phone&&<a href={'tel:'+b.details.phone.replace(/[^+0-9]/g,'')}>{b.details.phone}</a>}
      {b.recommendations>0&&<span>{b.recommendations} owner {b.recommendations===1?'recommendation':'recommendations'}</span>}
      {safeBusinessUrl(b.details.website)&&<a href={safeBusinessUrl(b.details.website)} target="_blank" rel="noopener noreferrer">Website <ArrowUpRight size={13}/></a>}
     </div>
    </article>)}
    {!busy&&response&&!matches.length&&<div className="directory-empty"><h2>No matches in this search.</h2><p>Try a wider radius, choose “All relevant businesses”, or suggest a workshop you know.</p><button className="button outline" onClick={()=>{const next:DirectoryFilters={...filters,scope:'nearby',service:'',engine:'',category:'',classic:false,recommended:false,owner_verified:false,minimum_rating:0,has_reviews:false,has_website:false,has_phone:false,business_type:''};setFilters(next);search(point,radiusKm,next);}}>Broaden filters</button></div>}
    {response&&(request.offset>0||response.has_more)&&<nav className="directory-card-actions" aria-label="Business results pages"><button className="button outline" disabled={busy||request.offset===0} onClick={()=>setRequest(r=>({...r,offset:Math.max(0,r.offset-40)}))}>Previous</button><span>Page {request.offset/40+1}</span><button className="button outline" disabled={busy||!response.has_more} onClick={()=>setRequest(r=>({...r,offset:r.offset+40}))}>Next</button></nav>}
   </section>
   <Suspense fallback={<div className="directory-map-placeholder" role="status">Loading the map…</div>}><MapView businesses={matches} point={request.point} radiusKm={request.radiusKm} selected={selected} onSelect={setSelected} onArea={(p,r)=>{setLocation(p.label);setRadius(Math.ceil(r/(unit==='mi'?1.609344:1)));search(p,r);}}/></Suspense>
  </div>
  </>}
  <footer className="directory-sources"><p>{response?.provider==='geoapify'&&<><a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Powered by Geoapify</a> · </>}Map listings: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors · ODbL</a>. A map listing does not confirm BMW experience.</p>
   <details><summary>How results are ordered</summary><p>Featured independent businesses come first, followed by BMW, German and European specialists, other independent businesses, and dealers. Your sort choice orders businesses within those groups. A nearby BMW dealer is included in the featured section when one is listed in the search area. Advanced filters can narrow business type, documented experience, ratings and contact information. Missing information is not a poor-service rating. Verified ownership confirms who manages a listing, not technical expertise.</p><p>Your device location is rounded before searching and is not saved to your account. Nearby searches use <a href="https://www.geoapify.com/">Geoapify</a> and OpenStreetMap data. An optional OpenStreetMap provider supports installations without Geoapify.</p></details>
   <button className="text-link" disabled={exportBusy} onClick={()=>void downloadOpenData()}>{exportBusy?'Preparing data…':'Download map-sourced business facts'}</button>{exportMessage&&<p role="status">{exportMessage}</p>}
   <DocumentLink href="/community?q=BMW%20specialist">Existing specialist discussions</DocumentLink>
   {user&&<DocumentLink href="/community/specialists/submissions">My directory submissions</DocumentLink>}
  </footer>
  {selected&&<Modal title="Business profile" onClose={()=>setSelected(null)} wide><BusinessProfilePage slug={selected} embedded/></Modal>}
  {contribute&&<Modal title="Suggest a business" onClose={()=>setContribute(false)} wide><DirectoryContribution kind="business" onDone={()=>setContribute(false)}/></Modal>}
 </div>;
}

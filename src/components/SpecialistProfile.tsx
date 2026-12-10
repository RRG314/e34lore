"use client";
import {RecognitionSlot,useSponsorActivity} from "../sponsorship/SponsorRecognition";
import { randomId } from "../lib/id";
/* eslint-disable @next/next/no-img-element -- Public photo URLs retain creator credit and load without forwarding a referrer or private storage token. */
import {lazy,Suspense,useMemo,useState} from 'react';
import {Phone,MapPin,ArrowUpRight,Flag,ShieldCheck,Plus} from 'lucide-react';
import {db,useApp} from './context';
import {PageIntro,Modal} from './common';
import {DocumentLink} from './DocumentLink';
import {ShareControls} from './ShareControls';
import {useKeyedResource} from '../hooks/use-keyed-resource';
import {geocodeDirectory,loadBusiness} from '../lib/specialist-api';
import {manufacturerId,safeBusinessUrl,safePhoto,specialistServices,specialistCategories,shopMapLinks,type DirectoryReview,type SearchPoint,type BusinessProfile} from '../domain/specialist-directory';
import {seriesIds} from '../series/registry';
import {ReportAction} from '../reports/ReportAction';
type ContributionKind='business'|'experience'|'response'|'correction'|'claim'|'report';
const ProfileMap=lazy(()=>import('./SpecialistMap').then(module=>({default:module.SpecialistMap})));
const date=(value:string)=>new Date(value).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'});
export function BusinessProfilePage({slug,embedded=false}:{slug:string;embedded?:boolean}){
 const sponsorActivity=useSponsorActivity();
 const [form,setForm]=useState<{kind:ContributionKind;review?:DirectoryReview;replyTo?:string}|null>(null),[revision,setRevision]=useState(0),[offset,setOffset]=useState(0),[order,setOrder]=useState('recent');
 const result=useKeyedResource(slug+':'+revision+':'+offset+':'+order,signal=>loadBusiness(slug,signal,offset,order),{timeoutMs:25000,failureMessage:'This business profile could not load. Please try again.'});
 const b=result.data;
 if(result.loading)return <p role="status">Loading business information…</p>;
 if(result.error||!b)return <div role="alert"><p>{result.error||'This business is not available.'}</p><button className="button outline" onClick={result.retry}>Try again</button><DocumentLink href="/community/specialists">Find a specialist</DocumentLink></div>;
 if(b.state==='merged'&&b.canonical_slug)return <div className="page"><h1>This business has an updated listing.</h1><DocumentLink className="button primary" href={'/community/specialists/'+b.canonical_slug}>Open the current business profile</DocumentLink></div>;
 const website=safeBusinessUrl(b.details.website),phone=b.details.phone.replace(/[^+0-9]/g,'');
 const maps=shopMapLinks(b);
 return <div className={embedded?'directory-profile':'page directory-profile'}>
  {!embedded&&<DocumentLink className="directory-back" href="/community/specialists">Find a specialist</DocumentLink>}
  <PageIntro eyebrow="AUTOMOTIVE BUSINESS" title={b.name} description={[b.city,b.region,b.country].filter(Boolean).join(', ')} share={false}/>
  <RecognitionSlot slot="profile"/>
  {b.state==='closed'&&<p className="directory-notice">This business is reported closed.</p>}
  {b.owner_verified&&<p className="directory-owner"><ShieldCheck size={16}/>Business ownership verified</p>}
  <div className="directory-profile-actions">
   {website&&<a className="button primary" href={website} onClick={()=>sponsorActivity('website_click')} target="_blank" rel="noopener noreferrer">Business website <ArrowUpRight size={15}/></a>}
   {phone&&<a className="button outline" href={'tel:'+phone} onClick={()=>sponsorActivity('phone_click')}><Phone size={15}/>{b.details.phone}</a>}
   {<a className="button outline" href={maps.directions} target="_blank" rel="noopener noreferrer"><MapPin size={15}/>Directions</a>}
   {b.state!=='closed'&&<ReportAction purpose="service-request" label="Prepare a service request" recipient={{name:b.name,email:'',website:website||'',business_id:b.id,phone:b.details.phone,profile_url:'/community/specialists/'+b.slug}}/>}
   {embedded?<a className="button outline" href={'/community/specialists/'+b.slug}>Open profile page</a>:<ShareControls title={b.name} description={[b.city,b.region,b.country].filter(Boolean).join(', ')} href={'/community/specialists/'+b.slug}/>}
  </div>
  <ShopLocation business={b}/>
  {b.details.description&&<p>{b.details.description}</p>}
  <section className="directory-capabilities"><h2>Services & experience</h2>
   <p>{b.details.services.map(id=>specialistServices[id as keyof typeof specialistServices]||id).join(' · ')||'Ask the business about the work you need.'}</p>
   {b.details.manufacturers.length>0&&<p><strong>Manufacturers listed:</strong> {b.details.manufacturers.map(id=>id.toUpperCase()).join(', ')}</p>}
   {b.details.chassis.length>0&&<p><strong>Chassis listed:</strong> {b.details.chassis.map(id=>id.toUpperCase()).join(', ')}</p>}
   {b.experience_chassis.length>0&&<p><strong>Owner-reported chassis work:</strong> {b.experience_chassis.map(id=>id.toUpperCase()).join(', ')}</p>}
   {b.details.engines.length>0&&<p><strong>Engine experience listed:</strong> {b.details.engines.join(', ')}</p>}
   {b.details.classic&&<p>Classic vehicle work is listed by the business.</p>}
   {b.origin==='openstreetmap'&&!b.checked_at&&<p className="directory-evidence">Map-sourced capabilities have not been checked. Owner experiences are shown separately below.</p>}
   {b.details.hours&&<p><strong>Listed hours:</strong> {b.details.hours}</p>}
  </section>
  {b.details.photos.filter(p=>safePhoto(p.url)).length>0&&<section aria-label="Workshop photographs"><h2>From the workshop</h2><div className="directory-photos">{b.details.photos.filter(p=>safePhoto(p.url)).map(p=><figure key={p.url}><img src={safePhoto(p.url)} alt={'Customer work at '+b.name} loading="lazy" referrerPolicy="no-referrer"/><figcaption>{p.credit} {safeBusinessUrl(p.source)&&<a href={safeBusinessUrl(p.source)} target="_blank" rel="noreferrer">Source</a>}</figcaption></figure>)}</div></section>}
  <BusinessReviews business={b} onForm={setForm} onRefresh={()=>setRevision(n=>n+1)}/>
  <nav className="directory-card-actions" aria-label="Review pages"><label>Review order <select value={order} onChange={event=>{setOrder(event.target.value);setOffset(0);}}><option value="recent">Most recent</option><option value="highest">Highest rated</option><option value="lowest">Lowest rated</option></select></label>{(offset>0||b.review_has_more)&&<><button className="button outline" disabled={!offset} onClick={()=>setOffset(n=>Math.max(0,n-25))}>Previous reviews</button><span>Page {offset/25+1}</span><button className="button outline" disabled={!b.review_has_more} onClick={()=>setOffset(n=>n+25)}>More reviews</button></>}</nav>
  <section className="directory-profile-sources"><h2>Listing information</h2><p>{b.origin==='openstreetmap'?'Map data from OpenStreetMap contributors, licensed under ODbL.':b.origin==='business_website'?'Service and location information from the business website.':b.origin==='business_owner'?'Information supplied by the business.':'Community-supplied business information.'}{b.checked_at?' Information checked '+date(b.checked_at)+'.':''}</p>
   {b.details.source_urls.map(url=>safeBusinessUrl(url)&&<a href={safeBusinessUrl(url)} key={url} target="_blank" rel="noopener noreferrer">{new URL(url).hostname} <ArrowUpRight size={13}/></a>)}
   <div className="directory-card-actions"><button className="text-link" onClick={()=>setForm({kind:'correction'})}>Suggest a correction</button><button className="text-link" onClick={()=>setForm({kind:'claim'})}>Claim or manage this business</button><button className="text-link" onClick={()=>setForm({kind:'report'})}><Flag size={13}/>Report a problem</button></div>
  </section>
  {form&&<Modal title={form.kind==='experience'?'Write a review':form.kind==='response'?'Business response':form.kind==='claim'?'Claim a business':form.kind==='report'?'Report a problem':'Suggest a correction'} onClose={()=>setForm(null)} wide><DirectoryContribution kind={form.kind} initialReview={form.review} replyTo={form.replyTo} business={b} onDone={()=>{setForm(null);setRevision(n=>n+1);}}/></Modal>}
 </div>;
}
function ShopLocation({business:b}:{business:BusinessProfile}){
 const businesses=useMemo(()=>[b],[b]);
 const point=useMemo(()=>b.latitude!==null&&b.longitude!==null?{latitude:b.latitude,longitude:b.longitude,label:b.name}:null,[b.latitude,b.longitude,b.name]);
 const maps=shopMapLinks(b);
 return <section className="directory-location-panel"><div><h2>Location & directions</h2><p>{b.details.address||[b.city,b.region,b.country].filter(Boolean).join(', ')}</p><div className="directory-card-actions"><a href={maps.directions} target="_blank" rel="noreferrer">Google directions ↗</a><a href={maps.apple} target="_blank" rel="noreferrer">Apple Maps ↗</a></div></div>{point?<Suspense fallback={<p>Loading map…</p>}><ProfileMap mode="location" businesses={businesses} point={point} radiusKm={.4} selected={b.slug} onSelect={()=>{}}/></Suspense>:<p>A map pin has not been confirmed. <a href={maps.map} target="_blank" rel="noreferrer">Search the listed address ↗</a></p>}</section>;
}
type OwnReview={review:(DirectoryReview&{visible:boolean})|null;pending:boolean;owner_can_reply:boolean;pending_response_ids:string[];response_ids:string[]};
function BusinessReviews({business:b,onForm,onRefresh}:{business:BusinessProfile;onForm:(form:{kind:ContributionKind;review?:DirectoryReview;replyTo?:string})=>void;onRefresh:()=>void}){
 const {user}=useApp();const [change,setChange]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false),[withdraw,setWithdraw]=useState<string|null>(null);
 const own=useKeyedResource(b.id+':'+user?.id+':'+change,async signal=>{const r=await db.rpc('specialist_my_review',{target_business:b.id}).abortSignal(signal);if(r.error)throw r.error;return r.data as OwnReview;},{enabled:!!user&&!user.is_anonymous,timeoutMs:15000,failureMessage:'Your review controls could not load. Try again.'});
 async function remove(content:string|null,pendingOnly=false){setBusy(true);setError('');const r=await db.rpc('specialist_withdraw',{target_business:b.id,content_id:content,pending_only:pendingOnly});setBusy(false);if(r.error)setError(r.error.message);else{setWithdraw(null);setChange(n=>n+1);onRefresh();}}
 return <section className="directory-experiences"><div className="directory-section-heading"><div><h2>Reviews & experiences</h2><p>{b.average_rating!==null?<><strong>{b.average_rating.toFixed(1)} / 5</strong> · {b.review_count} customer {b.review_count===1?'review':'reviews'}</>:'No customer ratings yet.'}</p></div>{!own.data?.owner_can_reply&&<button className="button outline" disabled={own.loading||own.data?.pending} onClick={()=>onForm({kind:'experience',review:own.data?.review||undefined})}><Plus size={15}/>{own.data?.review?'Edit your review':'Write a review'}</button>}</div>
 {own.error&&<p role="alert">{own.error} <button className="text-link" onClick={own.retry}>Retry</button></p>}
 {own.data?.pending&&<p className="directory-notice">Your review is awaiting moderation. Your published review stays visible until an edit is approved. <button className="text-link" disabled={busy} onClick={()=>void remove(null,true)}>Cancel pending review</button></p>}
 {own.data?.review?.visible&&<button className="text-link" onClick={()=>setWithdraw(own.data!.review!.id)}>Withdraw your review</button>}
 {!b.experiences.length&&<p>Been here with your car? Share the work performed and how it went.</p>}
 {b.experiences.map(e=><article key={e.id}><h3>{e.title||'Workshop experience'}</h3><p className="directory-review-meta">{e.rating!==null&&<strong aria-label={e.rating+' out of 5 stars'}>{'★'.repeat(e.rating)}{'☆'.repeat(5-e.rating)} · </strong>}{e.author_name} · {date(e.created_at)}</p><p className="directory-business-location">{e.chassis.map(c=>c.toUpperCase()).join(', ')}{e.service_date?' · Service: '+new Date(e.service_date+'T12:00:00Z').toLocaleDateString(undefined,{year:'numeric',month:'long'}):''}</p><p className="directory-preserve-lines">{e.body}</p><p className="directory-services">{e.services.map(id=>specialistServices[id as keyof typeof specialistServices]||id).join(' · ')}{e.engines.length?' · '+e.engines.join(', '):''}</p>
 {e.connection!=='customer'&&<p className="directory-evidence">Disclosed connection: {e.connection==='incentive'?'Received an incentive':e.connection}. Excluded from customer ratings.</p>}
 {safeBusinessUrl(e.discussion_url)&&<a href={safeBusinessUrl(e.discussion_url)}>Related public story or discussion</a>}
 <div className="directory-photos">{e.photos.filter(p=>safePhoto(p.url)).map(p=><figure key={p.url}><img src={safePhoto(p.url)} alt={'Work at '+b.name} loading="lazy" referrerPolicy="no-referrer"/><figcaption>{p.credit} {safeBusinessUrl(p.source)&&<a href={safeBusinessUrl(p.source)}>Source</a>}</figcaption></figure>)}</div>
 <div className="directory-card-actions"><button className="text-link" onClick={()=>onForm({kind:'report',replyTo:e.id})}>Report review</button>{own.data?.owner_can_reply&&!own.data.pending_response_ids.includes(e.id)&&<button className="text-link" onClick={()=>onForm({kind:'response',replyTo:e.id,review:e.responses.find(r=>own.data?.response_ids.includes(r.id)) as DirectoryReview|undefined})}>Respond as business</button>}{own.data?.pending_response_ids.includes(e.id)&&<><span>Response awaiting review</span><button className="text-link" disabled={busy} onClick={()=>void remove(e.id,true)}>Cancel response</button></>}</div>
 {e.responses.map(r=><div className="directory-business-response" key={r.id}><strong>Business response</strong><p className="directory-review-meta">{date(r.updated_at||r.created_at)}</p><p className="directory-preserve-lines">{r.body}</p><div className="directory-card-actions"><button className="text-link" onClick={()=>onForm({kind:'report',replyTo:r.id})}>Report response</button>{own.data?.response_ids.includes(r.id)&&<button className="text-link" onClick={()=>setWithdraw(r.id)}>Withdraw response</button>}</div></div>)}
 </article>)}
 <p className="directory-evidence">First-hand customer ratings count once per person. Reviews and business replies are moderated before publication.</p>
 {error&&<p role="alert">{error}</p>}{withdraw&&<Modal title="Withdraw this contribution?" onClose={()=>setWithdraw(null)}><p>It will be removed from the public profile and its rating totals.</p><button className="button primary" disabled={busy} onClick={()=>void remove(withdraw)}>Withdraw</button><button className="button outline" onClick={()=>setWithdraw(null)}>Keep it</button></Modal>}
 </section>;
}
export function DirectoryContribution({kind,business,onDone,initialReview,replyTo}:{kind:ContributionKind;business?:BusinessProfile;initialReview?:DirectoryReview;replyTo?:string;onDone:()=>void}){
 const {user,authReady,series,vehicle}=useApp();
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false),[requestId]=useState(()=>randomId());
 const [name,setName]=useState(''),[city,setCity]=useState(''),[duplicateKey,setDuplicateKey]=useState(''),[duplicates,setDuplicates]=useState<{slug:string;name:string;city:string}[]>([]);
 const [connection,setConnection]=useState(initialReview?.connection||'customer'),[address,setAddress]=useState(''),[mapQuery,setMapQuery]=useState(''),[pins,setPins]=useState<SearchPoint[]>([]),[pin,setPin]=useState<SearchPoint|null>(null);
 if(!authReady)return <p role="status">Checking your account…</p>;
 if(!user||user.is_anonymous)return <div><h2>Sign in to contribute</h2><p>A confirmed account is required to suggest a business, share an experience or request a correction.</p><DocumentLink className="button primary" href={'/account?next='+encodeURIComponent(business?'/community/specialists/'+business.slug:'/community/specialists')}>Sign in</DocumentLink></div>;
 if(saved)return <div role="status"><h2>Submitted for review.</h2><p>You can follow the result from your directory submissions. Your claim details and reports are visible only to you and moderators.</p><button className="button primary" onClick={onDone}>Done</button><DocumentLink href="/community/specialists/submissions">My directory submissions</DocumentLink></div>;
 async function checkDuplicates(){
  setBusy(true);setError('');
  const result=await db.rpc('specialist_search',{filters:{query:name,limit:20}});
  if(result.error){setError('Existing businesses could not be checked. Please try again.');setBusy(false);return;}
  setDuplicates(result.data?.businesses||[]);setDuplicateKey(name.trim()+':'+city.trim());setBusy(false);
 }
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setError('');
  const f=new FormData(event.currentTarget),value=(key:string)=>String(f.get(key)||'').trim();
  if(kind==='business'&&duplicateKey!==name.trim()+':'+city.trim()){setError('Check for an existing business before submitting.');return;}
  const payload:Record<string,unknown>={body:value('body'),...(kind==='business'||kind==='correction'?{facts_license:f.get('facts_license')==='on'?'ODbL-1.0':''}:{})};
  if(kind==='business'){
   Object.assign(payload,{name:name.trim(),city:city.trim(),region:value('region'),country:value('country'),address:value('address'),phone:value('phone'),website:safeBusinessUrl(value('website')),description:value('body'),
    categories:f.getAll('categories').map(String),services:f.getAll('services').map(String),manufacturers:value('manufacturers').split(',').map(manufacturerId).filter(Boolean),
    chassis:f.getAll('chassis').map(String),engines:value('engines').split(',').map(v=>v.trim().toUpperCase()).filter(Boolean),source_urls:[safeBusinessUrl(value('source'))].filter(Boolean),classic:f.get('classic')==='on'});
   if(!payload.website&&!value('phone')){setError('Add the business website or a public business phone number.');return;}
   if(!pin){setError('Find and confirm the public business address on the map.');return;}
   Object.assign(payload,{latitude:pin.latitude,longitude:pin.longitude});
   if(value('latitude')||value('longitude')){
    const latitude=Number(value('latitude')),longitude=Number(value('longitude'));
    if(!value('latitude')||!value('longitude')||!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180){setError('Add both valid coordinates, or leave both blank.');return;}
    Object.assign(payload,{latitude,longitude});
   }
  }else if(kind==='experience'){
   Object.assign(payload,{title:value('title'),rating:connection==='customer'?Number(value('rating')):null,first_hand:f.get('first_hand')==='on',chassis:f.getAll('chassis').map(String),engines:value('engines').split(',').map(v=>v.trim().toUpperCase()).filter(Boolean),services:f.getAll('services').map(String),service_date:value('service_month')?value('service_month')+'-01':null,connection,recommends:f.get('recommends')==='on',discussion_url:safeBusinessUrl(value('discussion'))});
   payload.photos=initialReview?.photos||[];
   const photoUrl=value('photo');if(photoUrl){if(!safePhoto(photoUrl)||!value('credit')||f.get('rights')!=='on'){setError('Use a public photo URL, name its owner and confirm permission.');return;}payload.photos=[{url:safePhoto(photoUrl),credit:value('credit'),source:safeBusinessUrl(value('photo_source'))}];}
  }else if(kind==='response')Object.assign(payload,{review_id:replyTo});
  else if(kind==='claim')Object.assign(payload,{role:value('role'),contact_note:value('contact'),verification_source:safeBusinessUrl(value('source'))});
  else if(kind==='report')Object.assign(payload,{issue:value('issue'),...(replyTo?{review_id:replyTo}:{})});
  else Object.assign(payload,{changes:{name:value('business_name'),city:value('city'),region:value('region'),country:value('country'),latitude:value('latitude')||null,longitude:value('longitude')||null,address:value('address'),phone:value('phone'),website:safeBusinessUrl(value('website')),hours:value('hours'),services:f.getAll('services').map(String),chassis:f.getAll('chassis').map(String),engines:value('engines').split(',').map(v=>v.trim().toUpperCase()).filter(Boolean)},source_url:safeBusinessUrl(value('source'))});
  setBusy(true);
  const result=await db.rpc('specialist_submit',{submission_kind:kind,target_business:business?.id||null,submission:payload,client_request:requestId});
  setBusy(false);if(result.error)setError(result.error.message||'The submission could not be saved.');else setSaved(true);
 }
 const choices=<><fieldset><legend>Work performed or offered</legend><div className="directory-checks">{Object.entries(specialistServices).map(([id,label])=><label key={id}><input type="checkbox" name="services" value={id} defaultChecked={kind==='experience'?initialReview?.services.includes(id):kind==='correction'&&business?.details.services.includes(id)}/>{label}</label>)}</div></fieldset><fieldset><legend>Chassis experience</legend><div className="directory-checks">{seriesIds.map(id=><label key={id}><input type="checkbox" name="chassis" value={id} defaultChecked={kind==='experience'?(initialReview?initialReview.chassis.includes(id):id===series):kind==='correction'&&business?.details.chassis.includes(id)}/>{id.toUpperCase()}</label>)}</div></fieldset><label>Engine experience, if known<input name="engines" defaultValue={kind==='experience'?(initialReview?.engines.join(', ')||vehicle.engine):kind==='correction'?business?.details.engines.join(', '):''} placeholder="e.g. M20, M50TU" maxLength={100}/></label></>;
 return <form className="directory-contribution" onSubmit={submit}>
  {business&&<h2>{business.name}</h2>}
  {kind==='business'&&<>
   <div className="directory-form-grid"><label>Business name<input value={name} onChange={e=>setName(e.target.value)} required minLength={2} maxLength={180}/></label><label>City or town<input value={city} onChange={e=>setCity(e.target.value)} required minLength={2} maxLength={120}/></label></div>
   <button className="button outline" type="button" disabled={busy||name.trim().length<2||city.trim().length<2} onClick={()=>void checkDuplicates()}>Check existing businesses</button>
   {duplicateKey&&<div className="directory-duplicate-check">{duplicates.length?<><p>Check these listings before adding another.</p>{duplicates.map(d=><a key={d.slug} href={'/community/specialists/'+d.slug}>{d.name} · {d.city}</a>)}<label><input type="checkbox" required/>This is a different business or branch.</label></>:<p>No existing listing matched this name.</p>}</div>}
   <div className="directory-form-grid"><label>Region / state<input name="region" maxLength={120}/></label><label>Country<input name="country" required maxLength={80}/></label><label>Public business address<input name="address" value={address} onChange={e=>{setAddress(e.target.value);setPin(null);}} required maxLength={300}/></label><label>Business phone<input name="phone" type="tel" maxLength={60}/></label><label>Business website<input name="website" type="url" maxLength={600}/></label><label>Information source<input name="source" type="url" placeholder="Official website or another public source" maxLength={600}/></label></div>
   <fieldset><legend>Business category</legend><div className="directory-checks">{Object.entries(specialistCategories).map(([id,label])=><label key={id}><input type="checkbox" name="categories" value={id}/>{label}</label>)}</div></fieldset>
   <label>Manufacturer experience, if documented<input name="manufacturers" placeholder="e.g. BMW, MINI" maxLength={120}/></label>{choices}<label><input type="checkbox" name="classic"/>Classic vehicle work is documented</label>
   <div className="directory-pin-picker"><label>Find the business on the map<input value={mapQuery} onChange={e=>setMapQuery(e.target.value)} placeholder="Street address, city and country" maxLength={240}/></label><button type="button" className="button outline" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{const found=await geocodeDirectory(mapQuery||[address,city].filter(Boolean).join(', '),'',undefined,'business');setPins(found);if(!found.length)setError('No matching address. Try the complete street address, city and country.');}catch(e){setError(e instanceof Error?e.message:'The address could not load.');}finally{setBusy(false);}}}>Find address</button>{pins.map(p=><button type="button" className="button outline" key={p.label} onClick={()=>setPin(p)}>{p.label}</button>)}{pin&&<p role="status">Selected: {pin.label} · <a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(pin.latitude+','+pin.longitude)} target="_blank" rel="noreferrer">Check map pin ↗</a></p>}</div>
  </>}
  {kind==='experience'&&<><label>Review title<input name="title" required minLength={4} maxLength={120} defaultValue={initialReview?.title} placeholder="What work did you have done?"/></label><div className="directory-form-grid"><label>Your connection<select name="connection" value={connection} onChange={e=>setConnection(e.target.value)}><option value="customer">Customer</option><option value="employee">Employee</option><option value="incentive">Received an incentive</option><option value="other">Other connection</option></select></label>{connection==='customer'&&<label>Overall rating<select name="rating" required defaultValue={initialReview?.rating||''}><option value="" disabled>Choose a rating</option>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} — {['','Poor','Fair','Average','Good','Excellent'][n]}</option>)}</select></label>}</div>{choices}<label>Approximate month of service<input name="service_month" type="month" defaultValue={initialReview?.service_date?.slice(0,7)} max={new Date().toISOString().slice(0,7)}/></label><label><input name="recommends" type="checkbox" defaultChecked={initialReview?.recommends}/>I recommend this business for the work described</label>{connection==='customer'&&<label><input name="first_hand" type="checkbox" required/>This review describes my own experience as a customer.</label>}<label>Related public discussion or journal URL<input name="discussion" type="url" maxLength={600} defaultValue={initialReview?.discussion_url}/></label><details><summary>Add a public photograph</summary><p>Use a photograph you own or have permission to publish. Existing approved photos are kept when editing.</p><label>Photo URL<input name="photo" type="url" maxLength={600}/></label><label>Photographer / owner<input name="credit" maxLength={180}/></label><label>Source page<input name="photo_source" type="url" maxLength={600}/></label><label><input type="checkbox" name="rights"/>I have permission to publish this photograph.</label></details></>}
  {kind==='response'&&<p>Your response will appear under the customer review after moderation, labelled as a business response.</p>}
  {kind==='claim'&&<><p>Ownership verification is reviewed privately. It does not certify technical expertise or allow removal of owner feedback.</p><label>Your role<input name="role" required maxLength={120}/></label><label>Business contact or verification details<input name="contact" required maxLength={600}/></label><label>Public verification source<input name="source" type="url" maxLength={600}/></label></>}
  {kind==='report'&&<label>Problem<select name="issue" defaultValue={replyTo?"abuse":"incorrect"}><option value="incorrect">Incorrect information</option><option value="closed">Business closed</option><option value="duplicate">Duplicate listing</option><option value="abuse">Spam or inappropriate content</option></select></label>}
  {kind==='correction'&&<><div className="directory-form-grid"><label>Business name<input name="business_name" required defaultValue={business?.name} maxLength={180}/></label><label>City or town<input name="city" required defaultValue={business?.city} maxLength={120}/></label><label>Region / state<input name="region" defaultValue={business?.region} maxLength={120}/></label><label>Country<input name="country" defaultValue={business?.country} maxLength={80}/></label><label>Latitude<input name="latitude" type="number" min={-90} max={90} step="any" defaultValue={business?.latitude??''}/></label><label>Longitude<input name="longitude" type="number" min={-180} max={180} step="any" defaultValue={business?.longitude??''}/></label></div><label>Listed hours<input name="hours" defaultValue={business?.details.hours} maxLength={600}/></label>{choices}<label>Public business address<input name="address" defaultValue={business?.details.address} maxLength={300}/></label><label>Business phone<input name="phone" defaultValue={business?.details.phone} maxLength={60}/></label><label>Business website<input name="website" defaultValue={business?.details.website} type="url" maxLength={600}/></label><label>Correction source<input name="source" type="url" required maxLength={600}/></label></>}
  <label>{kind==='experience'?'Your experience':kind==='business'?'Services, sources and what you know about the business':'Details'}<textarea name="body" required defaultValue={initialReview?.body} minLength={kind==='experience'||kind==='response'?40:20} maxLength={4000} rows={5}/></label>
  <p>{kind==='claim'||kind==='report'?'This request is private to you and the review team.':'Business details and experiences appear publicly after review. Include only information you are willing to publish.'}</p>
  {(kind==='business'||kind==='correction')&&<label><input type="checkbox" name="facts_license" required/>I can share these public business facts under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">Open Database License</a>.</label>}
  {error&&<p role="alert" className="directory-notice">{error}</p>}
  <button className="button primary" disabled={busy}>{busy?'Saving…':'Submit for review'}</button>
 </form>;
}

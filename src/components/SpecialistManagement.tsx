"use client";
import {useState} from 'react';
import {z} from 'zod';
import {db,useApp} from './context';
import {PageIntro,Modal} from './common';
import {DocumentLink} from './DocumentLink';
import {useKeyedResource} from '../hooks/use-keyed-resource';
import {businessSchema,manufacturerId,specialistServices,specialistCategories} from '../domain/specialist-directory';
import '../../app/directory.css';
const submission=z.object({id:z.string(),business_id:z.string().nullable(),business_name:z.string().nullable().optional(),kind:z.string(),payload:z.record(z.string(),z.unknown()),state:z.string(),created_at:z.string()});
const queue=z.object({submissions:z.array(submission),businesses:z.array(businessSchema),storage_bytes:z.number(),storage_budget:z.number(),provider_usage:z.array(z.object({provider:z.string(),day:z.string(),requests:z.number()})).nullable(),experiences:z.array(z.object({id:z.string(),business_name:z.string(),body:z.string(),visible:z.boolean(),connection:z.string()})).optional(),history:z.array(z.object({id:z.number(),action:z.string(),created_at:z.string(),metadata:z.record(z.string(),z.unknown())})).optional()});
type Review=z.infer<typeof submission>;
export function DirectoryManagement(){
 const {user,authReady,authRevision}=useApp();
 const [revision,setRevision]=useState(0),[review,setReview]=useState<{item:Review;decision:'approve'|'reject'}|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[editing,setEditing]=useState(''),[lookup,setLookup]=useState<z.infer<typeof businessSchema>[]>([]);
 const result=useKeyedResource([user?.id,authRevision,revision].join(':'),async signal=>{const r=await db.rpc('specialist_queue').abortSignal(signal);if(r.error)throw r.error;return queue.parse(r.data);},{enabled:authReady&&!!user,failureMessage:'Directory moderation requires a current moderator account and authenticator verification.'});
 if(!authReady)return <p className="page" role="status">Checking your account…</p>;
 if(!user)return <div className="page"><h1>Directory review desk</h1><DocumentLink className="button primary" href="/account">Sign in</DocumentLink></div>;
 async function decision(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();if(!review)return;const f=new FormData(event.currentTarget);setBusy(true);setMessage('');
  const r=await db.rpc('specialist_review',{submission_id:review.item.id,decision:review.decision,existing_business:String(f.get('business')||'')||null,review_reason:String(f.get('reason')||'')});
  setBusy(false);if(r.error)setMessage(r.error.message);else{setReview(null);setRevision(n=>n+1);setMessage('Review saved.');}
 }
 async function merge(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();const f=new FormData(event.currentTarget);setBusy(true);setMessage('');
  const r=await db.rpc('specialist_merge',{source_business:String(f.get('source')),destination_business:String(f.get('destination')),merge_reason:String(f.get('reason'))});
  setBusy(false);if(r.error)setMessage(r.error.message);else{setRevision(n=>n+1);setMessage('The duplicate was merged. Experiences and the old profile link were retained.');}
 }
 async function edit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();const f=new FormData(event.currentTarget),v=(key:string)=>String(f.get(key)||'');setBusy(true);setMessage('');
  const changes={name:v('name'),city:v('city'),region:v('region'),country:v('country'),latitude:v('latitude')||null,longitude:v('longitude')||null,state:v('state'),featured_radius_km:v('featured_radius_km')||null,details:{address:v('address'),phone:v('phone'),website:v('website'),hours:v('hours'),description:v('description'),business_type:v('business_type'),categories:f.getAll('categories'),services:f.getAll('services'),chassis:v('chassis').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean),engines:v('engines').split(',').map(x=>x.trim().toUpperCase()).filter(Boolean),manufacturers:v('manufacturers').split(',').map(manufacturerId).filter(Boolean),source_urls:v('sources').split('\n').map(x=>x.trim()).filter(Boolean)}};
  const r=await db.rpc('specialist_manage',{target_business:editing,changes,reason:v('reason')});setBusy(false);if(r.error)setMessage(r.error.message);else{setRevision(n=>n+1);setEditing('');setMessage('Business information updated.');}
 }
 async function find(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();const f=new FormData(event.currentTarget);setBusy(true);const r=await db.rpc('specialist_search',{filters:{query:String(f.get('query')||''),limit:40}});setBusy(false);
  if(r.error)setMessage('Business search could not load.');else setLookup(z.array(businessSchema).parse(r.data.businesses));
 }
 async function visibility(id:string,show:boolean,event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();const f=new FormData(event.currentTarget);setBusy(true);const r=await db.rpc('specialist_experience_visibility',{experience:id,show,reason:String(f.get('reason')||'')});setBusy(false);if(r.error)setMessage(r.error.message);else{setRevision(n=>n+1);setMessage('Experience visibility updated.');}
 }
 const state=result.data,businesses=[...new Map([...(state?.businesses||[]),...lookup].map(b=>[b.id,b])).values()],edited=businesses.find(b=>b.id===editing);
 return <div className="page directory-management"><PageIntro eyebrow="MODERATION" title="Directory review desk." description="Review business information, owner experiences, claims and reports." share={false}/>
  {result.loading&&<p role="status">Loading the review queue…</p>}{result.error&&<p role="alert">{result.error} <DocumentLink href="/account">Open account & MFA</DocumentLink></p>}
  {message&&<p role="status" className="directory-notice">{message}</p>}
  {state&&<div className="directory-admin-grid"><section><h2>Pending review · {state.submissions.length}</h2>
   {!state.submissions.length&&<p>No directory submissions are waiting for review.</p>}
   {state.submissions.map(item=><article className="directory-review-card" key={item.id}><h2>{item.kind==='business'?String(item.payload.name||'New business'):item.business_name||'Business contribution'}</h2><p>{item.kind} · {new Date(item.created_at).toLocaleDateString()}</p>
    <dl>{Object.entries(item.payload).filter(([,value])=>value!==''&&value!==null).map(([key,value])=><div key={key}><dt>{key.replaceAll('_',' ')}</dt><dd>{Array.isArray(value)?value.map(v=>typeof v==='object'?JSON.stringify(v):String(v)).join(', '):typeof value==='object'?JSON.stringify(value):String(value)}</dd></div>)}</dl>
    {item.kind==='claim'&&<p>Confirm control through the business’s existing public contact details. Ownership approval does not verify technical capability.</p>}
    <div className="directory-review-actions"><button className="button primary" onClick={()=>setReview({item,decision:'approve'})}>Review & approve</button><button className="button outline" onClick={()=>setReview({item,decision:'reject'})}>Decline</button></div>
   </article>)}
   <details className="directory-review-card"><summary>Merge duplicate listings</summary><p>Choose the record to keep. Owner experiences remain with the kept listing, and the older profile continues to link to it.</p><form className="directory-contribution" onSubmit={merge}><label>Duplicate listing<select name="source" required><option value="">Choose the duplicate</option>{businesses.map(b=><option key={b.id} value={b.id}>{b.name} · {b.city}</option>)}</select></label><label>Keep this listing<select name="destination" required><option value="">Choose the record to keep</option>{businesses.map(b=><option key={b.id} value={b.id}>{b.name} · {b.city}</option>)}</select></label><label>Reason<textarea name="reason" required minLength={10} maxLength={2000}/></label><button className="button outline" disabled={busy}>Merge listings</button></form></details>
   <details className="directory-review-card"><summary>Business information & closures</summary><form className="directory-contribution" onSubmit={find}><label>Find a business<input name="query" required minLength={2} maxLength={100}/></label><button className="button outline" disabled={busy}>Find listings</button></form><label>Listing<select value={editing} onChange={e=>setEditing(e.target.value)}><option value="">Choose a business</option>{businesses.map(b=><option key={b.id} value={b.id}>{b.name} · {b.city}</option>)}</select></label>
   {edited&&<form key={edited.id} className="directory-contribution" onSubmit={edit}><div className="directory-form-grid">
    {(['name','city','region','country','latitude','longitude'] as const).map(key=><label key={key}>{key[0].toUpperCase()+key.slice(1)}<input name={key} required={key==='name'||key==='city'} defaultValue={edited[key]??''} type={key==='latitude'||key==='longitude'?'number':'text'} step="any" maxLength={180}/></label>)}
    {(['address','phone','website','hours'] as const).map(key=><label key={key}>{key[0].toUpperCase()+key.slice(1)}<input name={key} type={key==='website'?'url':'text'} defaultValue={edited.details[key]} maxLength={600}/></label>)}
    <label>Business type<select name="business_type" defaultValue={edited.details.business_type}>{['unknown','independent','dealership','mobile','supplier','salvage'].map(id=><option key={id}>{id}</option>)}</select></label><label>Status<select name="state" defaultValue={edited.state}><option value="published">Open listing</option><option value="closed">Reported closed</option></select></label>
   </div><label>Local featured area (km; blank disables)<input type="number" name="featured_radius_km" min={1} max={200} defaultValue={edited.featured_radius_km??''}/></label><label>Description<textarea name="description" defaultValue={edited.details.description} maxLength={2000}/></label>
   <fieldset><legend>Categories</legend><div className="directory-checks">{Object.entries(specialistCategories).map(([id,label])=><label key={id}><input name="categories" value={id} type="checkbox" defaultChecked={edited.details.categories.includes(id)}/>{label}</label>)}</div></fieldset><fieldset><legend>Services</legend><div className="directory-checks">{Object.entries(specialistServices).map(([id,label])=><label key={id}><input name="services" value={id} type="checkbox" defaultChecked={edited.details.services.includes(id)}/>{label}</label>)}</div></fieldset>
   {(['chassis','engines','manufacturers'] as const).map(key=><label key={key}>{key} (comma separated)<input name={key} defaultValue={edited.details[key].join(', ')} maxLength={600}/></label>)}
   <label>Public information sources (one URL per line)<textarea name="sources" defaultValue={edited.details.source_urls.join('\n')} required maxLength={3000}/></label><label>Source or reason for this change<textarea name="reason" required minLength={10} maxLength={2000}/></label><button className="button primary" disabled={busy}>Save business information</button></form>}
   </details>
   <details className="directory-review-card"><summary>Published & hidden owner experiences</summary><p>Ownership claims do not allow a business to remove feedback. Hide an experience only for a documented policy reason.</p>{state.experiences?.map(e=><article key={e.id}><h3>{e.business_name} · {e.visible?'Published':'Hidden'}</h3><p>{e.body}</p><p>Connection: {e.connection}</p><form className="directory-contribution" onSubmit={event=>void visibility(e.id,!e.visible,event)}><label>Moderation reason<textarea name="reason" required minLength={10} maxLength={2000}/></label><button className="button outline" disabled={busy}>{e.visible?'Hide experience':'Restore experience'}</button></form></article>)}</details>
   {state.history&&<section><h2>Recent moderation</h2>{state.history.map(h=><p key={h.id}>{h.action.replaceAll('_',' ')} · {new Date(h.created_at).toLocaleString()} · {String(h.metadata.reason||'')}</p>)}</section>}
  </section><aside><h2>Directory limits</h2><p>{(state.storage_bytes/1048576).toFixed(2)} MiB of {(state.storage_budget/1048576).toFixed(0)} MiB directory budget</p>{state.provider_usage?.map(p=><p key={p.provider}>{p.provider==='places'?'Business discovery':'Location lookup'}: {p.requests} requests on {p.day}</p>)}<p>Provider responses are cached with expiry. The location service is shared across the site and limited to less than one new request per second.</p><p>Public map listings are possible matches, not confirmed BMW expertise. Record sources for capability claims and preserve first-hand reports.</p><DocumentLink href="/community/specialists">Open the public finder</DocumentLink></aside></div>}
  {review&&state&&<Modal title={review.decision==='approve'?'Approve this contribution':'Decline this contribution'} onClose={()=>setReview(null)}><form className="directory-contribution" onSubmit={decision}>
   {review.item.kind==='business'&&review.decision==='approve'&&<label>Existing business, if this is a duplicate<select name="business"><option value="">Create a new listing</option>{businesses.map(b=><option key={b.id} value={b.id}>{b.name} · {b.city}</option>)}</select></label>}
   {review.item.kind==='report'&&!!review.item.payload.review_id&&review.item.payload.issue==='abuse'&&<p>Approving this abuse report hides the reported review or response. Declining leaves it visible.</p>}<label>Review reason<textarea name="reason" required minLength={10} maxLength={2000}/></label><p>Check public contact and source information before approving business claims. Reports remain private.</p><button className="button primary" disabled={busy}>{busy?'Saving…':review.decision==='approve'?'Approve':'Decline'}</button>
  </form></Modal>}
 </div>;
}
export function MyDirectorySubmissions(){
 const {user,authReady,authRevision}=useApp();
 const result=useKeyedResource([user?.id,authRevision].join(':'),async signal=>{const r=await db.rpc('specialist_my_submissions').abortSignal(signal);if(r.error)throw r.error;return r.data as {id:string;kind:string;state:string;reason:string;created_at:string}[];},{enabled:authReady&&!!user,failureMessage:'Your directory submissions could not load.'});
 return <div className="page"><PageIntro eyebrow="YOUR ACCOUNT" title="Your directory submissions." share={false}/>{!authReady||result.loading?<p role="status">Loading your submissions…</p>:!user?<DocumentLink className="button primary" href="/account">Sign in</DocumentLink>:result.error?<p role="alert">{result.error}</p>:!result.data?.length?<p>You have not submitted a directory contribution yet.</p>:result.data.map(s=><article className="directory-review-card" key={s.id}><h2>{s.kind} · {s.state}</h2><p>{new Date(s.created_at).toLocaleDateString()}</p>{s.reason&&<p>{s.reason}</p>}</article>)}<DocumentLink href="/community/specialists">Find a specialist</DocumentLink></div>;
}

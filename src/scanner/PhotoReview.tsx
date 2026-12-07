'use client';
import { useState } from 'react';
import { db, useApp } from '../components/context';
import { PhotoImage } from '../components/CarPhotos';
import {useKeyedResource} from '../hooks/use-keyed-resource';
type Submission = { id: string; part_id: string; object_path: string; sha256: string; view_label: string; photo_kind:string; consent_revision: string };
export function ScannerPhotoReview() {
  const {authReady,authRevision,user}=useApp();
  const [revision,setRevision]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState('');
  const [notes,setNotes]=useState<Record<string,string>>({}),[checked,setChecked]=useState<Record<string,boolean>>({});
  const queue=useKeyedResource<Submission[]>(JSON.stringify([authRevision,revision]),async signal=>{
    const result=await db.rpc('scanner_photo_review_queue').abortSignal(signal);
    if(result.error)throw result.error;
    return result.data||[];
  },{enabled:authReady&&!!user&&!user.is_anonymous,failureMessage:'Photos could not load. Check your connection and moderator sign-in.'});
  const rows=queue.data||[];
  return <section className="scanner-photo-review"><h2>Contributed part photos</h2><p>Check the exact number, visible features, photo quality and personal details before approving a reference.</p>{queue.loading&&<p role="status">Loading contributed photos…</p>}{queue.error&&<p role="status">{queue.error} <button type="button" onClick={queue.retry}>Retry</button></p>}{error&&<p role="status">{error}</p>}{queue.data&&!rows.length&&<p>No contributed photos waiting for review.</p>}{rows.map(photo=><article className="review-card" key={photo.id}>
    <h3>{photo.part_id}</h3><PhotoImage path={photo.object_path} alt="Part photo submitted for reference review"/>
    <p className="small">Context: {photo.photo_kind} · View: {photo.view_label} · Permission: {photo.consent_revision}</p>
    <a href={'/parts/catalog?part='+encodeURIComponent(photo.part_id)} target="_blank" rel="noopener noreferrer">Compare original catalog record ↗</a>
    <label><input type="checkbox" checked={!!checked[photo.id]} onChange={e=>setChecked(v=>({...v,[photo.id]:e.target.checked}))}/>I checked the part number, visible features and personal details.</label>
    <label>Review evidence<textarea value={notes[photo.id]||''} minLength={10} maxLength={2000} onChange={e=>setNotes(v=>({...v,[photo.id]:e.target.value}))}/></label>
    {(['approved','rejected'] as const).map(decision=><button type="button" className="button outline" key={decision} disabled={!!busy||(notes[photo.id]||'').trim().length<10||(decision==='approved'&&!checked[photo.id])} onClick={async()=>{setBusy(photo.id);setError('');try{const r=await db.rpc('review_observation_photo',{photo:photo.id,decision,reason:notes[photo.id]});if(r.error)throw r.error;setRevision(n=>n+1);}catch{setError('The review could not save. Check your sign-in and try again.');}finally{setBusy('');}}}>{decision==='approved'?'Approve reference':'Reject reference'}</button>)}
  </article>)}</section>;
}

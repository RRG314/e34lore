"use client";
import {useState} from 'react';
import {useApp} from '../lib/app-state';
import {DocumentLink} from '../components/DocumentLink';
import {driverRequest,useDriver} from './progression';
import type {DrivingPreferences} from './preferences';

export function TrackLibrary({snapshot,restore}:{snapshot:()=>DrivingPreferences;restore:(value:unknown)=>boolean}){
 const {user}=useApp(),account=user&&!user.is_anonymous?user.id:'';
 const state=useDriver(account),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 return <details className="driving-track-library"><summary>Saved tracks</summary>
  {!account?<p className="driving-help"><DocumentLink href="/account">Sign in</DocumentLink> to keep named tracks with your account.</p>:<>
   <form onSubmit={async event=>{
    event.preventDefault();if(busy)return;const form=new FormData(event.currentTarget);setBusy(true);setMessage('');
    try{await driverRequest('join');await driverRequest('layout',{slot:Number(form.get('slot')),name:String(form.get('name')),preferences:snapshot()});setMessage('Track saved, including its other pages.');}
    catch(error){setMessage(error instanceof Error?error.message:'Track could not save. The device copy is kept.');}finally{setBusy(false);}
   }}>
    <label>Track name<input name="name" maxLength={50} required/></label>
    <label>Save slot<select name="slot">{[1,2,3].map(n=><option key={n} value={n}>{state.layouts?.find(t=>t.slot===n)?.name||`Track ${n}`}</option>)}</select></label>
    <button disabled={busy}>{busy?'Saving…':'Save track pages'}</button>
   </form>
   {state.layouts?.map(track=><button key={track.slot} disabled={busy} onClick={()=>setMessage(restore(track.layout)?`${track.name} loaded.`:'This saved track could not open. Your current track is kept.')}>Load {track.name}</button>)}
  </>}
  {message&&<p role="status">{message}</p>}
 </details>;
}

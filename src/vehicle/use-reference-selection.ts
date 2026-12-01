"use client";
import {useSyncExternalStore} from 'react';
import type {Vehicle} from '../data/catalog';
import {seriesDefaultVehicle, type Series} from '../series/registry';
import {useApp} from '../lib/app-state';
import {referencesForSeries} from '../digital-twin/public/load-reference';
import {resolveVehicleReference} from './reference-context';

const eventName='e34-reference-selection';
export function referenceSelectionKey(series:Series, vehicle:Vehicle) {
  return 'e34lore.reference.'+series+'.'+JSON.stringify([
    vehicle.model,vehicle.year,vehicle.engine,vehicle.body,vehicle.transmission,vehicle.steering,
  ]);
}
function subscribe(callback:()=>void) {
  window.addEventListener('storage',callback);
  window.addEventListener(eventName,callback);
  return ()=>{window.removeEventListener('storage',callback);window.removeEventListener(eventName,callback);};
}
function read(key:string) {try{return localStorage.getItem(key)||'';}catch{return '';}}
export function rememberReferenceChoice(series:Series,id:string,vehicle?:Vehicle) {
  if(!referencesForSeries(series).some(reference=>reference.id===id))return;
  try {
    const selected=vehicle||JSON.parse(localStorage.getItem(series+'.vehicle.v1')||'null')||seriesDefaultVehicle(series);
    localStorage.setItem(referenceSelectionKey(series,selected),id);
    window.dispatchEvent(new Event(eventName));
  }catch{/* Reference links still work when browser storage is unavailable. */}
}
export function useReferenceSelection(explicit?:string) {
  const {series,vehicle}=useApp();
  const key=referenceSelectionKey(series,vehicle);
  const saved=useSyncExternalStore(subscribe,()=>read(key),()=> '');
  const references=referencesForSeries(series);
  const preferred=explicit||(references.some(reference=>reference.id===saved)?saved:undefined);
  return {...resolveVehicleReference(references,vehicle,preferred),key};
}

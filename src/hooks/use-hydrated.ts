"use client";
import {useSyncExternalStore} from 'react';

const subscribe=()=>()=>{};
const clientSnapshot=()=>true;
const serverSnapshot=()=>false;

/** Keep the first browser render consistent with server-rendered content. */
export function useHydrated(){
  return useSyncExternalStore(subscribe,clientSnapshot,serverSnapshot);
}

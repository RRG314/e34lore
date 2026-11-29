"use client";
import {useEffect,useRef,useState,type RefObject} from 'react';
import type {ReferenceRenderer} from './renderer';
import type {CameraMode,CameraMove} from '../../graphics/camera-navigation';

type Props={renderer:RefObject<ReferenceRenderer|null>;ready:boolean;cabin:boolean};
const moves:readonly [CameraMove,string][]=[['forward','Forward'],['back','Back'],['left','Left'],['right','Right'],['up','Up'],['down','Down']];

export function CameraControls({renderer,ready,cabin}:Props){
 const [choice,setChoice]=useState<CameraMode|null>(null);
 const mode=choice??(cabin?'look':'orbit');
 useEffect(()=>{renderer.current?.setCameraMode(mode);},[renderer,mode,ready]);
 return <div className="camera-navigation" aria-label="Camera controls">
  <div className="camera-navigation-modes" role="group" aria-label="Camera movement">
   {([['orbit','Orbit'],['pan','Move'],['look','Look']] as const).map(([id,label])=>
    <button type="button" key={id} disabled={!ready} aria-pressed={mode===id} onClick={()=>setChoice(id)}>{label}</button>)}
   <button type="button" disabled={!ready} onClick={()=>renderer.current?.fit()}>Fit view</button>
  </div>
  {mode!=='orbit'&&<div className="camera-navigation-moves" role="group" aria-label="Move camera">
   {moves.map(([direction,label])=><MoveButton key={direction} direction={direction} label={label} renderer={renderer} disabled={!ready}/>)}
  </div>}
  <span className="camera-navigation-help">{mode==='orbit'?'Drag to orbit · right-drag or two fingers to move · scroll or pinch to zoom':mode==='pan'?'Drag to move · Forward and Back move through the car':
   'Drag to look · scroll or pinch to move · hold a direction to travel'}</span>
 </div>;
}

function MoveButton({renderer,direction,label,disabled}:{renderer:Props['renderer'];direction:CameraMove;label:string;disabled:boolean}){
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null),held=useRef(false);
 function stop(){if(timer.current)clearTimeout(timer.current);timer.current=null;renderer.current?.moveCamera(direction,false);}
 useEffect(()=>{
  const cancel=()=>{held.current=true;if(timer.current)clearTimeout(timer.current);timer.current=null;renderer.current?.moveCamera(direction,false);};
  const visibility=()=>{if(document.hidden)cancel();};
  window.addEventListener('blur',cancel);document.addEventListener('visibilitychange',visibility);
  return()=>{cancel();window.removeEventListener('blur',cancel);document.removeEventListener('visibilitychange',visibility);};
 },[renderer,direction,disabled]);
 return <button type="button" disabled={disabled} aria-label={'Move camera '+label.toLowerCase()}
  onPointerDown={event=>{if(event.button!==0)return;event.currentTarget.setPointerCapture(event.pointerId);held.current=false;timer.current=setTimeout(()=>{timer.current=null;held.current=true;renderer.current?.moveCamera(direction,true);},180);}}
  onPointerUp={stop} onLostPointerCapture={stop} onPointerCancel={()=>{held.current=true;stop();}} onBlur={stop}
  onClick={()=>{if(!held.current)renderer.current?.stepCamera(direction);held.current=false;}}>{label}</button>;
}

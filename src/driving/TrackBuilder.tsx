"use client";
import {useState} from 'react';
import type {ReactNode} from 'react';
import {Copy,RotateCw,Trash2,Undo2,Move,Flag} from 'lucide-react';
import {CourseArt,PropArt} from './CourseArt';
import {courseNames,type CourseKind} from './course';
import {rampNames,rampTypes,type RampSetup} from './ramps';
import {roadKinds,type WorldPiece,type TrackPage} from './track-world';
import type {ObstacleKind} from './physics';

export const pieceNames:Record<WorldPiece['kind'],string>={cone:'Traffic cone',barrier:'Concrete barrier',barrel:'Traffic barrel',tires:'Tire stack',gate:'Parking gate',ramp:'Ramp',cabinet:'Tool cabinet','road-straight':'Straight road','road-left':'Left corner','road-right':'Right corner','road-start':'Start / finish'};
export function TrackBuilder({ready,pageName,page,pieces,selected,unlocked,nextName,onAdd,onArrange,onSelect,onStart,onRotate,onCopy,onRemove,onClear,onPreset,onUndo,canUndo,onOptions,onRamp,onConnect,children}:{
 ready:boolean;pageName:string;page:TrackPage;pieces:WorldPiece[];selected:string;unlocked:Set<ObstacleKind>;nextName:string;
 onAdd:(kind:WorldPiece['kind'],ramp?:RampSetup)=>void;onArrange:()=>void;onSelect:(id:string)=>void;onRotate:(delta:number)=>void;onCopy:()=>void;onRemove:()=>void;onClear:()=>void;
 onPreset:(kind:CourseKind)=>void;onUndo:()=>void;canUndo:boolean;onOptions:(patch:Partial<Pick<TrackPage,'road'|'snap'>>)=>void;onRamp:(patch:Partial<RampSetup>)=>void;onConnect:()=>void;
 children?:ReactNode;
 onStart:()=>void;
}){
 const [palette,setPalette]=useState<'roads'|'ramps'|'props'>('roads');
 const piece=pieces.find(p=>p.id===selected),full=pieces.length>=24;
 return <div className="driving-track-builder">
  <div className="driving-track-title"><div><strong>{pageName}</strong><small>Track pieces stay on this page.</small></div><span>{pieces.length} pieces</span></div>
  <div className="driving-course-presets">{(['jump','slalom','drift'] as const).map(kind=><button key={kind} disabled={!ready} onClick={()=>onPreset(kind)}><CourseArt kind={kind}/><span>{courseNames[kind]}</span></button>)}</div>
  {!!nextName&&<button className="driving-page-jump" disabled={!ready} onClick={onConnect}><Flag size={17}/><span>Build a jump to {nextName}<small>Places a take-off here and a landing there.</small></span></button>}
  <div className="driving-row"><button disabled={!ready||!pieces.length} onClick={onArrange}><Move size={15}/>Arrange pieces</button>{canUndo&&<button onClick={onUndo}><Undo2 size={15}/>Undo</button>}</div>
  <div className="driving-piece-tabs" role="group" aria-label="Track pieces">{(['roads','ramps','props'] as const).map(tab=><button key={tab} aria-pressed={palette===tab} onClick={()=>setPalette(tab)}>{tab==='roads'?'Road':tab==='ramps'?'Ramps':'Props'}</button>)}</div>
  <div className="driving-prop-grid">
   {palette==='roads'&&roadKinds.map(kind=><button key={kind} disabled={!ready||full} onClick={()=>onAdd(kind)}><RoadArt kind={kind}/><span>{pieceNames[kind]}</span></button>)}
   {palette==='ramps'&&rampTypes.map(type=><button key={type} disabled={!ready||full} onClick={()=>onAdd('ramp',{type,angle:type==='landing'?18:type==='kicker'?30:22})}><PropArt kind="ramp" rampType={type}/><span>{rampNames[type]}</span></button>)}
   {palette==='props'&&[...unlocked].filter(kind=>kind!=='ramp').map(kind=><button key={kind} disabled={!ready||full} onClick={()=>onAdd(kind)}><PropArt kind={kind}/><span>{pieceNames[kind]}</span></button>)}
  </div>
  <label className="driving-snap"><input type="checkbox" checked={page.snap} onChange={e=>onOptions({snap:e.target.checked})}/>Snap pieces together</label>
  {!!pieces.length&&<section className="driving-piece-inspector" aria-label="Selected track piece">
   <label>Selected piece<select value={selected} onChange={e=>onSelect(e.target.value)}><option value="">Choose a piece</option>{pieces.map((p,i)=><option key={p.id} value={p.id}>{p.ramp?rampNames[p.ramp.type]:pieceNames[p.kind]} {i+1}</option>)}</select></label>
   <button disabled={!piece} onClick={onStart}>Start here</button>
   <div className="driving-row"><button disabled={!piece} onClick={()=>onRotate(-Math.PI/12)} aria-label="Rotate piece left 15 degrees"><RotateCw size={15} style={{transform:'scaleX(-1)'}}/>−15°</button><button disabled={!piece} onClick={()=>onRotate(Math.PI/12)} aria-label="Rotate piece right 15 degrees"><RotateCw size={15}/>+15°</button><button disabled={!piece||full} onClick={onCopy}><Copy size={15}/>Copy</button><button disabled={!piece} onClick={onRemove}><Trash2 size={15}/>Remove</button></div>
   {piece?.kind==='ramp'&&<><label>Ramp type<select value={piece.ramp?.type||'straight'} onChange={e=>onRamp({type:e.target.value as RampSetup['type']})}>{rampTypes.map(type=><option key={type} value={type}>{rampNames[type]}</option>)}</select></label><label>Launch angle <output>{Math.round(piece.ramp?.angle||18)}°</output><input aria-label="Ramp angle" type="range" min={8} max={35} step={1} value={piece.ramp?.angle||18} onChange={e=>onRamp({angle:Number(e.target.value)})}/></label><label>Length <output>{(piece.ramp?.length||5.6).toFixed(1)} m</output><input aria-label="Ramp length" type="range" min={4} max={12} step={.2} value={piece.ramp?.length||5.6} onChange={e=>onRamp({length:Number(e.target.value)})}/></label><p className="driving-help">In the air, hold Handbrake: steer to roll, accelerate or brake to pitch.</p></>}
  </section>}
  <details><summary>Page-wide road</summary><label>Road overlay<select value={page.road} onChange={e=>onOptions({road:e.target.value as TrackPage['road']})}><option value="none">Use my road pieces</option><option value="oval">Oval</option><option value="circuit">Club circuit</option></select></label></details>
  {children}
  <div className="driving-track-footer"><small>Saved automatically on this device.</small><button disabled={!pieces.length&&page.road==='none'} onClick={onClear}>Clear this page</button></div>
 </div>;
}
function RoadArt({kind}:{kind:WorldPiece['kind']}){
 const d=kind==='road-left'?'M53 49V34Q53 19 38 19H14':kind==='road-right'?'M27 49V34Q27 19 42 19H66':'M40 50V2';
 return <svg viewBox="0 0 80 52" aria-hidden="true"><path d={d} fill="none" stroke="#e8e9df" strokeWidth="27"/><path d={d} fill="none" stroke="#ba5949" strokeWidth="25" strokeDasharray="5 5"/><path d={d} fill="none" stroke="#3a4742" strokeWidth="21"/>{kind==='road-start'?<path d="M29 24H51" stroke="#f6f2e5" strokeWidth="6" strokeDasharray="3 3"/>:<path d={d} fill="none" stroke="#e9e7d9" strokeWidth="1" strokeDasharray="4 5"/>}</svg>;
}

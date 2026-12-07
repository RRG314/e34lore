import { z } from 'zod';
import { drivingPageIndex, type PageRoute } from './page-travel';
import type { Series } from '../series/registry';
import { rampSetupSchema,rampDimensions } from './ramps';

export const roadKinds = ['road-straight', 'road-left', 'road-right', 'road-start'] as const;
export type RoadKind = typeof roadKinds[number];
export const pieceKinds = ['cone','barrier','barrel','tires','gate','ramp','cabinet',...roadKinds] as const;
const piece = z.object({
 id:z.string().regex(/^[a-zA-Z0-9-]{1,50}$/).refine(id=>!id.startsWith('course-')),
 kind:z.enum(pieceKinds), x:z.number().min(-256).max(256), y:z.number().min(0).max(4096),
 angle:z.number().min(-Math.PI).max(Math.PI), ramp:rampSetupSchema.optional(),
 anchor:z.enum(['left','right']).optional(),
}).strict().refine(p=>!p.ramp||p.kind==='ramp');
export const trackPageSchema=z.object({
 key:z.string().regex(/^(?:(?:e30|e34|e36):[0-5]|site:0)(?::[a-f0-9]{8})?$/),
 road:z.enum(['none','oval','circuit']).default('none'),
 snap:z.boolean().default(true), pieces:z.array(piece).max(24),
}).strict().refine(p=>new Set(p.pieces.map(o=>o.id)).size===p.pieces.length)
 .refine(p=>p.pieces.filter(o=>!isRoad(o.kind)).length<=16);
export const trackPagesSchema=z.array(trackPageSchema).max(65)
 .refine(p=>new Set(p.map(page=>page.key)).size===p.length)
 .refine(p=>p.reduce((n,page)=>n+page.pieces.length,0)<=64)
 .refine(p=>JSON.stringify(p).length<=9500);
export type TrackPage=z.infer<typeof trackPageSchema>;
export type TrackPiece=z.infer<typeof piece>;
export type WorldPiece=Omit<TrackPiece,'x'|'y'>&{x:number;y:number};
export function isRoad(kind:string):kind is RoadKind{return (roadKinds as readonly string[]).includes(kind);}
export function trackPageKey(route:PageRoute,series:Series){
 const index=drivingPageIndex(route);if(index<0)return null;
 const path='/'+route.path.join('/');let hash=2166136261;
 for(let i=0;i<path.length;i++)hash=Math.imul(hash^path.charCodeAt(i),16777619)>>>0;
 return `${route.platformHome?'site':series}:${index}:${hash.toString(16).padStart(8,'0')}`;
}
export const emptyTrackPage=(key:string):TrackPage=>({key,road:'none',snap:true,pieces:[]});
const round=(n:number)=>Math.round(n*10000)/10000;
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
/** Coordinates follow the document, never its current scroll position. */
export function storePiece(o:WorldPiece,width:number,height:number):TrackPiece{
 const origin=o.anchor==='left'?-width/2:o.anchor==='right'?width/2:0;
 return {...o,x:round(o.x-origin),y:round(Math.max(0,o.y+height/2)),angle:angle(o.angle)};
}
export function placePiece(o:TrackPiece,width:number,height:number):WorldPiece{
 const origin=o.anchor==='left'?-width/2:o.anchor==='right'?width/2:0;
 return {...o,x:o.x+origin,y:o.y-height/2};
}
export function replaceTrackPage(pages:TrackPage[],page:TrackPage){
 const next=[...pages.filter(p=>p.key!==page.key&&(p.pieces.length||p.road!=='none')),page];
 return trackPagesSchema.parse(next);
}
export function roadPorts(p:Pick<WorldPiece,'kind'|'x'|'y'|'angle'>){
 const turn=p.kind==='road-left'?-1:p.kind==='road-right'?1:0;
 const local=turn?[{x:0,y:4,heading:Math.PI/2},{x:turn*4,y:0,heading:turn>0?0:Math.PI}]
  :[{x:0,y:4,heading:Math.PI/2},{x:0,y:-4,heading:-Math.PI/2}];
 const cs=Math.cos(p.angle),sn=Math.sin(p.angle);
 return local.map(o=>({x:p.x+o.x*cs-o.y*sn,y:p.y+o.x*sn+o.y*cs,heading:angle(o.heading+p.angle)}));
}
export function piecePorts(p:WorldPiece){
 if(isRoad(p.kind))return roadPorts(p);
 if(p.kind!=='ramp')return[];
 const direction=p.ramp?.type==='landing'?-1:1,y=rampDimensions(p.ramp).halfLength*direction;
 return[{x:p.x-Math.sin(p.angle)*y,y:p.y+Math.cos(p.angle)*y,heading:angle(p.angle+direction*Math.PI/2)}];
}
export function connectedPiece(moving:WorldPiece,selected:WorldPiece){
 const own=piecePorts({...moving,x:0,y:0,angle:0})[0],target=piecePorts(selected).at(-1);
 if(!own||!target)return null;
 const rotated={...moving,x:0,y:0,angle:angle(target.heading+Math.PI-own.heading)};
 const entry=piecePorts(rotated)[0];
 return {...rotated,x:target.x-entry.x,y:target.y-entry.y};
}
export function snapPiece(moving:WorldPiece,others:WorldPiece[],grid=.5):WorldPiece{
 let best:{piece:WorldPiece;distance:number}|null=null;
 for(const [index,own] of piecePorts(moving).entries())for(const other of others){
  if(other.id===moving.id)continue;
  for(const target of piecePorts(other)){
   const distance=Math.hypot(own.x-target.x,own.y-target.y);
   if(distance>1.4||(best&&distance>=best.distance))continue;
   const rotation=angle(target.heading+Math.PI-own.heading);
   const rotated={...moving,angle:angle(moving.angle+rotation)};
   const match=piecePorts(rotated)[index];
   best={distance,piece:{...rotated,x:rotated.x+target.x-match.x,y:rotated.y+target.y-match.y}};
  }
 }
 if(best)return best.piece;
 if(moving.kind==='barrier')for(const other of others){
  if(other.id===moving.id||other.kind!=='barrier')continue;
  for(const end of [-1,1]){
   const x=other.x+Math.cos(other.angle)*3.82*end,y=other.y+Math.sin(other.angle)*3.82*end;
   const distance=Math.hypot(x-moving.x,y-moving.y);
   if(distance<1.2&&(!best||distance<best.distance))best={distance,piece:{...moving,x,y,angle:other.angle}};
  }
 }
 return best?.piece||{...moving,x:Math.round(moving.x/grid)*grid,y:Math.round(moving.y/grid)*grid};
}

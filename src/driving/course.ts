import type { Obstacle, ObstacleKind } from "./physics";
import {storePiece,type TrackPage,type WorldPiece} from './track-world';
import type {RampSetup} from './ramps';
export type CourseKind = "jump" | "slalom" | "drift";
export const courseNames: Record<CourseKind, string> = { jump: "Jump line", slalom: "Slalom", drift: "Drift pad" };
export function createPageJump(from:TrackPage,to:TrackPage,width:number,height:number,y:number){
 const prefix=`jump-${from.key.replaceAll(':','-')}-${to.key.replaceAll(':','-')}-`;
 const sourceX=width/2-4.8,targetX=-width/2+Math.min(13,width-5),length=Math.min(10,width-5);
 const piece=(id:string,kind:WorldPiece['kind'],x:number,anchor:'left'|'right',ramp?:RampSetup)=>storePiece({id:prefix+id,kind,x,y,angle:Math.PI/2,anchor,...(ramp?{ramp}:{})},width,height);
 return {
  source:{...from,pieces:[...from.pieces.filter(p=>!p.id.startsWith(prefix)),piece('out','ramp',sourceX,'right',{type:'straight',angle:25}),piece('road-out','road-start',sourceX-6.8,'right')]},
  target:{...to,pieces:[...to.pieces.filter(p=>!p.id.startsWith(prefix)),piece('in','ramp',targetX,'left',{type:'landing',angle:Math.atan2(5.6*Math.tan(25*Math.PI/180),length)*180/Math.PI,length}),piece('road-in','road-straight',targetX+length/2+4,'left')]},
  start:{x:Math.max(-width/2+2.5,sourceX-11),y,yaw:0},
 };
}
/** A starting layout in the current viewport. Users can move each piece afterwards. */
export function createCourse(kind: CourseKind, width: number, height: number, offset: number) {
  const objects: Obstacle[] = [];
  const add = (type: ObstacleKind, x: number, y: number, angle = 0) => objects.push({
    id: `layout-${kind}-${objects.length}`, kind: type, x, y: offset + y, angle, vx: 0, vy: 0,
  });
  const half = Math.max(6, height / 2), side = Math.min(width / 2 - 2.5, 5.5);
  if (kind === "jump") {
    add("ramp", 0, 0, Math.PI);
    for (const x of [-2.3, 2.3]) {
      add("barrel", x, -4.5);
      add("cone", x, Math.min(half - 2, 7));
    }
    if (side > 3.5) for (const x of [-side, side]) add("barrier", x, 0, Math.PI / 2);
  } else if (kind === "slalom") {
    for (let i = 0; i < 5; i++) add("cone", (i % 2 ? 1 : -1) * Math.min(2.5, side * 0.6), (i - 2) * Math.min(4, (half - 3) / 2));
    for (const x of [-side, side]) add("barrel", x, -half + 2);
  } else {
    const rx = Math.max(3.5, side), ry = Math.min(half - 3, 6.5);
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      add("cone", Math.cos(angle) * rx, Math.sin(angle) * ry);
    }
    add("tires", 0, 0);
  }
  return { objects, start: { x: 0, y: offset + (kind === "jump" ? -half + 3.5 : half - 3.5), yaw: kind === "jump" ? Math.PI / 2 : -Math.PI / 2 } };
}

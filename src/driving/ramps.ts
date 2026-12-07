import { z } from 'zod';
export const rampTypes=['straight','kicker','bank-left','bank-right','landing'] as const;
export const rampSetupSchema=z.object({type:z.enum(rampTypes),angle:z.number().min(8).max(35),length:z.number().min(4).max(12).optional()}).strict();
export type RampSetup=z.infer<typeof rampSetupSchema>;
export const rampNames:Record<RampSetup['type'],string>={straight:'Straight ramp',kicker:'Kicker ramp','bank-left':'Left roll ramp','bank-right':'Right roll ramp',landing:'Landing ramp'};
/** Shared dimensions for the collision surface, road-wheel contacts and rendered ramp. */
export const jumpRamp = { halfWidth: 1.5, halfLength: 2.8, rise: 0.85 } as const;
export const rampGrade = jumpRamp.rise / (jumpRamp.halfLength * 2);
export function rampDimensions(setup?:RampSetup){return{halfWidth:jumpRamp.halfWidth,halfLength:(setup?.length||5.6)/2};}
export function rampLocal(x: number, y: number, ramp: { x: number; y: number; angle: number }) {
  const cs = Math.cos(ramp.angle), sn = Math.sin(ramp.angle), dx = x - ramp.x, dy = y - ramp.y;
  return { x: dx * cs + dy * sn, y: -dx * sn + dy * cs };
}
export function rampHeight(y: number,setup?:RampSetup,x=0,tangent=false) {
  if(!setup)return Math.max(0,Math.min(jumpRamp.rise,(jumpRamp.halfLength-y)*rampGrade));
  const {halfLength}=rampDimensions(setup),length=halfLength*2;
  let t=(halfLength-y)/length;
  if(!tangent)t=Math.max(0,Math.min(1,t));
  const grade=Math.tan(setup.angle*Math.PI/180);
  if(setup.type==='landing')return Math.max(0,(1-t)*length*grade);
  if(setup.type==='kicker')return Math.max(0,(t>1?2*t-1:t*t)*length*grade/2);
  const bank=setup.type==='bank-left'?-1:setup.type==='bank-right'?1:0;
  return Math.max(0,t*length*grade+bank*Math.max(-jumpRamp.halfWidth,Math.min(jumpRamp.halfWidth,x))*.5*Math.min(1,Math.max(0,t)));
}

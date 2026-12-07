import type {WiringRoute} from './wiring-routes';
import circuits from '../series/e36-compact-circuits.json';
import {e36CompactId} from '../series/e36-compact';
const fuse:[number,number,number]=[.83,.75,-.64],dash:[number,number,number]=[.60,.72,-.54];
const route=(id:string,name:string,points:WiringRoute['points'],source:keyof typeof circuits,radius=.009,location='Behind the fitted trim and supports. Route bends and clip positions are reference geometry; use the circuit for pins and wire colours.'):WiringRoute=>({id,name,points,radius,location,sources:[circuits[source]]});
export const compactWiringReference={
 id:e36CompactId,revisions:[10,9,8,7,6,4,3,2,1] as const,name:'1995 318ti Compact · M42',
 coverage:'Compact body and M42 circuit references. Bundle bends, heights and sleeve sizes are illustrative; connector pins and wire colours come from the linked diagrams.',
 routes:[
  route('front-body','Front body and headlamp harness',[fuse,[1.05,.65,-.67],[1.6,.57,-.64],[1.93,.58,-.54],[1.99,.55,0],[1.93,.58,.54]],'headlamps',.014),
  route('dashboard','Dashboard cross-car harness',[fuse,dash,[.53,.76,-.34],[.53,.76,0],[.53,.76,.34],[.62,.68,.60]],'windows',.015),
  route('left-floor','Left floor and rear-body loom',[dash,[.49,.36,-.67],[-.3,.31,-.67],[-.9,.32,-.67],[-1.39,.51,-.68],[-1.92,.62,-.63]],'lights',.012),
  route('right-floor','Right floor and rear-body loom',[[.62,.68,.60],[.48,.36,.67],[-.3,.31,.67],[-.9,.32,.67],[-1.39,.51,.68],[-1.92,.62,.63]],'doors',.012),
  route('rear-lamps','Rear body lamp branches',[[-1.92,.62,-.63],[-1.98,.64,-.53],[-1.98,.64,0],[-1.98,.64,.53],[-1.92,.62,.63]],'lights'),
  route('battery-positive','Engine-bay battery positive cable',[[1.048,.824,.580],[1.04,.79,.61],[.94,.72,.60],[.81,.58,.12],[.84,.41,-.14]],'start',.010),
  route('battery-negative','Battery negative-to-body lead',[[.882,.824,.580],[.86,.79,.63],[.84,.73,.64]],'power',.008),
  route('engine-main','M42 engine-control harness',[[.801,.82,.56],[.84,.76,.40],[.88,.69,.20],[1.02,.68,.02],[1.30,.69,-.02]],'ignition',.014),
  route('coil-primary','M42 four-outlet coil primary connector',[[.82,.79,.31],[.84,.76,.34],[.99,.68,.34],[1.03,.67,.326]],'ignition',.005),
  route('starter','M42 starter control branch',[[.88,.69,.20],[.85,.56,.02],[.84,.41,-.14]],'start',.005),
  route('alternator','M42 alternator charging branch',[[.84,.41,-.14],[1.05,.43,-.12],[1.23,.50,-.10]],'power',.008),
  route('heater','Compact heater and blower branch',[[.53,.76,0],[.65,.75,.21],[.73,.72,.22],[.80,.84,.11]],'blower',.007),
  route('console','Console switches and instruments',[[.53,.76,0],[.40,.70,0],[.24,.45,.04],[-.05,.39,.05]],'windows',.007),
  route('fuel-pump','Fuel-pump and sender branch',[[-.9,.32,-.67],[-.88,.40,-.35],[-.76,.42,.25]],'fuel',.006),
  route('hatch','Hatch flexible loom and rear window branch',[[-1.39,.51,-.68],[-1.32,.94,-.59],[-1.23,1.28,-.52],[-1.31,1.27,-.55],[-1.71,1.05,-.56],[-1.97,.82,-.36]],'doors',.008,'Through the left upper body-to-hatch boot, then inside the hatch. Shown with the hatch closed.'),
  route('rear-defogger','Hatch heated-window connections',[[-1.71,1.05,-.56],[-1.62,1.11,-.56],[-1.58,1.12,.56]],'defog',.005),
  route('luggage-light','Luggage and number-plate lamp branch',[[-1.92,.62,-.63],[-1.83,.75,-.56],[-1.97,.82,-.36],[-2.01,.74,0]],'luggage',.006),
  ...([-1,1] as const).map(s=>route('door-'+(s<0?'left':'right'),(s<0?'Left':'Right')+' door loom',[[.66,.56,s*.62],[.79,.58,s*.75],[.68,.52,s*.78],[.21,.51,s*.77],[-.35,.56,s*.76]],'doors',.009,'Through the A-pillar boot to the window mechanism and latch. Shown with the door closed.')),
  ...([-1,1] as const).flatMap(s=>(['front','rear'] as const).map(axle=>route('abs-'+axle+'-'+(s<0?'left':'right'),(s<0?'Left':'Right')+' '+axle+' wheel-speed lead',axle==='front'?[[1.05,.65,s*.65],[1.28,.50,s*.57],[1.37,.36,s*.65]]:[[-.9,.32,s*.67],[-1.03,.29,s*.59],[-1.23,.30,s*.62],[-1.35,.35,s*.65]],'abs',.0033))),
  ...Array.from({length:4},(_,i)=>{const x=1.1565-i*.091;return route('injector-'+(i+1),'M42 injector '+(i+1)+' branch',[[.88,.69,.20],[.94,.69,.025],[x,.69,.025],[x,.680,.018]],'injector',.0038);}),
 ],
};

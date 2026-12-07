import type { FuseRow } from '../components/FuseBoxDrawing';
import type { FusePanelDrawing } from '../data/fuse-panel-layouts';
import { e36ElectricalManual } from './e36-manual';
import type {ServiceLocation} from '../data/quick-reference';
import {e36ServiceSources} from '../servicing/e36-maintenance-specs';
import {e36RoutineSources} from '../servicing/e36-routine-specs';

const page = (number: number) => e36ElectricalManual.url + '#page=' + number;
const sequence = (first: number, last: number) => Array.from({length:last-first+1},(_,i)=>first+i);

const fluid=(id:string)=>({href:'/quick-reference/fluids#'+id,label:'Fluid specifications'});
const guide=(id:string)=>({href:'/guides/'+id,label:'Service walkthrough'});
export const e36ServiceLocations:ServiceLocation[]=[
  {id:'oil',title:'Engine oil filler',group:'Engine bay',x:58,y:23,location:'On the M50TU cam cover.',detail:'Use the dipstick to check the settled oil level on level ground. Keep the filler opening clean and restore the cap before starting.',source:'BMW · M50 engine-oil service',links:[fluid('engine-oil'),guide('e36-engine-oil'),{href:e36ServiceSources.oil.href,label:'Factory oil-service procedure'}]},
  {id:'coolant',title:'Coolant expansion tank',group:'Engine bay',x:70,y:15,location:'Alongside the radiator at the front of the reference engine bay.',detail:'Open only when fully cold. Follow the installed tank’s level mark and the matching vent and bleeding procedure.',source:'BMW · 1995 M50TU cooling-system service',links:[fluid('cooling-system'),guide('e36-coolant-service'),{href:e36ServiceSources.coolant.href,label:'Factory filling and bleeding procedure'}]},
  {id:'brake',title:'Brake and clutch fluid reservoir',group:'Engine bay',x:32,y:32,location:'On the brake master cylinder at the left rear of the left-hand-drive engine bay.',detail:'Check through the reservoir before opening it. A falling level needs a leak and pad-wear check. The clutch feed must remain covered with fluid during bleeding.',source:'BMW · 1995 325is brake and clutch hydraulics',links:[fluid('brake-fluid'),guide('e36-brake-fluid'),guide('e36-clutch-bleeding'),{href:e36RoutineSources.brakes.href,label:'Factory brake-bleeding procedure'}]},
  {id:'steering',title:'Power-steering reservoir',group:'Engine bay',x:29,y:24,location:'Round hydraulic-fluid reservoir on the intake side of the M50TU.',detail:'Identify the cap marking and fluid before topping up. Use the dipstick under the correct hot or cold temperature condition; do not mix ATF and CHF.',source:'BMW · 32 13 006 power-steering bleeding',links:[fluid('steering-fluid'),guide('e36-power-steering-bleed'),{href:e36RoutineSources.steeringFinish.href,label:'Factory level and bleeding instructions'}]},
  {id:'washer',title:'Windshield-washer reservoir',group:'Engine bay',x:70,y:20,location:'At the right front of the reference engine bay.',detail:'Use windshield-washer mixture for the expected temperature. Equipment with headlight washers can use a different reservoir and pump arrangement.',source:'BMW · 1995 E36 washer-system reference',links:[fluid('washer-fluid'),{href:'/electrical?q=6160.1',label:'Wiper and washer diagrams'}]},
  {id:'front',title:'Front fuse and relay box',group:'Engine bay',x:26,y:34,location:'At the left rear of the reference engine bay.',detail:'The 1995 chart shows F1–F46 here. F47 and F48 belong to the separate left under-dash relay panel. Match the wiring edition and installed cover.',source:'BMW 1995 E36 ETM · 0670.0-00 and 0670.1',links:[{href:'/quick-reference/fuses',label:'Fuse layout and circuit search'},{href:page(21),label:'Factory front-box layout · 0670.0-00'}]},
  {id:'battery-rear',title:'Battery',group:'Cabin & luggage',x:70,y:85,location:'Under the right-side trunk cover in the reference coupe.',detail:'Keep the battery hold-down, vent tube and positive-terminal cover fitted. Do not place tools across the terminals. Different engines and bodies can use another battery location.',source:'BMW · 1995 E36 electrical component locations',links:[guide('e36-battery-inspection'),{href:'/electrical?q=1240.0',label:'Starting and battery circuits'},{href:e36ElectricalManual.url,label:'1995 electrical manual'}]},
  {id:'tires',title:'Wheels and tire-pressure placard',group:'Cabin & luggage',x:29,y:46,location:'Read the vehicle’s tire-pressure label for its fitted tire size and load.',detail:'The reference model shows 7J×15 ET47 wheels and 205/60 R15 tires. A wheel’s appearance does not establish its pressure, load rating or approval for the car. Set pressures cold using the actual placard.',source:'BMW · wheel and tire service information',links:[guide('e36-tire-check'),guide('e36-wheel-removal'),{href:e36RoutineSources.wheels.href,label:'Factory M12 wheel-bolt specification'}]},
  {id:'gearbox',title:'Manual gearbox filler and drain',group:'Underbody',x:50,y:47,location:'On the Getrag S5D 250G case behind the engine.',detail:'Read the gearbox identification and lubricant label. Open the filler before draining and use the lower filler edge on a level car for the final level.',source:'BMW · S5D 250G oil-change procedure',links:[fluid('transmission-fluid'),guide('e36-gearbox-oil'),{href:e36ServiceSources.gearbox.href,label:'Factory gearbox oil change'}]},
  {id:'center-support',title:'Driveshaft centre support',group:'Underbody',x:50,y:62,location:'Around the two-piece propeller shaft in the transmission tunnel.',detail:'The bearing, rubber support, shields and mounting hardware are separate components. Keep shaft phasing and the production-specific preload procedure when removing them.',source:'BMW · propeller-shaft centre-bearing procedure',links:[guide('e36-center-bearing'),{href:'/repairs/e36-flex-disc',label:'Flex-disc replacement'}]},
  {id:'differential',title:'Rear differential filler and drain',group:'Underbody',x:50,y:77,location:'In the rear axle carrier between the half shafts.',detail:'Identify open or limited-slip equipment and the plug-seal design. A driver size alone does not establish the correct plug torque.',source:'BMW · 00 11 259 differential oil change',links:[fluid('differential-fluid'),guide('e36-differential-oil'),{href:e36ServiceSources.differential.href,label:'Factory differential oil change'}]},
];

export const e36FuseDrawing: FusePanelDrawing = {
  label:'1995 E36 · front power distribution box · 0670.0-00',
  figure:page(21), chart:page(25), width:1040, height:620,
  banks:[
    {numbers:sequence(1,10),x:13,y:4,width:29},
    {numbers:sequence(11,20),x:13,y:16,width:29},
    {numbers:sequence(21,30),x:66,y:85,width:30},
    {numbers:sequence(31,46).reverse(),x:2,y:16,width:9,vertical:true},
  ],
  modules:[
    ['K6301 · Fuel pump',55,9,12,16],['K6300 · DME',69,9,12,16],['K6307 · Start identification / Canadian wiper variant',83,9,13,16],
    ['K2 · Horn',13,33,12,17],['K47 · Front fog lights',27,33,12,17],['K48 · Low beam',41,33,12,17],
    ['K46 · High beam',55,33,12,17],['K16 · Hazards',69,33,12,17],['K4 · Blower',83,33,13,17],
    ['K13 · Rear defogger',13,59,12,17],['K10 · ABS',27,59,12,17],['K75 · ABS pump',41,59,12,17],
    ['K22 · High-speed fan',55,59,12,17],['K19 · A/C compressor',69,59,12,17],['K21 · Normal-speed fan',83,59,13,17],
  ],
};

type Circuit = {section:string;title:string;fuses:number[]};
// BMW ETM 0670.1-00 through -05: a circuit may share several fuse supplies.
export const e36FuseCircuits: readonly Circuit[] = [
  {section:'1210.13',title:'M50 DME M3.3.1',fuses:[16,18,28]},
  {section:'1210.10',title:'M50 MS40 engine-management variant',fuses:[16,18,28,39]},
  {section:'1240.0',title:'Starting',fuses:[27,28]},
  {section:'2460.2 / 2460.4',title:'Automatic transmission only',fuses:[27,28,46]},
  {section:'3234.0',title:'Airbag system',fuses:[42,43]},
  {section:'3450.0',title:'ABS',fuses:[10,21,23,27,38,46,47]},
  {section:'3450.1',title:'ABS/ASC variant',fuses:[10,21,26,27,38,46]},
  {section:'5116.0',title:'Power mirrors',fuses:[24]},
  {section:'5126.0',title:'Central locking',fuses:[7,26,28,35]},
  {section:'5133.1',title:'Power windows',fuses:[14,19]},
  {section:'5200.0',title:'Power seats, when fitted',fuses:[5,40]},
  {section:'5203.0',title:'Heated seats, when fitted',fuses:[4,23]},
  {section:'5410.1',title:'Power sunroof, when fitted',fuses:[1,13]},
  {section:'5430.0',title:'Convertible roof only',fuses:[7,27,35,42,43]},
  {section:'6100.0',title:'ZKE IV body electronics',fuses:[7,14,33,35,43]},
  {section:'6133.0',title:'Horn',fuses:[8]},
  {section:'6160.1',title:'Wipers and washers',fuses:[36,44,45]},
  {section:'6167.1',title:'Headlight washers, when fitted',fuses:[3]},
  {section:'6211.0',title:'Instrument cluster',fuses:[23,27,31,46]},
  {section:'6213.2',title:'Multifunction clock',fuses:[23,26,27,31,45,46]},
  {section:'6214.0',title:'On-board display',fuses:[23,27,31,45,46]},
  {section:'6300.0',title:'Light switch',fuses:[22,25,33,37]},
  {section:'6312.0',title:'Headlights and fog lights',fuses:[11,12,15,17,23,25,29,30]},
  {section:'6313.0',title:'Turn signals and hazards',fuses:[23,34]},
  {section:'6314.0',title:'Parking, tail and underhood lights',fuses:[33,37]},
  {section:'6320.0',title:'License-plate and luggage lights',fuses:[33,37]},
  {section:'6322.0',title:'Reverse lights',fuses:[26]},
  {section:'6325.0',title:'Brake lights',fuses:[46]},
  {section:'6330.3',title:'Interior lights',fuses:[7,33,43]},
  {section:'6332.1',title:'Glovebox, cassette box, ashtray, charging socket and cigarette lighter',fuses:[32,33,37,44]},
  {section:'6350.0',title:'Crash-control module',fuses:[34]},
  {section:'6412.5',title:'Park ventilation, when fitted',fuses:[20]},
  {section:'6424.0',title:'Rear-window defogger',fuses:[6,23]},
  {section:'6450.4',title:'IHKR climate control',fuses:[16,20,23,31,37,39,41]},
  {section:'6510.0',title:'Radio/CD provisions',fuses:[9,44]},
  {section:'6510.1',title:'Radio/Hi-Fi',fuses:[3,9,33,44]},
  {section:'6561.0',title:'Telephone provisions',fuses:[33,43]},
  {section:'6571.0',title:'Cruise control, when fitted',fuses:[28,46]},
  {section:'6575.2',title:'Alpine anti-theft system, when fitted',fuses:[43,47]},
  {section:'6581.2',title:'On-board computer',fuses:[11,12,23,26,27,31,33,37,45,46]},
];
const ratings=[30,15,30,15,30,20,5,15,20,30,7.5,7.5,5,30,15,5,10,15,30,30,5,5,5,10,5,10,5,5,7.5,7.5,5,30,10,15,25,30,10,30,7.5,30,30,7.5,5,15,7.5,15,15,null];
export const e36FusePositions: FuseRow[] = ratings.map((amps,index)=>{
  const number=index+1, circuits=e36FuseCircuits.filter(c=>c.fuses.includes(number));
  return {number,panel:number<=46?'front':'dash',amps,
    status:number===48?'Rating differs between source chart pages':'No circuit assigned in this chart',
    circuits:number===48?'F48 is on the left under-dash relay panel. Chart 0670.1-03 prints 20 A; -04 and -05 print 40 A. Confirm the installed cover and applicable circuit before replacement.':circuits.length?circuits.map(c=>c.title+' ('+c.section+')').join('; '):'No circuit is assigned to this position in the 1995 chart. Do not use an empty position as an accessory supply.',
    source:'BMW 1995 E36 ETM · 0670.1-'+(number<=29?'00–02':'03–05'),chart:page(number<=29?25:28)};
});

export function filterE36Fuses(value:string) {
  const term=value.trim().toLowerCase().slice(0,90);
  const number=/^(?:f(?:use)?\s*)?(\d{1,2})$/.exec(term)?.[1];
  if(number)return e36FusePositions.filter(fuse=>fuse.number===Number(number));
  const aliases:Record<string,string>={'12v':'lighter',cigarette:'lighter',demister:'defogger',starter:'starting'};
  const words=term.split(/\s+/).filter(Boolean).map(word=>aliases[word]??word);
  return e36FusePositions.filter(fuse=>words.every(word=>fuse.circuits.toLowerCase().replaceAll('-',' ').includes(word)));
}

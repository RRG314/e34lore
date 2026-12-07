import type {FuseRow} from '../components/FuseBoxDrawing';
import {e36FuseDrawing} from './e36-quick-reference';
import evidence from './e36-compact-maintenance-sources.json';
import circuits from './e36-compact-circuits.json';
import {e36CompactSources} from './e36-compact';

const circuitSources:Record<string,keyof typeof circuits>={
 'M42 DME M1.7':'dme-supply','Charging':'power','Starting':'start','Airbag system':'srs','ABS':'abs',
 'Central locking':'locking-inputs','Power windows':'windows','Power sunroof':'roof','ZKE IV body electronics':'zke-pins',
 'Horn':'horn','Wipers and washers':'wipers','Headlight washers':'headlamp-wash','Washer-jet heaters':'washer-jets',
 'Instrument cluster':'cluster-pins','Headlights and fog lights':'headlamps','Turn signals and hazards':'turn-signals',
 'Parking, tail and underhood lights':'lights','License-plate and luggage lights':'luggage','Reverse lights':'reverse-lamps',
 'Brake lights':'stop-lamps','Rear-window defogger':'defog','Heating and climate control':'blower',
 'Radio/CD provisions':'radio','Alarm':'alarm',
};
export function compactFuseCircuitHref(title:string){
 const key=circuitSources[title];return key?circuits[key].href:e36CompactSources.find(source=>source.id==='EWD')!.url;
}

const ratings=[30,15,30,15,30,20,5,15,20,30,7.5,7.5,5,30,7.5,5,10,15,30,30,5,5,5,10,5,10,5,5,7.5,7.5,5,30,10,15,25,30,10,30,7.5,30,30,7.5,5,15,7.5,15,15];
export const compactFuseCircuits=[
 {"section":"M42 DME M1.7","title":"M42 DME M1.7","fuses":[16,18,28]},
 {"section":"Charging","title":"Charging","fuses":[28]},
 {"section":"Starting","title":"Starting","fuses":[26,28]},
 {"section":"Automatic transmission A4S 310R only","title":"Automatic transmission A4S 310R only","fuses":[26,28]},
 {"section":"Airbag system","title":"Airbag system","fuses":[42,43]},
 {"section":"ABS","title":"ABS","fuses":[10,21,23,27,38,46]},
 {"section":"Power mirrors","title":"Power mirrors","fuses":[24]},
 {"section":"Door-lock heating","title":"Door-lock heating","fuses":[7,35]},
 {"section":"Central locking","title":"Central locking","fuses":[7,26,28,35]},
 {"section":"Power windows","title":"Power windows","fuses":[14]},
 {"section":"Power seats and lumbar support","title":"Power seats and lumbar support","fuses":[5,40]},
 {"section":"Heated seats","title":"Heated seats","fuses":[4,23]},
 {"section":"Power sunroof","title":"Power sunroof","fuses":[1]},
 {"section":"ZKE IV body electronics","title":"ZKE IV body electronics","fuses":[7,14,31,33,35,43,44,46]},
 {"section":"Horn","title":"Horn","fuses":[8]},
 {"section":"Wipers and washers","title":"Wipers and washers","fuses":[3,36,37,44,45]},
 {"section":"Headlight washers","title":"Headlight washers","fuses":[3]},
 {"section":"Washer-jet heaters","title":"Washer-jet heaters","fuses":[24]},
 {"section":"Instrument cluster","title":"Instrument cluster","fuses":[23,27,31]},
 {"section":"Clock","title":"Clock","fuses":[31,46]},
 {"section":"Light switch","title":"Light switch","fuses":[22,23,25,33,37]},
 {"section":"Headlights and fog lights","title":"Headlights and fog lights","fuses":[11,12,15,22,23,25,29,30,37]},
 {"section":"Turn signals and hazards","title":"Turn signals and hazards","fuses":[23,34]},
 {"section":"Parking, tail and underhood lights","title":"Parking, tail and underhood lights","fuses":[33,37]},
 {"section":"License-plate and luggage lights","title":"License-plate and luggage lights","fuses":[33,37]},
 {"section":"Reverse lights","title":"Reverse lights","fuses":[26]},
 {"section":"Brake lights","title":"Brake lights","fuses":[46]},
 {"section":"Trailer coupling","title":"Trailer coupling","fuses":[2]},
 {"section":"Interior lights","title":"Interior lights","fuses":[33]},
 {"section":"Interior accessories","title":"Interior accessories","fuses":[32,37,44]},
 {"section":"Crash-control module","title":"Crash-control module","fuses":[11,12,25,34]},
 {"section":"Rear-window defogger","title":"Rear-window defogger","fuses":[6,23]},
 {"section":"Heating and climate control","title":"Heating and climate control","fuses":[16,20,23,39,41]},
 {"section":"Radio/CD provisions","title":"Radio/CD provisions","fuses":[9,44]},
 {"section":"Radio/Hi-Fi","title":"Radio/Hi-Fi","fuses":[9,33,44]},
 {"section":"Telephone provisions","title":"Telephone provisions","fuses":[33,43]},
 {"section":"Cruise control","title":"Cruise control","fuses":[28,46]},
 {"section":"Alarm","title":"Alarm","fuses":[43,47]},
 {"section":"On-board computer","title":"On-board computer","fuses":[31,46]}
];
export const compactFusePositions:FuseRow[]=ratings.map((amps,index)=>{
 const number=index+1;
 return {number,amps,panel:number===47?'dash':'front',status:'Source-listed rating',
  circuits:compactFuseCircuits.filter(c=>c.fuses.includes(number)).map(c=>c.title).join('; ')||'No circuit listed in this chart',
  source:'BMW 1995 318ti · M42 fuse chart',chart:evidence[number<30?'fuses-1-29':'fuses-30-47'].href};
});
export const compactFuseDrawing={...e36FuseDrawing,label:'1995 318ti Compact · front power distribution box',
 figure:evidence['fuse-layout'].href,chart:evidence['fuses-1-29'].href,
 modules:e36FuseDrawing.modules.map(row=>row[0].startsWith('K6307')?['K6303 · Oxygen-sensor relay',...row.slice(1)] as typeof row:row),
};
export function filterCompactFuses(query:string){
 const term=query.toLowerCase().trim(),number=/^(?:f(?:use)?\s*)?(\d{1,2})$/.exec(term)?.[1];
 if(number)return compactFusePositions.filter(fuse=>fuse.number===Number(number));
 const words=term.replaceAll('starter','starting').replaceAll('demister','defogger').split(/\s+/).filter(Boolean);
 return compactFusePositions.filter(fuse=>words.every(word=>fuse.circuits.toLowerCase().replaceAll('-',' ').includes(word)));
}

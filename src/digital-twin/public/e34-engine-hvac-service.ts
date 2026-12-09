import {e34EngineHvacGuides,type E34EngineHvacGuideId} from '../../data/e34-engine-hvac-guides';
import type {AssemblyProcedure,AssemblyStep} from './assembly-service';
import type {Vec} from './model';
export type E34EngineHvacServiceId = E34EngineHvacGuideId;
type Motion=Pick<AssemblyStep,'focus'|'move'|'access'|'panels'|'frame'>;
const move=(ids:string[],offset:Vec=[0,0,0]):[string,Vec][]=>ids.map(id=>[id,offset]);
const h=(id:string)=>'e34hvac:'+id,t=(id:string)=>'e34trim:'+id;
const hood='e34body:hood';
const filter=['m50:oil-filter-cover','m50:oil-filter-cover-seal','m50:oil-filter-element'];
const filterBolt=['m50:oil-filter-bolt','m50:oil-filter-bolt-seal'];
const drain=['m50:oil-drain-plug','m50:oil-drain-seal'];
const coverNuts=[1,2].map(i=>'m50:coil-cover-nut-'+i),coverCaps=[1,2].map(i=>'m50:coil-cover-cap-'+i);
const coils=[1,2,3,4,5,6].map(i=>'m50:ignition-coil:'+i),plugs=[1,2,3,4,5,6].map(i=>'m50:spark-plug:'+i);
const coilNuts=coils.flatMap((_,i)=>['a','b'].map(side=>'m50:coil-nut-'+(i+1)+'-'+side));
const coilConnectors=coils.map((_,i)=>'m50:coil-connector-'+(i+1)),grounds=[3,6].map(i=>'m50:coil-ground-'+i);
const glove=[t('glove-box-door'),t('glove-box-bin')];
const gloveClamps=['left','right'].map(side=>h('glovebox-pivot-'+side));
const gloveClips=['left','right'].map(side=>h('glovebox-strap-clip-'+side));
const sideTrim=['left','right'].map(side=>h('footwell-side-'+side));
const sideScrews=['left','right'].map(side=>h('side-panel-screw-'+side));
const duct=h('front-footwell-duct-right'),ductScrews=[1,2].map(i=>h('duct-screw-'+i));
const microCover=[h('filter-cover'),h('filter-cover-gasket')],microFastener=h('filter-cover-fastener'),micro=h('microfilter');
const cowlScrews=[1,2,3,4,5,6].map(i=>h('cowl-screw-'+i));
const shield=[h('heater-access-panel'),h('cowl-panel-seal')];
const blowerCover=[h('blower-upper'),h('blower-inlet-ring-left'),h('blower-inlet-ring-right')];
const blowerClips=['left','right'].map(side=>h('blower-cover-clip-'+side));
const blowerStrap=h('blower-cover-strap'),motorStrap=h('motor-strap'),motor='e34sys:blower-motor',motorConnector=h('blower-connector');
const sensors=['left','right'].map(side=>h('core-sensor-plug-'+side));
const pipes=[1,2,3].map(i=>h('heater-pipe-'+i)),seals=[1,2,3].map(i=>h('heater-pipe-seal-'+i));
const pipeScrews=[1,2].map(i=>h('heater-pipe-screw-'+i));
const caseClips=['left-1','left-2','right-1','right-2'].map(id=>h('case-'+id));
const heaterCover=[h('heater-upper'),h('heater-case-seal')];
const consoleParts=[t('center-console'),t('storing-partition'),t('selector-surround'),t('selector-bezel'),t('selector-grip'),t('parking-brake-finisher'),t('front-ashtray-frame'),t('front-ashtray'),t('rear-console-tray'),t('hazard-switch'),t('program-switch'),t('window-switches')];
const consoleScrews=['left','right'].flatMap(side=>[t('console-support-screw-'+side),t('rear-console-screw-'+side),t('rear-console-clip-'+side)]);
const engineFrame=['m50:valve-cover','m50:oil-filter-housing'];
const hvacFrame=['e34sys:hvac-heater-box',h('heater-core'),h('heater-upper'),...glove];
const motions:Record<E34EngineHvacServiceId,Motion[]>={
 'm50-engine-oil-and-filter':[
  {focus:['m50:oil-filter-housing','m50:oil-pan'],panels:[[hood,true]],frame:engineFrame},
  {focus:filterBolt,move:move(filterBolt,[0,.34,.20]),frame:engineFrame},
  {focus:filter,access:filter,move:move(filter,[0,.23,.133]),frame:engineFrame},
  {focus:drain,move:move(drain,[0,-.18,-.20])},
  {focus:[...filter,...filterBolt,...drain],move:move([...filter,...filterBolt,...drain]),frame:engineFrame},
  {focus:['m50:oil-filter-bolt',...drain],frame:engineFrame},
  {focus:['m50:oil-filler-cap'],move:move(['m50:oil-filler-cap'],[0,.13,.075]),frame:engineFrame},
  {focus:['m50:oil-filter-housing','m50:oil-pan'],move:move(['m50:oil-filler-cap']),panels:[[hood,false]],frame:engineFrame},
 ],
 'm50-spark-plug-replacement':[
  {focus:['m50:coil-cover'],panels:[[hood,true]],frame:['m50:valve-cover']},
  {focus:[...coverCaps,...coverNuts],move:[...move(coverCaps,[0,.20,.115]),...move(coverNuts,[0,.14,.081])]},
  {focus:['m50:coil-cover'],access:['m50:coil-cover'],move:move(['m50:coil-cover'],[0,.32,.185])},
  {focus:[...coils,...coilNuts,...coilConnectors,...grounds],access:coils,move:[...move(coils,[0,.20,.115]),...move(coilNuts,[0,.25,-.20]),...move(coilConnectors,[0,.08,-.12]),...move(grounds,[0,.14,-.16])]},
  {focus:plugs,move:move(plugs,[0,.15,.087])},
  {focus:plugs,move:move(plugs)},
  {focus:[...coils,...coilNuts,...coilConnectors,...grounds],move:move([...coils,...coilNuts,...coilConnectors,...grounds])},
  {focus:['m50:coil-cover',...coverNuts,...coverCaps],move:move(['m50:coil-cover',...coverNuts,...coverCaps])},
  {focus:['m50:valve-cover'],panels:[[hood,false]]},
 ],
 'e34-cabin-filter-replacement':[
  {focus:[...glove,micro],frame:hvacFrame},
  {focus:[...glove,...gloveClamps,...gloveClips],access:glove,move:[...move(glove,[-.28,-.15,.55]),...move(gloveClamps,[-.20,-.12,.60]),...move(gloveClips,[-.18,.06,.63])],frame:hvacFrame},
  {focus:[...sideTrim,...sideScrews,h('glovebox-upper-panel')],access:[...sideTrim,h('glovebox-upper-panel')],move:[...move(sideTrim,[-.20,-.08,.52]),...move(sideScrews,[-.14,-.08,.58]),...move([h('glovebox-upper-panel')],[-.22,-.15,.60])]},
  {focus:[duct,...ductScrews],access:[duct],move:[...move(ductScrews,[-.12,.02,.50]),...move([duct],[-.17,-.06,.44])]},
  {focus:[...microCover,microFastener,micro],access:microCover,move:[...move([microFastener],[0,.06,.36]),...move(microCover,[0,.02,.32]),...move([micro],[0,0,.48])]},
  {focus:[micro],move:move([micro])},
  {focus:[...microCover,...glove,duct],move:move([...microCover,microFastener,...glove,...gloveClamps,...gloveClips,...sideTrim,...sideScrews,h('glovebox-upper-panel'),duct,...ductScrews])},
  {focus:[micro,...glove],frame:hvacFrame},
 ],
 'e34-blower-motor':[
  {focus:shield,panels:[[hood,true]]},
  {focus:[h('bulkhead-harness-cover')],access:[h('bulkhead-harness-cover')],move:move([h('bulkhead-harness-cover')],[.08,.18,-.26])},
  {focus:[...shield,...cowlScrews],access:shield,move:[...move(cowlScrews,[.20,.12,-.30]),...move(shield,[.24,.22,-.30])]},
  {focus:[...blowerCover,...blowerClips,blowerStrap],access:blowerCover,move:[...move(blowerClips,[.18,.18,.20]),...move([blowerStrap],[.15,.22,.25]),...move(blowerCover,[.18,.28,.30])]},
  {focus:[motor,motorStrap,motorConnector],move:[...move([motorConnector],[.08,.10,-.12]),...move([motorStrap],[.12,.16,-.18])]},
  {focus:[motor],move:move([motor],[.24,.32,0])},
  {focus:[motor,motorStrap,motorConnector],move:move([motor,motorStrap,motorConnector])},
  {focus:[...blowerCover,...shield],move:move([...blowerCover,...blowerClips,blowerStrap,...shield,...cowlScrews])},
  {focus:[h('bulkhead-harness-cover')],move:move([h('bulkhead-harness-cover')])},
  {focus:[motor,...blowerCover],panels:[[hood,false]]},
 ],
 'e34-blower-series-resistor':[
  {focus:[h('blower-resistor'),h('footwell-side-left')]},
  {focus:[h('footwell-side-left'),h('side-panel-screw-left')],access:[h('footwell-side-left')],move:move([h('footwell-side-left'),h('side-panel-screw-left')],[-.16,-.06,-.34])},
  {focus:[h('blower-resistor'),h('resistor-connector')],move:[...move([h('resistor-connector')],[-.08,0,-.12]),...move([h('blower-resistor')],[0,0,-.22])]},
  {focus:[h('blower-resistor'),h('resistor-connector')],move:move([h('blower-resistor'),h('resistor-connector')])},
  {focus:[h('footwell-side-left'),h('side-panel-screw-left')],move:move([h('footwell-side-left'),h('side-panel-screw-left')])},
  {focus:[h('blower-resistor')]},
 ],
 'e34-heater-core':[
  {focus:[h('heater-core'),'e34sys:heater-hoses'],panels:[[hood,true]],frame:hvacFrame},
  {focus:['e34sys:heater-hoses'],move:move(['e34sys:heater-hoses'],[.18,.15,-.25])},
  {focus:[...consoleParts,...consoleScrews],access:consoleParts,move:[...move(consoleParts,[-.45,.28,-.58]),...move(consoleScrews,[-.36,.30,-.65])]},
  {focus:[...glove,...gloveClamps,...gloveClips,...sideTrim,...sideScrews],access:glove,move:[...move(glove,[-.28,-.16,.65]),...move([...gloveClamps,...gloveClips],[-.20,-.12,.70]),...move([...sideTrim,...sideScrews],[-.32,-.1,.60])]},
  {focus:[...sensors,h('rear-console-duct')],move:[...move(sensors,[-.12,.06,.30]),...move([h('rear-console-duct')],[-.35,-.06,.33])]},
  {focus:[...heaterCover,...caseClips],access:heaterCover,move:[...move(caseClips,[-.15,.12,.50]),...move(heaterCover,[-.22,.25,.52])]},
  {focus:[...pipes,...seals,...pipeScrews],move:[...move(pipeScrews,[.14,.12,-.35]),...move(pipes,[.14,.06,-.28]),...move(seals,[.08,.08,-.32])]},
  {focus:[h('heater-core'),h('heater-core-pad')],move:move([h('heater-core'),h('heater-core-pad')],[0,0,.62])},
  {focus:[h('heater-core'),...pipes,...seals,...pipeScrews],move:move([h('heater-core'),h('heater-core-pad'),...pipes,...seals,...pipeScrews])},
  {focus:[...heaterCover,...caseClips,...sensors,h('rear-console-duct')],move:move([...heaterCover,...caseClips,...sensors,h('rear-console-duct')])},
  {focus:['e34sys:heater-hoses',h('heater-core')],move:move(['e34sys:heater-hoses'])},
  {focus:[...glove,...consoleParts],move:move([...glove,...gloveClamps,...gloveClips,...sideTrim,...sideScrews,...consoleParts,...consoleScrews]),panels:[[hood,false]],frame:hvacFrame},
  {focus:[h('heater-core')],frame:hvacFrame},
 ],
};
export const e34EngineHvacServices=Object.fromEntries(Object.entries(motions).map(([id,poses])=>{
 const guide=e34EngineHvacGuides.find(guide=>guide.slug===id)!;
 if(!guide||guide.steps.length!==poses.length||guide.jobSupport?.steps.length!==poses.length)throw Error('E34 procedure and animation differ: '+id);
 const steps=guide.steps.map((step,index):AssemblyStep=>{const support=guide.jobSupport!.steps[index];return {...poses[index],frame:poses[index].frame??poses[index].focus,action:step.title,description:step.body,tools:support.tools.join('; ')||undefined,manual:{title:support.source.printed,href:support.source.href}};});
 const engine=id.startsWith('m50-');
 const job:AssemblyProcedure={id:id as E34EngineHvacServiceId,modelId:'e34-525i-sedan-automatic',minimumRevision:1062,scope:engine?'system:engine-bay':'system:hvac',relatedScopes:engine?['system:m50-engine','system:lubrication']:['system:hvac-box','system:interior'],topic:id,guide:id,prefix:'',title:guide.title,entryView:engine?[1.5,1.1,-1]:id==='e34-blower-motor'?[1.4,1.2,-1]:[-.5,.65,1.5],clearanceAxis:engine?'y':'z',...(engine?{verticalRemoval:'up' as const}:{}),parts:engine?engineFrame:['e34sys:hvac-heater-box',h('blower-lower')],catalogParts:[...new Set(poses.flatMap(pose=>pose.focus))],steps,manuals:(guide.evidence??[]).map(source=>({title:source.label,href:source.href})),before:guide.applicability,supplies:guide.jobSupport!.requiredParts,completed:guide.steps.at(-1)!.check};
 if(id==='e34-heater-core')job.relatedTopics=['640-job-auxiliary-pump-and-heater-core'];
 if(id==='e34-blower-motor'||id==='e34-blower-series-resistor')job.relatedTopics=['e34-blower-speed-diagnosis'];
 if(id==='e34-cabin-filter-replacement'||id==='e34-heater-core')job.attachedParts={
  [glove[0]]:['left','right'].map(side=>h('glovebox-strap-'+side)),
 };
 if(id==='e34-heater-core') {
  job.minimumRevision=1065;
  job.attachedParts={...job.attachedParts,'e34sys:heater-hoses':
   ['heater-core-feed-0','heater-core-feed-1','heater-core-return','heater-engine-feed'].flatMap(id=>[
    'm50connection:'+id,'m50connection:'+id+'-connector-0','m50connection:'+id+'-connector-1',
   ])};
 }
 return [id,job];
})) as Record<E34EngineHvacServiceId,AssemblyProcedure>;

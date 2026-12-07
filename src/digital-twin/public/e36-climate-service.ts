import {e36ClimateGuides} from '../../series/e36-climate';
import {e36RoutineGuides} from '../../series/e36-routine-guides';
import type {AssemblyStep,ManualLink} from './assembly-service';
import type {E36Procedure} from './e36-chassis-service';
import type {Vec} from './model';

export type E36ClimateServiceId='e36-steel-sunroof'|'e36-cabin-microfilter';
type Motion=Pick<AssemblyStep,'focus'|'move'|'access'|'frame'>;
const move=(ids:string[],offset:Vec=[0,0,0]):[string,Vec][]=>ids.map(id=>[id,offset]);
const roof=(id:string)=>'e36roof:'+id;
const lid='e36body:sunroof',lining=lid+':lining';
const lidScrews=[1,2,3,4].map(i=>roof('lid-screw-'+i));
const lidNuts=[1,2,3].map(i=>roof('lid-nut-'+i));
const levers=['left','right'].map(side=>roof('lift-lever-'+side));
const studs=[1,2,3].map(i=>roof('lid-stud-'+i));
const guides=['left','right'].map(side=>roof('guide-'+side));
const carriages=['left','right'].flatMap(side=>['front','rear'].map(end=>roof('carriage-'+side+'-'+end)));
const roofFrame=[lid,...guides,roof('storage-pan'),lining];
const glovebox=['e36cabin:glovebox','e36cabin:glovebox-liner'];
const gloveScrews=[1,2,3,4,5,6].map(i=>'e36cabin:glovebox:mount-'+i);
const vent='e36cabin:dashboard-vent-right';
const ventClips=[1,2].map(i=>vent+':right-clip-'+i);
const lowerTrim=['e36cabin:undertray-right','e36cabin:toe-trim-right'];
const lowerScrews=[1,2].flatMap(i=>['e36cabin:undertray-right:mount-'+i,'e36cabin:toe-trim-right:screw-'+i]);
const duct='e36climate:footwell-outlet-right',cover='e36climate:filter-cover',filter='e36climate:microfilter';
const filterFrame=['e36climate:case-lower','e36climate:case-upper',cover,filter,...glovebox,...lowerTrim];
const motions:Record<E36ClimateServiceId,Motion[]>={
 'e36-steel-sunroof':[
  {focus:[lid],frame:roofFrame},
  {focus:[lining],access:[lining],move:move([lining],[-.505,0,0]),frame:roofFrame},
  {focus:[lid,...lidScrews,...lidNuts,...levers],access:[lid],move:[...move(lidScrews,[0,.17,-.28]),...move(lidNuts,[0,.12,.28]),...move([lid],[0,.28,-.64])],frame:roofFrame},
  {focus:[...carriages,...guides,roof('drive')],frame:roofFrame},
  {focus:[lid,...levers,...lidNuts,...lidScrews],move:[...move([lid]),...move(lidNuts,[0,.012,0]),...move(lidScrews,[0,.012,0])],frame:roofFrame},
  {focus:[lid,...lidNuts],move:move(lidNuts),frame:roofFrame},
  {focus:[lid,...lidScrews],move:move(lidScrews),frame:roofFrame},
  {focus:[lining,...carriages],move:move([lining]),frame:roofFrame},
  {focus:[lid,roof('lid-seal'),roof('drip-channel'),...guides],frame:roofFrame},
 ],
 'e36-cabin-microfilter':[
  {focus:[...glovebox,vent,...gloveScrews],access:glovebox,move:[...move(glovebox,[-.3,-.14,.55]),...move(gloveScrews,[-.23,.04,.62]),...move([vent],[-.24,.08,.64])],frame:filterFrame},
  {focus:[...lowerTrim,...lowerScrews,duct],access:[...lowerTrim,duct],move:[...move(lowerTrim,[-.27,-.15,.57]),...move(lowerScrews,[-.19,-.10,.63]),...move([duct],[-.15,-.13,.34])],frame:filterFrame},
  {focus:[cover],access:[cover],move:move([cover],[0,.02,.28]),frame:filterFrame},
  {focus:[filter],move:move([filter],[0,0,.34]),frame:filterFrame},
  {focus:[filter,cover,duct,...glovebox],move:move([filter,cover,duct,...glovebox,...gloveScrews,vent,...lowerTrim,...lowerScrews]),frame:filterFrame},
  {focus:[filter,duct,...glovebox],frame:filterFrame},
 ],
};

/** The written procedure owns the sequence, tools and sources; poses only add inspection views. */
export const e36ClimateServices=Object.fromEntries(Object.entries(motions).map(([id,poses])=>{
 const guide=[...e36ClimateGuides,...e36RoutineGuides].find(guide=>guide.slug===id);
 if(!guide||guide.steps.length!==poses.length||guide.jobSupport?.steps.length!==poses.length)throw Error('Climate animation does not match guide: '+id);
 const steps=guide.steps.map((step,index):AssemblyStep=>{
  const support=guide.jobSupport!.steps[index];
  return {...poses[index],action:step.title,description:step.body,tools:support.tools.join('; ')||undefined,manual:{title:support.source.printed,href:support.source.href}};
 });
 const manuals:ManualLink[]=(guide.evidence??[]).map(source=>({title:source.label,href:source.href}));
 const sunroof=id==='e36-steel-sunroof';
 const job:E36Procedure={id:id as E36ClimateServiceId,modelId:'e36-325i-coupe-manual',minimumRevision:70,scope:sunroof?'system:sunroof-trim':'system:hvac',topic:id,prefix:'',title:guide.title,entryView:sunroof?[.6,1.5,1.2]:[-.6,.3,1.4],clearanceAxis:sunroof?'y':'z',...(sunroof?{verticalRemoval:'up' as const}:{}),parts:sunroof?['e36body:roof',roof('storage-pan'),...guides,...carriages,roof('drive'),roof('drip-channel')]:['e36climate:case-lower','e36climate:case-upper'],catalogParts:[...new Set(poses.flatMap(pose=>pose.focus))],steps,manuals,before:guide.applicability,supplies:guide.jobSupport!.requiredParts,completed:guide.steps.at(-1)!.check};
 job.attachedParts=sunroof?{[lid]:[roof('lid-seal'),...levers,...studs]}:{
  [glovebox[0]]:[1,2].map(i=>'e36cabin:glovebox:hinge-'+i).concat('e36cabin:glovebox:latch'),
  [vent]:ventClips,
 };
 return [id,job];
})) as Record<E36ClimateServiceId,E36Procedure>;

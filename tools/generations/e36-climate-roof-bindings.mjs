import assert from 'node:assert/strict';
import definition from '../../data/digital-twin/e36-climate-roof.json' with {type:'json'};

export const removedE36ClimateParts=new Set(['e36cabin:rear-footwell-duct-left','e36cabin:rear-footwell-duct-right']);
export const e36ClimateRoofSystems=[['hvac','Heating, ventilation and A/C'],['hvac-box','Heater and evaporator housing'],['hvac-blower','Blower motor and intake'],['hvac-vents','Vents and distribution ducts'],['sunroof-trim','Sliding roof, cassette and drains']];
export const e36ClimateRoofPages=['air_channel','air_outlet','outflow_nozzles_covers','housing_parts_heater','electric_parts_for_ac_unit','heater_radiator_evaporator_widen_cable','microfilter','sliding_lifting_roof_frame','sliding_lifting_roof_drive','slide_lifting_roof_cover_ceiling_frame'];

/** Fixed exploded-diagram positions retain the installed hardware pattern within each tray. */
export function e36ClimateRoofDirection(id){
 const side=id.includes('left')?-1:1,key=id.split(':').at(-1);
 if(id.startsWith('e36climate:')){
  const fixed={
   'case-lower':[0,0,0],'case-upper':[0,.35,0],'case-joint-seal':[0,.17,0],
   'blower-cover':[0,.48,0],'blower-cradle':[0,-.18,0],blower:[0,.22,0],'blower-strap':[-.10,.40,0],
   'heater-core':[-.35,-.05,0],evaporator:[.20,.12,.30],'water-flange':[.18,.03,0],'expansion-valve':[.30,.22,.30],
   microfilter:[.02,.12,.30],'filter-cover':[.02,.12,.48],'condensate-drain':[-.18,-.20,0],
   'centre-neck':[-.1,.12,0],'passenger-inner-neck':[-.1,.12,.12],
  };
  if(fixed[key])return fixed[key];
  if(key.startsWith('case-screw-'))return[0,.48,0];
  if(key.startsWith('case-clip-')){const i=Number(key.split('-').at(-1));return[i<3?-.20:.20,.12,i%2?-.10:.10];}
  if(key.startsWith('blower-wheel-'))return[0,.22,side*.27];
  if(key.startsWith('blower-end-'))return[0,.22,side*.48];
  if(key.startsWith('heater-pipe-'))return[-.25,.05,0];
  if(key.startsWith('heater-seal-'))return[-.12,.05,-.20];
  if(key.startsWith('flange-bolt-'))return[.27,.03,0];
  if(key.includes('actuator')||/^(fresh-air|recirculation|mixing)-screw/.test(key)){
   const s=key.startsWith('fresh-air')?1:-1;return[0,key.includes('screw')?.06:0,s*(key.includes('screw')?.40:.30)];
  }
  if(key.startsWith('flap-')){
   const name=key.replace(/^flap-(?:seal-)?/,''),i=['fresh-air','recirculation','face','demister','footwell-left','footwell-right'].indexOf(name);
   return[0,.13+Math.max(0,i)*.06+(key.startsWith('flap-seal')?.05:0),name.includes('footwell')?side*.12:0];
  }
  if(key.startsWith('footwell-outlet-'))return[-.20,-.20,side*.12];
  if(key.startsWith('demister-duct-'))return[.10,.30,side*.12];
  if(key.startsWith('distribution-neck-'))return[-.05,.15,side*.24];
 }
 if(id.startsWith('e36roof:')){
  const fixed={'storage-pan':[0,-.35,0],drive:[.15,-.16,0],deflector:[.15,.22,0],'lid-seal':[0,.22,0],'frame-gasket':[0,.16,0],'frame-flange':[0,.05,0],'front-crossmember':[.12,-.16,0],'drip-channel':[-.10,-.20,0]};
  if(fixed[key])return fixed[key];
  if(key.startsWith('guide-'))return[0,0,side*.24];
  if(key.startsWith('cable-tube-'))return[0,-.08,side*.35];
  if(key.startsWith('cable-'))return[0,-.22,side*.40];
  if(key.startsWith('drive-screw-'))return[.15,-.28,0];
  if(key.startsWith('rail-screw-'))return[0,.24,0];
  if(key.startsWith('body-screw-'))return[0,-.24,0];
  if(key.startsWith('body-nut-holder-'))return[0,.20,Number(key.split('-').at(-1))%2?-.12:.12];
  if(key.startsWith('lid-screw-')||key.startsWith('lid-nut-'))return[0,.32,0];
  if(key.startsWith('lid-stud-'))return[0,.12,0];
  if(key.startsWith('carriage-'))return[0,.08,side*.30];
  if(key.startsWith('lift-lever-'))return[0,.14,side*.40];
  if(key.startsWith('deflector-arm-'))return[.15,.10,side*.12];
  if(key.startsWith('rear-clamp-'))return[-.12,-.12,side*.12];
  if(key.startsWith('drain-'))return[key.includes('front')?.12:-.12,-.10,side*(key.includes('clamp')?.33:.25)];
 }
 return[0,.18,.12];
}

/** Fitted equipment, catalog categories and moving parents are shared by both exporters. */
export function configureE36ClimateRoof(model){
 const {nodes,catalog}=model,template=nodes.find(n=>n.id==='system:interior');assert(template);
 for(const [id,name]of e36ClimateRoofSystems)if(!nodes.some(n=>n.id==='system:'+id))nodes.push({...template,id:'system:'+id,name,parentId:'system:interior'});
 const assemblies=new Map(Object.values(catalog.assemblies).map(page=>[page.key,page]));
 const source=(index,title)=>({chapter:'BMW',page:0,pdf:0,printed:title,title,href:definition.sources[index].href,guides:[]});
 const climateManual=source(0,'BMW · E36 IHKR heater housing and airflow');
 const coreManual=source(1,'BMW · 1995 325is · heater matrix with A/C');
 const caseManual=source(2,'BMW · 1995 325is · complete heater with integrated A/C');
 const lidManual=source(3,'BMW · 1995 325is · steel sunroof lid');
 const frameManual=source(4,'BMW · 325i Coupe · sunroof cassette');
 for(const node of nodes){
  const binding=catalog.bindings[node.id];if(!binding)continue;
  let pageKey;
  if(node.id.startsWith('e36cabin:duct-'))pageKey='air_channel';
  if(/e36cabin:(?:dashboard-vent|demister)/.test(node.id))pageKey=node.id==='e36cabin:demister'?'outflow_nozzles_covers':'air_outlet';
  if(pageKey){
   const page=assemblies.get(pageKey);assert(page,'Missing HVAC catalog: '+pageKey);
   node.oem=null;node.canonicalId=null;
   node.sourceContext={contextId:catalog.context.id,assemblyId:page.id};
   Object.assign(binding,{kind:'assembly',assemblyIds:[page.id],positions:[],manual:[climateManual,coreManual],visualSources:[{title:page.title,url:page.sourceUrl}],note:'Cabin HVAC assembly. Check the fitted airbag, climate controls and production date before choosing a position.'});
   node.systemIds=[...new Set([...node.systemIds,'system:hvac','system:hvac-vents'])];
  }
  if(node.id.startsWith('e36climate:'))binding.manual=[climateManual,...(/heater|water-flange|flange-bolt/.test(node.id)?[coreManual]:[caseManual])];
  if(node.id.startsWith('e36climate:')||node.id.startsWith('e36roof:'))node.displayDirection=e36ClimateRoofDirection(node.id);
  if(node.id==='e36roof:deflector'){node.behindTrim=true;node.cabinVisible=true;}
  if(node.id.startsWith('e36roof:')||node.id.startsWith('e36body:sunroof')){
   node.systemIds=[...new Set([...node.systemIds,'system:sunroof-trim','system:headliner-trim'])];
   binding.manual=[lidManual,frameManual];
  }
 }
 const liner=nodes.find(n=>n.id==='e36body:sunroof:lining');assert(liner);liner.parentId='e36assembly:body';
 if(!nodes.some(node=>node.id==='e36roof:sliders'))nodes.push({...nodes.find(node=>node.id==='e36assembly:body'),id:'e36roof:sliders',name:'Sunroof sliding-carriage mechanism',parentId:'e36assembly:body',systemIds:['system:interior','system:sunroof-trim']});
 const lid=model.openingPanels.find(panel=>panel.id==='e36body:sunroof');assert(lid);
 Object.assign(lid,{angle:0,slide:definition.roof.lidSlide.map(mm=>mm*.001),dropBeforeSlide:true});
 const panel=motion=>{const old=model.openingPanels.find(panel=>panel.id===motion.id);if(old)Object.assign(old,motion);else model.openingPanels.push(motion);};
 panel({id:liner.id,label:'Sunroof blind',follows:lid.id,pivot:[0,0,0],axis:[0,0,1],angle:0,slide:definition.roof.liningSlide.map(mm=>mm*.001)});
 panel({id:'e36roof:sliders',label:'Sunroof carriages',follows:lid.id,pivot:[0,0,0],axis:[0,0,1],angle:0,slide:definition.roof.liningSlide.map(mm=>mm*.001)});
 panel({id:'e36roof:deflector',label:'Sunroof wind deflector',follows:lid.id,pivot:[-.280,1.330,0],axis:[0,0,1],angle:35,slide:[0,0,0]});
 for(const page of Object.values(catalog.assemblies))page.systemIds=[...new Set(nodes.filter(n=>n.sourceContext?.assemblyId===page.id).flatMap(n=>n.systemIds))];
 catalog.systems={};for(const page of Object.values(catalog.assemblies))for(const system of page.systemIds)(catalog.systems[system]??=[]).push(page.id);
}

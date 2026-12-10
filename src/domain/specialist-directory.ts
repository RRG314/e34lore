import {z} from 'zod';
import {publicWebsite} from '../../supabase/functions/specialists/providers.mjs';
export {manufacturerId} from '../../supabase/functions/specialists/providers.mjs';
export const specialistCategories={
 repair:'Repair & maintenance',bmw:'BMW specialist',european:'European specialist',classic:'Classic & vintage',
 engine:'Engine rebuilding',transmission:'Transmission',electrical:'Electrical & diagnostics',restoration:'Restoration',
 'body-paint':'Body & paint',interior:'Upholstery & interior','machine-shop':'Machining & fabrication',
 performance:'Performance & tuning','tyres-alignment':'Tyres & alignment',parts:'Parts supplier',salvage:'Salvage yard',mobile:'Mobile mechanic',dealership:'Dealership',
} as const;
export const specialistServices={maintenance:'Maintenance',diagnostics:'Diagnostics',electrical:'Electrical',engine:'Engine work',transmission:'Transmission',
 brakes:'Brakes',suspension:'Suspension',steering:'Steering',alignment:'Alignment',tyres:'Tyres',bodywork:'Bodywork & paint',
 interior:'Upholstery & trim',restoration:'Restoration',performance:'Performance',machining:'Machining',parts:'Parts sourcing','air-conditioning':'Air conditioning',cooling:'Cooling system'} as const;
const list=z.array(z.string().max(600)).max(24).default([]);
const photo=z.object({url:z.string().max(600),credit:z.string().max(180),source:z.string().max(600)});
const businessPhoto=photo.extend({caption:z.string().max(120).default(''),model_reference:z.enum(['custom-e92-335i','2002-turbo']).nullable().default(null)});
export const businessGallerySchema=z.array(businessPhoto).max(12);
const details=z.object({address:z.string().default(''),phone:z.string().default(''),website:z.string().default(''),description:z.string().default(''),
 hours:z.string().default(''),categories:list,services:list,manufacturers:list,chassis:list,engines:list,source_urls:list,
 photos:businessGallerySchema.default([]),business_type:z.string().default('unknown'),classic:z.boolean().default(false)});
export const businessSchema=z.object({id:z.string().uuid(),slug:z.string(),name:z.string(),city:z.string(),region:z.string(),country:z.string(),
 latitude:z.number().nullable(),longitude:z.number().nullable(),details,origin:z.enum(['business_website','business_owner','community','openstreetmap']),
 state:z.enum(['published','closed','merged']),canonical_slug:z.string().nullable(),owner_verified:z.boolean(),featured_radius_km:z.number().nullable().optional(),checked_at:z.string().nullable(),updated_at:z.string(),
 recommendations:z.number().int().nonnegative(),review_count:z.number().int().nonnegative().default(0),average_rating:z.number().min(1).max(5).nullable().default(null),experience_chassis:list,experience_services:list,experience_engines:list,distance_km:z.number().nonnegative().nullable().optional()});
export type DirectoryBusiness=z.infer<typeof businessSchema>;
const reviewContent=z.object({id:z.string().uuid(),title:z.string().default(''),rating:z.number().int().min(1).max(5).nullable().default(null),body:z.string(),chassis:list,engines:list,services:list,service_date:z.string().nullable(),
 connection:z.string(),recommends:z.boolean(),photos:z.array(photo).max(6),discussion_url:z.string(),created_at:z.string(),updated_at:z.string().optional(),author_name:z.string()});
export const experienceSchema=reviewContent.extend({responses:z.array(reviewContent).default([])});
export const profileSchema=businessSchema.extend({experiences:z.array(experienceSchema).max(25),review_has_more:z.boolean().default(false),review_offset:z.number().default(0),review_sort:z.string().default('recent')});
export type DirectoryReview=z.infer<typeof experienceSchema>;
export type BusinessProfile=z.infer<typeof profileSchema>;
export type DirectoryFilters={query:string;category:string;service:string;chassis:string;engine:string;manufacturer:string;scope:'nearby'|'bmw'|'european'|'exact';
 sort:'relevance'|'distance'|'recommendations';business_type:string;classic:boolean;recommended:boolean;owner_verified:boolean;minimum_rating?:number;has_reviews?:boolean;has_website?:boolean;has_phone?:boolean};
export type SearchPoint={latitude:number;longitude:number;label:string;country_code?:string;bounds?:{south:number;north:number;west:number;east:number}};
export function distanceKm(a:SearchPoint,b:SearchPoint){
 const rad=Math.PI/180,dLat=(b.latitude-a.latitude)*rad,dLon=(b.longitude-a.longitude)*rad;
 const h=Math.sin(dLat/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin(dLon/2)**2;
 return 6371.0088*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
}
export function safeBusinessUrl(value:string){return publicWebsite(value);}
export function shopMapLinks(b:Pick<DirectoryBusiness,'latitude'|'longitude'|'name'|'city'|'region'|'country'|'details'>){
 const destination=b.latitude!==null&&b.longitude!==null?b.latitude+','+b.longitude:[b.name,b.details.address,b.city,b.region,b.country].filter(Boolean).join(', ');
 return {directions:'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(destination),map:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(destination),apple:'https://maps.apple.com/?daddr='+encodeURIComponent(destination)};
}
export function safePhoto(value:string){
 const safe=safeBusinessUrl(value);if(!safe)return '';
 const url=new URL(safe);
 return url.protocol==='https:'&&!url.search&&/\.(jpe?g|png|webp)$/i.test(url.pathname)?safe:'';
}
export function businessPhotoSources(value:string){
 const src=safePhoto(value);
 if(!src)return {src:''};
 if(new URL(src).hostname!=='images.squarespace-cdn.com')return {src};
 return {src:src+'?format=750w',srcSet:src+'?format=500w 500w, '+src+'?format=750w 750w, '+src+'?format=1500w 1500w',sizes:'(max-width: 580px) 100vw, (max-width: 900px) 50vw, 33vw'};
}
export function evidenceReasons(b:DirectoryBusiness,filters:Partial<DirectoryFilters>={}){
 const reasons:string[]=[];
 if(filters.chassis&&b.experience_chassis.includes(filters.chassis))reasons.push(filters.chassis.toUpperCase()+' work reported by an owner');
 else if(filters.chassis&&b.details.chassis.includes(filters.chassis))reasons.push(filters.chassis.toUpperCase()+' experience listed by the business');
 if(filters.service&&b.experience_services.includes(filters.service))reasons.push((specialistServices[filters.service as keyof typeof specialistServices]||filters.service)+' work reported by an owner');
 if(!reasons.length){
  if(b.origin==='openstreetmap')reasons.push('Map listing · BMW experience unconfirmed');
  else if(b.details.manufacturers.includes('bmw'))reasons.push('BMW work listed on the business website');
  else if(/german|european|bavarian|bimmer|bmw/i.test(b.name))reasons.push('Specialty advertised in business name · experience unconfirmed');
  else if(b.origin==='business_website')reasons.push('Services listed on the business website');
  else reasons.push('Community-suggested business');
 }
 return reasons;
}
export function specialistPriority(b:DirectoryBusiness){
 if(b.details.business_type==='dealership'||b.details.categories.includes('dealership'))return 4;
 if(b.featured_radius_km&&b.distance_km!=null&&b.distance_km<=b.featured_radius_km)return 0;
 if(b.details.manufacturers.includes('bmw')||b.experience_chassis.length||b.details.categories.includes('bmw'))return 1;
 if(b.details.categories.includes('european')||b.details.manufacturers.some(m=>['mini','mercedes-benz','audi','volkswagen','porsche','volvo','saab'].includes(m))||/german|european|bavarian|bimmer|bmw/i.test(b.name))return 2;
 return 3;
}
export function businessSummary(b:DirectoryBusiness){
 if(b.details.description)return b.details.description;
 const type=b.details.business_type==='dealership'?'Dealership':b.details.business_type==='independent'?'Independent workshop':'Automotive business';
 const services=b.details.services.map(id=>specialistServices[id as keyof typeof specialistServices]||id).slice(0,4);
 const makes=b.details.manufacturers.map(id=>id.toUpperCase()).slice(0,4);
 return type+(services.length?' offering '+services.join(', '):'')+(makes.length?'. Listed makes: '+makes.join(', ')+'.':services.length?'. Vehicle experience has not been added yet.':'. Contact the business to confirm services and vehicle experience.');
}
export function rankSpecialists(businesses:DirectoryBusiness[],filters:DirectoryFilters){
 const matches=businesses.filter(b=>{
  const d=b.details,allChassis=[...d.chassis,...b.experience_chassis],allServices=[...d.services,...b.experience_services];
  if(filters.scope==='exact'&&filters.chassis&&!allChassis.includes(filters.chassis))return false;
  if(filters.scope==='bmw'&&!d.manufacturers.includes('bmw')&&!allChassis.some(c=>/^e\d+$/i.test(c)))return false;
  if(filters.scope==='european'&&!d.manufacturers.some(m=>['bmw','mini','mercedes-benz','audi','volkswagen','porsche','volvo','saab'].includes(m))&&!allChassis.length)return false;
  if(filters.service&&!allServices.includes(filters.service))return false;
  if(filters.engine&&![...d.engines,...b.experience_engines].includes(filters.engine))return false;
  if(filters.manufacturer&&d.manufacturers.length&&!d.manufacturers.includes(filters.manufacturer)&&filters.scope!=='nearby')return false;
  if(filters.minimum_rating&&(!b.average_rating||b.average_rating<filters.minimum_rating)||filters.has_reviews&&!b.review_count||filters.has_website&&!b.details.website||filters.has_phone&&!b.details.phone)return false;
  if((filters.recommended&&!b.recommendations)||(filters.owner_verified&&!b.owner_verified))return false;
  return true;
 });
 const score=(b:DirectoryBusiness)=>
  (filters.chassis&&b.experience_chassis.includes(filters.chassis)?45:filters.chassis&&b.details.chassis.includes(filters.chassis)?30:0)+
  (filters.service&&b.experience_services.includes(filters.service)?25:filters.service&&b.details.services.includes(filters.service)?15:0)+
  (filters.engine&&[...b.details.engines,...b.experience_engines].includes(filters.engine)?15:0)+
  (b.details.manufacturers.includes(filters.manufacturer||'bmw')?10:0)+Math.min(b.recommendations,10)*2+
  (b.origin==='business_website'?3:0)-(b.distance_km||0)/10;
 return [...matches].sort((a,b)=>specialistPriority(a)-specialistPriority(b)||
  (filters.sort==='distance'?(a.distance_km??Infinity)-(b.distance_km??Infinity):filters.sort==='recommendations'?b.recommendations-a.recommendations:score(b)-score(a))||
  (a.distance_km??Infinity)-(b.distance_km??Infinity)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}
export function specialistFinderHref(series:string,service='',engine=''){
 const params=new URLSearchParams({series});if(service)params.set('service',service);if(engine)params.set('engine',engine);
 return '/community/specialists?'+params;
}
export function specialistServiceForSystem(system:string){
 const value=system.toLowerCase();
 if(/electri|wiring|charging|starting|battery/.test(value))return 'electrical';
 if(/transmission|gearbox|clutch|drivetrain|driveshaft|differential/.test(value))return 'transmission';
 if(/brake/.test(value))return 'brakes';
 if(/steering/.test(value))return 'steering';
 if(/suspension|strut|shock|wheel bearing/.test(value))return 'suspension';
 if(/cool|overheat|thermostat|water pump/.test(value))return 'cooling';
 if(/engine/.test(value))return 'engine';
 if(/body|paint|panel/.test(value))return 'bodywork';
 if(/interior|trim|seat/.test(value))return 'interior';
 return 'diagnostics';
}

import {z} from 'zod';
import backend,{demoBackend} from './backend';
import {businessSchema,profileSchema,type SearchPoint} from '../domain/specialist-directory';
import {specialists} from '../community/specialists';
import {distanceKm,rankSpecialists,type DirectoryFilters} from '../domain/specialist-directory';
const results=z.object({businesses:z.array(businessSchema).max(160),featured:z.array(businessSchema).max(4).optional(),provider:z.string().optional(),discovery:z.string().optional(),truncated:z.boolean().optional(),has_more:z.boolean().optional(),offset:z.number().optional(),limit:z.number().optional(),attribution:z.string().optional()});
const defaultFilters:DirectoryFilters={query:'',category:'',service:'',chassis:'',engine:'',manufacturer:'',scope:'nearby',sort:'relevance',business_type:'',classic:false,recommended:false,owner_verified:false};
const offlineBusinesses=specialists.map((b,index)=>businessSchema.parse({
 id:'53500000-0000-4000-8000-'+String(index+1).padStart(12,'0'),slug:b.id,name:b.name,city:b.city,region:b.region,country:b.country,
 latitude:index===0?36.0284051:index===1?51.0547213:null,longitude:index===0?-79.8001731:index===1?0.0169399:null,
 details:{website:b.url,description:b.description,categories:['bmw','repair',...(index<2?['restoration']:[])],services:index===0?['maintenance','restoration','engine','transmission']:index===1?['maintenance','restoration']:['maintenance','diagnostics','brakes','suspension'],manufacturers:['bmw'],source_urls:b.sources,business_type:'independent',classic:index<2},
 origin:'business_website',state:'published',canonical_slug:null,owner_verified:false,checked_at:b.checked,updated_at:b.checked,recommendations:0,
}));
const locations=z.object({locations:z.array(z.object({latitude:z.number(),longitude:z.number(),label:z.string(),country_code:z.string().optional(),source:z.string().optional()})).max(5)});
export async function directoryRequest(action:'search'|'geocode'|'profile',body:Record<string,unknown>,signal?:AbortSignal){
 if(demoBackend)throw Error('Location search needs a configured directory backend.');
 const response=await fetch(backend.url+'/functions/v1/specialists/'+action,{method:'POST',headers:{'Content-Type':'application/json',apikey:backend.publishableKey},
  body:JSON.stringify(body),signal:signal||AbortSignal.timeout(30000),cache:'no-store'});
 let data:unknown;try{data=await response.json();}catch{throw Error('The directory is temporarily unavailable. Please try again.');}if(!response.ok){const failure=z.object({error:z.string()}).safeParse(data);throw Error(failure.success?failure.data.error:'The directory could not load.');}
 return data;
}
export const searchDirectory=async(filters:Record<string,unknown>,signal?:AbortSignal)=>{
 if(demoBackend){
  let businesses=offlineBusinesses.map(b=>({...b,distance_km:typeof filters.latitude==='number'&&typeof filters.longitude==='number'&&b.latitude!==null&&b.longitude!==null?distanceKm({latitude:filters.latitude,longitude:filters.longitude,label:''},{latitude:b.latitude,longitude:b.longitude,label:''}):null}));
  businesses=businesses.filter(b=>(typeof filters.latitude!=='number'||b.distance_km!==null&&b.distance_km<=Number(filters.radius_km||40))&&(!filters.query||[b.name,b.city,b.region,b.details.description].join(' ').toLowerCase().includes(String(filters.query).toLowerCase()))&&(!filters.category||b.details.categories.includes(String(filters.category)))&&(!filters.classic||b.details.classic)&&(!filters.business_type||b.details.business_type===filters.business_type));
  return results.parse({businesses:rankSpecialists(businesses,{...defaultFilters,...filters} as DirectoryFilters),discovery:'offline',has_more:false});
 }
 return results.parse(await directoryRequest('search',filters,signal));
};
export const geocodeDirectory=async(query:string,country:string,signal?:AbortSignal,kind='locality'):Promise<SearchPoint[]>=>locations.parse(await directoryRequest('geocode',{query,country,kind},signal)).locations;
export const loadBusiness=async(slug:string,signal?:AbortSignal,review_offset=0,review_sort='recent')=>{
 if(demoBackend)return profileSchema.parse({...offlineBusinesses.find(b=>b.slug===slug),experiences:[]});
 return z.object({business:profileSchema}).parse(await directoryRequest('profile',{slug,review_offset,review_sort},signal)).business;
};

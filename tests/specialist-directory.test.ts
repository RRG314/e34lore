import {describe,it,expect,vi} from 'vitest';
import {geoapifyProvider,openStreetMapProvider,osmBusiness,publicWebsite} from '../supabase/functions/specialists/providers.mjs';
import {specialistService} from '../supabase/functions/specialists/core.mjs';
import {distanceKm,businessSchema,businessPhotoSources,rankSpecialists,specialistFinderHref,specialistServiceForSystem,shopMapLinks,type DirectoryFilters} from '../src/domain/specialist-directory';
const filters:DirectoryFilters={query:'',category:'',service:'',chassis:'e34',engine:'',manufacturer:'bmw',scope:'nearby',sort:'relevance',business_type:'',classic:false,recommended:false,owner_verified:false};
const business=(extra:Record<string,unknown>={})=>businessSchema.parse({id:'53500000-0000-4000-8000-000000000001',slug:'test-workshop',name:'Town Garage',city:'Town',region:'',country:'US',latitude:39,longitude:-77,details:{},origin:'openstreetmap',state:'published',canonical_slug:null,owner_verified:false,checked_at:null,updated_at:'2026-11-30',recommendations:0,...extra});
describe('specialist evidence and geography',()=>{
 it('accepts a bounded workshop gallery with optional registered model references',()=>{
  const photo={url:'https://shop.example/car.jpg',credit:'Photo: Workshop',source:'https://shop.example/build',caption:'Customer car',model_reference:'custom-e92-335i'};
  const gallery=Array.from({length:12},()=>photo);
  expect(business({details:{photos:gallery}}).details.photos).toHaveLength(12);
  expect(()=>business({details:{photos:[...gallery,photo]}})).toThrow();
  expect(()=>business({details:{photos:[{...photo,model_reference:'https://example.com/private'}]}})).toThrow();
  expect(business({details:{photos:[{url:photo.url,credit:photo.credit,source:photo.source}]}}).details.photos[0].model_reference).toBeNull();
 });
 it('requests smaller source-CDN photos without accepting credentials or signed links',()=>{
  const image='https://images.squarespace-cdn.com/content/v1/site/car.jpg';
  expect(businessPhotoSources(image).src).toBe(image+'?format=750w');
  expect(businessPhotoSources(image).srcSet).toContain('1500w');
  expect(businessPhotoSources('https://shop.example/car.jpg')).toEqual({src:'https://shop.example/car.jpg'});
  expect(businessPhotoSources(image+'?token=private').src).toBe('');
  expect(businessPhotoSources('https://user:password@shop.example/car.jpg').src).toBe('');
 });
 it('ranks documented owner work above a BMW keyword without evidence',()=>{
  const unknown=business({name:'BMW Specialist Marketing',id:'53500000-0000-4000-8000-000000000002'});
  const known=business({experience_chassis:['e34'],experience_services:['electrical'],recommendations:1});
  expect(rankSpecialists([unknown,known],filters)[0].name).toBe('Town Garage');
  expect(rankSpecialists([unknown,known],{...filters,scope:'exact'})).toEqual([known]);
 });
 it('keeps unknown shops in broad searches but respects explicit recommendation filters',()=>{
  expect(rankSpecialists([business()],filters)).toHaveLength(1);
  expect(rankSpecialists([business()],{...filters,recommended:true})).toHaveLength(0);
 });
 it('keeps European workshops before general shops and dealers last even when nearer',()=>{
  const dealer=business({name:'BMW Dealer',distance_km:1,details:{manufacturers:['bmw'],business_type:'dealership'}});
  const european=business({name:'European Motors',distance_km:20});const general=business({name:'Town Repairs',distance_km:2});
  expect(rankSpecialists([dealer,general,european],{...filters,sort:'distance'}).map(b=>b.name)).toEqual(['European Motors','Town Repairs','BMW Dealer']);
 });
 it('offers useful contact and rating filters without treating missing ratings as zero',()=>{
  expect(rankSpecialists([business()],{...filters,minimum_rating:4})).toHaveLength(0);
  expect(rankSpecialists([business()],{...filters,has_phone:true})).toHaveLength(0);
  const known=business({average_rating:4.5,review_count:2,details:{phone:'+14105550100'}});
  expect(rankSpecialists([known],{...filters,minimum_rating:4,has_reviews:true,has_phone:true})).toEqual([known]);
 });
 it('uses the business destination for directions without including visitor coordinates',()=>{
  const links=shopMapLinks(business());expect(links.directions).toBe('https://www.google.com/maps/dir/?api=1&destination=39%2C-77');expect(links.apple).toContain('daddr=39%2C-77');
 });
 it('handles the dateline and polar distances',()=>{
  expect(distanceKm({latitude:0,longitude:179.9,label:''},{latitude:0,longitude:-179.9,label:''})).toBeCloseTo(22.239,2);
  expect(distanceKm({latitude:90,longitude:0,label:''},{latitude:90,longitude:180,label:''})).toBeLessThan(.00001);
 });
 it('passes only service and vehicle context in specialist links',()=>{
  expect(specialistFinderHref('e30',specialistServiceForSystem('Cooling system'),'M20')).toBe('/community/specialists?series=e30&service=cooling&engine=M20');
 });
});
describe('authorized data conversion',()=>{
 it('never infers chassis expertise or independent ownership from a shop name',()=>{
  const b=osmBusiness({type:'node',id:1,lat:39,lon:-77,tags:{name:'BMW E34 Electrical',shop:'car_repair'}});
  expect(b?.details.chassis).toEqual([]);expect(b?.details.engines).toEqual([]);expect(b?.details.manufacturers).toEqual([]);expect(b?.details.business_type).toBe('unknown');
 });
 it('normalizes international makes and excludes service-chain names',()=>{
  const base={type:'node',id:1,lat:51,lon:0,tags:{name:'Tates Citroën',shop:'car_repair',brand:'Citroën'}};
  expect(osmBusiness(base)?.details.manufacturers).toEqual(['citroen']);
  expect(osmBusiness({...base,tags:{...base.tags,brand:'HiQ Tyres & Autocare'}})?.details.manufacturers).toEqual([]);
 });
 it('rejects unsafe website and photo hosts',()=>{
  for(const u of ['javascript:alert(1)','https://127.0.0.1/a.jpg','http://172.16.0.2/','https://[::1]/','https://user:pass@example.org/','https://host.internal/','https://example.org:8443/'])expect(publicWebsite(u)).toBe('');
  expect(publicWebsite('https://shop.example.org/services')).toBe('https://shop.example.org/services');
 });
 it('accepts current Nominatim postcode fields and omits house addresses',async()=>{
  const fetcher=vi.fn(async()=>new Response(JSON.stringify([{category:'place',type:'postcode',lat:'39.56217',lon:'-76.98835',display_name:'21157, Westminster',address:{country_code:'us'}},{class:'place',lat:'39',lon:'-77',address:{house_number:'1'}}])));
  const p=openStreetMapProvider({fetcher});const rows=await p.geocode('21157','us');
  expect(rows).toEqual([{label:'21157, Westminster',latitude:39.5622,longitude:-76.9883,country_code:'US',source:'OpenStreetMap / Nominatim'}]);
  expect(fetcher).toHaveBeenCalledTimes(1);
 });
 it('bounds discoveries, retains source identifiers and reports truncation',async()=>{
  const fetcher=vi.fn(async()=>new Response(JSON.stringify({elements:Array.from({length:161},(_,i)=>({type:'node',id:i+1,lat:39,lon:-77,tags:{name:'Garage '+i,shop:'car_repair'}}))})));
  const r=await openStreetMapProvider({fetcher}).places(39,-77,40);
  expect(r.businesses).toHaveLength(160);expect(r.truncated).toBe(true);expect(r.businesses[0]?.details.source_urls).toEqual(['https://www.openstreetmap.org/node/1']);
 });
});
function fixture(){
 const store={cacheGet:vi.fn(async()=>null as unknown),cachePut:vi.fn(),claim:vi.fn(async()=>true),release:vi.fn(),import:vi.fn(),search:vi.fn(async()=>({businesses:[business()]})),profile:vi.fn(async()=>null)};
 const provider={geocode:vi.fn(async()=>[]),places:vi.fn(async()=>({businesses:[],truncated:false})),business:vi.fn(async()=>null)};
 const request=(action:string,body:unknown,origin='https://e34lore.com')=>new Request('https://directory.example/functions/v1/specialists/'+action,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
 return {store,provider,request,run:(action:string,body:unknown,origin?:string)=>specialistService(request(action,body,origin),{store,provider,origins:['https://e34lore.com']})};
}
describe('public directory service',()=>{
 it('passes profile pagination and review ordering to the store',async()=>{const f=fixture();await f.run('profile',{slug:'town-garage',review_offset:25,review_sort:'lowest'});expect(f.store.profile).toHaveBeenCalledWith('town-garage',25,'lowest');expect((await f.run('profile',{slug:'town-garage',review_sort:'invalid'})).status).toBe(400);});
 it('keeps exact business-address lookups distinct from locality geocoding',async()=>{const f=fixture();await f.run('geocode',{query:'123 Public Street, Town',kind:'business'});expect(f.provider.geocode).toHaveBeenCalledWith('123 Public Street, Town','','business');});

 it('rejects cross-origin and malformed requests before provider calls',async()=>{
  const f=fixture();expect((await f.run('search',{},'https://other.example')).status).toBe(403);
  expect((await f.run('search',null)).status).toBe(400);expect((await f.run('search',{latitude:NaN,longitude:0})).status).toBe(400);
  expect((await f.run('search',{radius_km:401})).status).toBe(400);expect(f.provider.places).not.toHaveBeenCalled();
 });
 it('uses cached locations without consuming a provider slot',async()=>{
  const f=fixture();f.store.cacheGet.mockResolvedValue([{label:'Town',latitude:39,longitude:-77}]);
  expect((await f.run('geocode',{query:'Town'})).status).toBe(200);expect(f.store.claim).not.toHaveBeenCalled();expect(f.provider.geocode).not.toHaveBeenCalled();
 });
 it('serializes provider work and releases a failed request',async()=>{
  const f=fixture();f.provider.places.mockRejectedValueOnce(Error('provider unavailable'));
  const r=await f.run('search',{latitude:39,longitude:-77,radius_km:25});const body=await r.json() as {discovery:string;businesses:unknown[]};
  expect(r.status).toBe(200);expect(body.discovery).toBe('unavailable');expect(body.businesses).toHaveLength(1);expect(f.store.release).toHaveBeenCalledWith('places');
 });
 it('keeps saved listings available if source ingestion fails',async()=>{
  const f=fixture();f.store.import.mockRejectedValueOnce(Error('invalid source row'));const r=await f.run('search',{latitude:39,longitude:-77});expect(r.status).toBe(200);expect((await r.json() as {discovery:string}).discovery).toBe('unavailable');
 });
 it('returns known listings when daily provider limits have been reached',async()=>{
  const f=fixture();f.store.claim.mockResolvedValue(false);const r=await f.run('search',{latitude:39,longitude:-77});
  expect((await r.json() as {discovery:string}).discovery).toBe('limited');expect(f.provider.places).not.toHaveBeenCalled();
 });
});

describe('Geoapify discovery',()=>{
 it('keeps API keys on server requests and maps source identities consistently',async()=>{
  const fetcher=vi.fn(async()=>new Response(JSON.stringify({features:[{properties:{name:'Town Repair',lat:39,lon:-77,city:'Town',country:'US',datasource:{sourcename:'openstreetmap',raw:{osm_type:'n',osm_id:123,shop:'car_repair'}}}}]})));
  const found=await geoapifyProvider({apiKey:'server-only-fixture-key',fetcher}).places(39,-77,10);
  expect(found.businesses[0]?.slug).toBe('osm-node-123');expect(JSON.stringify(found)).not.toContain('server-only-fixture-key');
  expect(found.businesses[0]?.details.source_urls).toEqual(['https://www.openstreetmap.org/node/123','https://www.geoapify.com/']);
 });
 it('limits geocoding to towns and postcodes, without sending device coordinates',async()=>{
  let requested='';const fetcher=vi.fn(async url=>{requested=String(url);return new Response(JSON.stringify({results:[{lat:39,lon:-77,formatted:'Town, US',country_code:'us'}]}));});
  const rows=await geoapifyProvider({apiKey:'server-only-fixture-key',fetcher}).geocode('Town','us');
  expect(rows[0]?.source).toBe('Geoapify / OpenStreetMap');expect(new URL(requested).searchParams.get('type')).toBe('locality');expect(new URL(requested).searchParams.has('bias')).toBe(false);
 });
});

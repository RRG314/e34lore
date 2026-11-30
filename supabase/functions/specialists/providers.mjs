import {boundedBody} from '../_shared/request.mjs';

export const directoryProviderDefaults={
  geocode:'https://nominatim.openstreetmap.org/search',
  places:'https://overpass.private.coffee/api/interpreter',
  userAgent:'E34Lore-SpecialistFinder/1.0 (+https://e34lore.com/support)',
};
export function publicWebsite(input){
  try{
    const url=new URL(input);
    if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.href.length>600||url.port||
      !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(url.hostname)||
      /^[\d.]+$/.test(url.hostname)||/\.(localhost|local|internal|invalid|test)$/i.test(url.hostname))return '';
    return url.href;
  }catch{return '';}
}
const text=(value,max=180)=>typeof value==='string'?value.trim().slice(0,max):'';
const yes=value=>['yes','true','1'].includes(String(value).toLowerCase());
const vehicleManufacturers=new Set('bmw mini mercedes-benz audi volkswagen porsche volvo saab citroen peugeot renault fiat ford toyota lexus honda acura nissan infiniti mazda mitsubishi subaru suzuki kia hyundai skoda seat cupra opel vauxhall jaguar land-rover alfa-romeo tesla chevrolet gmc buick cadillac chrysler dodge jeep ram smart bentley rolls-royce ferrari maserati lamborghini aston-martin'.split(' '));
export function manufacturerId(value){
  const id=String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  return ({vw:'volkswagen',mercedes:'mercedes-benz'})[id]||id;
}
export function osmBusiness(element){
  const tags=element.tags||{},name=text(tags.name);
  const latitude=Number(element.lat??element.center?.lat),longitude=Number(element.lon??element.center?.lon);
  if(name.length<2||!['node','way','relation'].includes(element.type)||!Number.isSafeInteger(element.id)||element.id<1||
    !Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180||yes(tags.disused)||yes(tags.abandoned))return null;
  const categories=[],services=[];let businessType='unknown';
  const shop=tags.shop,craft=tags.craft;
  if(shop==='car_repair'||craft==='car_repair'){categories.push('repair');}
  if(shop==='car_parts'){categories.push('parts');businessType='supplier';}
  if(shop==='tyres'){categories.push('tyres-alignment');services.push('tyres');}
  if(shop==='car'){categories.push('dealership');businessType='dealership';}
  if(craft==='car_painter')categories.push('body-paint');
  if(craft==='upholsterer')categories.push('interior');
  if(['metal_construction','metalworks','machining'].includes(craft))categories.push('machine-shop');
  if(tags.industrial==='scrap_yard'||shop==='scrap_metal'){categories.push('salvage');businessType='salvage';}
  for(const [tag,id]of [['brakes','brakes'],['electrical','electrical'],['diagnostics','diagnostics'],['transmission','transmission'],['engine','engine'],['body_repair','bodywork'],['suspension','suspension'],['air_conditioning','air-conditioning']])
    if(yes(tags['service:vehicle:'+tag]))services.push(id);
  if(yes(tags['service:vehicle:restoration'])){categories.push('restoration');services.push('restoration');}
  if(yes(tags.mobile_mechanic)){categories.push('mobile');businessType='mobile';}
  if(!categories.length)return null;
  // Source tags describe a map listing, not independently confirmed expertise.
  const manufacturers=[...new Set(text(tags['service:vehicle:brand']||tags.brand||'',300).split(/[;,]/).map(manufacturerId).filter(id=>vehicleManufacturers.has(id)))].slice(0,12);
  const source='https://www.openstreetmap.org/'+element.type+'/'+element.id;
  return {slug:'osm-'+element.type+'-'+element.id,name,latitude,longitude,city:text(tags['addr:city'],120),
    region:text(tags['addr:state'],120),country:text(tags['addr:country'],80),details:{
      address:[tags['addr:housenumber'],tags['addr:street'],tags['addr:postcode']].filter(Boolean).join(' ').slice(0,300),
      phone:text(tags['contact:phone']||tags.phone,60),website:publicWebsite(tags['contact:website']||tags.website),
      description:'',hours:text(tags.opening_hours,600),categories:[...new Set(categories)],services:[...new Set(services)],manufacturers,
      chassis:[],engines:[],photos:[],source_urls:[source],business_type:businessType,classic:false,
    }};
}
async function readJson(response,max=1048576){
  if(!response.ok)throw Error('The location provider is unavailable');
  const request=new Request('https://directory.invalid/response',{method:'POST',headers:response.headers,body:response.body,duplex:'half'});
  const raw=await boundedBody(request,max,14000);
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
}
export function openStreetMapProvider(options={}){
  const config={...directoryProviderDefaults,...options};
  const fetcher=options.fetcher||fetch;
  const headers={'User-Agent':config.userAgent,Accept:'application/json'};
  return {
    name:'openstreetmap',
    async geocode(query,country='',kind='locality'){
      const url=new URL(config.geocode);url.searchParams.set('q',query);url.searchParams.set('format','jsonv2');
      url.searchParams.set('addressdetails','1');url.searchParams.set('limit','5');
      if(/^[a-z]{2}$/i.test(country))url.searchParams.set('countrycodes',country.toLowerCase());
      const result=await readJson(await fetcher(url,{headers,signal:AbortSignal.timeout(12000)}),262144);
      if(!Array.isArray(result))throw Error('The location provider returned an invalid result');
      return result.filter(row=>(kind==='business'||!row.address?.house_number&&['place','boundary'].includes(row.category||row.class))&&
        Number.isFinite(Number(row.lat))&&Number.isFinite(Number(row.lon))).slice(0,5).map(row=>({
          label:text(row.display_name,300),latitude:Number(Number(row.lat).toFixed(4)),longitude:Number(Number(row.lon).toFixed(4)),
          country_code:text(row.address?.country_code,2).toUpperCase(),source:'OpenStreetMap / Nominatim',
      }));
    },
    async places(latitude,longitude,radiusKm){
      const lat=Math.round(latitude*10)/10,lon=Math.round(longitude*10)/10;
      const radius=Math.ceil((radiusKm+16)*1000),area=`(around:${radius},${lat},${lon})`;
      const query=`[out:json][timeout:12][maxsize:1048576];(nwr["name"]["shop"~"^(car_repair|car_parts|tyres|car|scrap_metal)$"]${area};nwr["name"]["craft"~"^(car_repair|car_painter|upholsterer|metal_construction|metalworks|machining)$"]${area};nwr["name"]["industrial"="scrap_yard"]${area};);out center tags 161;`;
      const result=await readJson(await fetcher(config.places,{method:'POST',headers:{...headers,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({data:query}),signal:AbortSignal.timeout(14000)}));
      if(!Array.isArray(result.elements))throw Error('The business provider returned an invalid result');
      const businesses=result.elements.slice(0,160).map(osmBusiness).filter(Boolean);
      return {businesses,truncated:result.elements.length>160||!!result.remark,source:'OpenStreetMap',license:'ODbL 1.0',source_url:'https://www.openstreetmap.org/copyright'};
    },
    async business(slug){
      const match=/^osm-(node|way|relation)-([1-9][0-9]{0,13})$/.exec(slug);
      if(!match)return null;
      const query=`[out:json][timeout:8][maxsize:262144];${match[1]}(${match[2]});out center tags;`;
      const result=await readJson(await fetcher(config.places,{method:'POST',headers:{...headers,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({data:query}),signal:AbortSignal.timeout(10000)}),262144);
      return Array.isArray(result.elements)?osmBusiness(result.elements[0]||{}):null;
    },
  };
}

export function geoapifyProvider({apiKey,fetcher=fetch}){
  async function get(path,params){
    const url=new URL('https://api.geoapify.com'+path);
    url.search=new URLSearchParams({...params,apiKey});
    return readJson(await fetcher(url,{headers:{Accept:'application/json','User-Agent':directoryProviderDefaults.userAgent},signal:AbortSignal.timeout(15000)}));
  }
  return {
    name:'geoapify',
    canLookupBusiness:false,
    async geocode(query,country='',kind='locality'){
      const result=await get('/v1/geocode/search',{text:query,...(kind==='business'?{}:{type:'locality'}),format:'json',limit:'5',...(/^[a-z]{2}$/i.test(country)?{filter:'countrycode:'+country.toLowerCase()}:{})});
      if(!Array.isArray(result.results))throw Error('The location provider returned an invalid result');
      return result.results.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&(kind==='business'||!p.housenumber)).slice(0,5).map(p=>({label:text(p.formatted,300),latitude:Number(p.lat.toFixed(kind==='business'?6:4)),longitude:Number(p.lon.toFixed(kind==='business'?6:4)),country_code:text(p.country_code,2).toUpperCase(),source:'Geoapify / OpenStreetMap'}));
    },
    async places(latitude,longitude,radiusKm){
      const lat=Math.round(latitude*10)/10,lon=Math.round(longitude*10)/10;
      const result=await get('/v2/places',{categories:'service.vehicle.repair.car,commercial.vehicle',filter:`circle:${lon},${lat},${Math.ceil((radiusKm+16)*1000)}`,bias:`proximity:${lon},${lat}`,limit:'160'});
      if(!Array.isArray(result.features))throw Error('The business provider returned an invalid result');
      const businesses=result.features.slice(0,160).map(feature=>{
        const p=feature.properties||{},raw=p.datasource?.raw||{};
        if(p.datasource?.sourcename!=='openstreetmap')return null;
        const b=osmBusiness({type:({n:'node',w:'way',r:'relation'})[raw.osm_type]||raw.osm_type,id:Number(raw.osm_id),lat:p.lat,lon:p.lon,tags:{...raw,name:p.name||raw.name,
          shop:raw.shop||p.commercial?.type,'addr:city':p.city,'addr:state':p.state,'addr:country':p.country,'addr:street':p.street,'addr:postcode':p.postcode,
          'addr:housenumber':p.housenumber,website:raw.website||p.website||p.contact?.website,phone:raw.phone||p.contact?.phone,opening_hours:raw.opening_hours||p.opening_hours}});
        if(b)b.details.source_urls.push('https://www.geoapify.com/');return b;
      }).filter(Boolean);
      return {businesses,truncated:result.features.length>=160,source:'Geoapify / OpenStreetMap',license:'ODbL 1.0',source_url:'https://www.openstreetmap.org/copyright'};
    },
    async business(){return null;},
  };
}

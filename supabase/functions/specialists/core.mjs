import {boundedBody,RequestBodyError} from '../_shared/request.mjs';

const point=value=>typeof value==='number'&&Number.isFinite(value);
async function digest(text){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');}
export async function specialistService(request,{store,provider,origins,rateLimit=()=>true}){
  const origin=request.headers.get('origin');
  const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',Vary:'Origin',
    ...(origin&&origins.includes(origin)?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS'}:{})};
  const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers});
  if(origin&&!origins.includes(origin))return reply(403,{error:'This request is not allowed.'});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return reply(405,{error:'Use a directory search request.'});
  if(!rateLimit(request))return reply(429,{error:'Please wait before searching again.'});
  try{
    const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await boundedBody(request,4096)));
    if(!body||Array.isArray(body)||typeof body!=='object')return reply(400,{error:'Enter valid search information.'});
    const action=new URL(request.url).pathname.split('/').filter(Boolean).at(-1);
    if(action==='geocode'){
      const query=typeof body.query==='string'?body.query.trim():'';
      const kind=body.kind==='business'?'business':'locality';
      if(query.length<2||query.length>(kind==='business'?240:100)||/[@<>\x00-\x1f]/.test(query))return reply(400,{error:kind==='business'?'Enter the public business address.':'Enter a ZIP/postal code, city or region.'});
      const country=typeof body.country==='string'&&/^[a-z]{2}$/i.test(body.country)?body.country.toLowerCase():'';
      const key=(provider.name||'openstreetmap')+':location:'+kind+':'+await digest(country+':'+query.toLowerCase());
      const saved=await store.cacheGet(key);if(saved)return reply(200,{locations:saved});
      if(!await store.claim('geocode'))return reply(429,{error:'Location search is busy. Try again in a moment, or choose a point on the map.'});
      let locations;
      try{locations=await provider.geocode(query,country,kind);}finally{await store.release('geocode');}
      await store.cachePut(key,locations,2592000);return reply(200,{locations});
    }
    if(action==='search'){
      const {latitude:lat,longitude:lon}=body,radius=body.radius_km??40;
      if((lat!==undefined||lon!==undefined)&&(!point(lat)||!point(lon)||Math.abs(lat)>90||Math.abs(lon)>180))return reply(400,{error:'Choose a valid search location.'});
      if(!point(radius)||radius<1||radius>400)return reply(400,{error:'Choose a radius between 1 and 400 km.'});
      const filters={radius_km:radius,...(lat===undefined?{}:{latitude:lat,longitude:lon})};
      for(const key of ['query','category','service','chassis','engine','manufacturer','scope','sort','business_type']){
        if(body[key]!==undefined&&(typeof body[key]!=='string'||body[key].length>100))return reply(400,{error:'Check your search filters.'});
        if(body[key]!==undefined)filters[key]=body[key];
      }
      for(const key of ['classic','recommended','owner_verified','has_reviews','has_website','has_phone']){
        if(body[key]!==undefined&&typeof body[key]!=='boolean')return reply(400,{error:'Check your search filters.'});
        if(body[key]!==undefined)filters[key]=body[key];
      }
      if(body.minimum_rating!==undefined&&(!point(body.minimum_rating)||body.minimum_rating<0||body.minimum_rating>5))return reply(400,{error:'Choose a rating between 0 and 5.'});
      if(body.minimum_rating!==undefined)filters.minimum_rating=body.minimum_rating;
      for(const key of ['offset','limit']){
        if(body[key]!==undefined&&(!Number.isInteger(body[key])||body[key]<(key==='limit'?1:0)||body[key]>(key==='limit'?80:1000)))return reply(400,{error:'Choose a valid results page.'});
        if(body[key]!==undefined)filters[key]=body[key];
      }
      if(body.bounds!==undefined){
        const b=body.bounds;
        if(!b||!['north','south','west','east'].every(k=>point(b[k]))||b.south>b.north||Math.abs(b.north)>90||Math.abs(b.south)>90||Math.abs(b.west)>180||Math.abs(b.east)>180)return reply(400,{error:'Choose a valid map area.'});
        filters.bounds={south:b.south,north:b.north,west:b.west,east:b.east};
      }
      let discovery='not_requested',truncated=false;
      if(lat!==undefined){
        const key=`${provider.name||'openstreetmap'}:places:${Math.round(lat*10)/10}:${Math.round(lon*10)/10}:${Math.ceil(radius/10)*10}`;
        let found=await store.cacheGet(key);
        if(found)discovery='cached';
        else if(await store.claim('places')){
          try{found=await provider.places(lat,lon,Math.ceil(radius/10)*10);await store.cachePut(key,found,604800);discovery='loaded';}
          catch{discovery='unavailable';}
          finally{await store.release('places');}
        }else discovery='limited';
        if(found){
          try{const imported=await store.import(found.businesses);if(imported?.limited)discovery='limited';else if(imported?.skipped)discovery='partial';}
          catch{discovery='unavailable';}
          truncated=found.truncated;
        }
      }
      const result=await store.search(filters);
      return reply(200,{...result,discovery,truncated,provider:provider.name||'openstreetmap',attribution:'© OpenStreetMap contributors · ODbL 1.0'});
    }
    if(action==='profile'){
      const slug=typeof body.slug==='string'?body.slug:'';
      if(!/^[a-z0-9][a-z0-9-]{1,119}$/.test(slug))return reply(400,{error:'Choose a valid business.'});
      const offset=body.review_offset??0,sort=body.review_sort??'recent';
      if(!Number.isInteger(offset)||offset<0||offset>1000||!['recent','highest','lowest'].includes(sort))return reply(400,{error:'Choose a valid review page.'});
      let business=await store.profile(slug,offset,sort);
      if(!business&&provider.canLookupBusiness!==false&&/^osm-(node|way|relation)-[1-9][0-9]{0,13}$/.test(slug)&&await store.claim('places')){
        let found;
        try{found=await provider.business(slug);}finally{await store.release('places');}
        if(found){await store.import([found]);business=await store.profile(slug,offset,sort);}
      }
      return business?reply(200,{business}):reply(404,{error:'This business listing is not available.'});
    }
    return reply(404,{error:'Directory action not found.'});
  }catch(error){
    if(error instanceof RequestBodyError)return reply(error.status,{error:error.message});
    if(error instanceof SyntaxError||error instanceof TypeError)return reply(400,{error:'Check the search information and try again.'});
    return reply(503,{error:'The directory could not complete this request. Please try again.'});
  }
}

import {createClient} from 'npm:@supabase/supabase-js@2.119.0';
import {specialistService} from './core.mjs';
import {specialistStore} from './store.mjs';
import {geoapifyProvider,openStreetMapProvider} from './providers.mjs';

const clients=new Map<string,{start:number;count:number}>();
Deno.serve(async request=>{
 const now=Date.now(),ip=request.headers.get('cf-connecting-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]||'unknown';
 const rateLimit=()=>{
  if(clients.size>4096)clients.clear();
  const entry=clients.get(ip);
  if(!entry||now-entry.start>60000){clients.set(ip,{start:now,count:1});return true;}
  return ++entry.count<=30;
 };
 const url=Deno.env.get('SUPABASE_URL')||'',key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
 const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const apiKey=Deno.env.get('GEOAPIFY_API_KEY');
 const provider=apiKey?geoapifyProvider({apiKey}):openStreetMapProvider({
  geocode:Deno.env.get('DIRECTORY_GEOCODE_URL')||'https://nominatim.openstreetmap.org/search',
  places:Deno.env.get('DIRECTORY_PLACES_URL')||'https://overpass.private.coffee/api/interpreter',
 });
 return specialistService(request,{store:specialistStore(admin),provider,origins:['https://e34lore.com','https://www.e34lore.com'],rateLimit});
});

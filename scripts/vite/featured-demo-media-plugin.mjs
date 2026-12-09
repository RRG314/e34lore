import fs from 'node:fs';
import path from 'node:path';

/** Whitelisted reference images for the owner's local presentation preview. */
export function featuredDemoMedia(command){
 if(command!=='serve'||process.env.E34_BUILD_REVIEW!=='1')return null;
 const files=new Map();
 const photos={};
 const add=(slug,file,alt,credit,source)=>{
  const url='/__featured-demo-media/'+slug+'/'+path.basename(file);
  files.set(url,path.resolve(file));(photos[slug]??=[]).push({src:url,alt,credit,source});
 };
 for(const [file,alt]of [['IMG_4270.jpg','Custom E92 exterior'],['IMG_4282.jpg','Red leather interior and driver controls'],['IMG_4274.jpg','Single-turbo engine bay'],['IMG_4280.jpg','Rear bodywork and carbon trunk']])
  add('custom-e92-335i','work/e92-fim/references/'+file,alt,'Photo: Forced Induction Motorsport','https://www.fimotorsport.com/customer-builds/eddies-e92-335i');
 for(const [file,alt]of [['factory-profile.jpg','BMW 2002 Turbo side profile'],['factory-cabin.jpg','Period BMW 2002 Turbo cockpit'],['factory-engine.jpg','BMW M10 Turbo engine reference']])
  add('2002-turbo','work/2002-turbo/references/'+file,alt,'Reference: BMW M','https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-2002-turbo-e20.html');
 return{name:'featured-car-local-media',enforce:'pre',transform(code,id){if(id.split('?')[0].endsWith('/src/hero/featured-demo-media.ts'))return 'export const featuredPhotos='+JSON.stringify(photos)+';';},
  configureServer(server){server.middlewares.use((request,response,next)=>{
   const url=new URL(request.url||'/', 'http://localhost').pathname;if(!url.startsWith('/__featured-demo-media/'))return next();
   if(!['GET','HEAD'].includes(request.method)){response.writeHead(405).end();return;}
   const file=files.get(url);if(!file){response.writeHead(404).end();return;}
   try{const bytes=fs.readFileSync(file);response.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'});response.end(request.method==='HEAD'?undefined:bytes);}catch{response.writeHead(404).end();}
  });}
 };
}

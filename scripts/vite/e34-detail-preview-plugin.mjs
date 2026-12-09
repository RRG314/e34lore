import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

export function localE34Detail(command) {
  if(command!=='serve')return null;
  const root=path.resolve('work/e34-detail-candidate'),filename=path.join(root,'review.json');
  if(!fs.existsSync(filename))return null;
  const receipt=JSON.parse(fs.readFileSync(filename,'utf8'));
  const accepted=new Set(['e34-530i-touring-manual','e34-530i-touring-automatic','e34-525i-sedan-automatic']);
  const files=new Map();
  const releases=[...receipt.releases,...(receipt.archives??[])];
  if(releases.length>103)throw Error('Too many E34 detail archives');
  for(const r of releases) {
    if(!accepted.has(r.id)||!Number.isSafeInteger(r.revision)||r.revision<1000||
      r.manifestUrl!==`/models/e34-lore/r${r.revision}/manifest.${r.sha256}.json`)throw Error('Invalid E34 detail receipt');
  }
  for(const file of receipt.files) {
    if(!/^[a-f0-9]{64}$/.test(file.sha256)||file.file!==path.basename(file.file)||
      !new RegExp('^(?:manifest\\.)?'+file.sha256+'\\.(?:json|glb)$').test(file.file)||
      !/^\/models\/e34-lore\/r[1-9]\d*\//.test(file.url)||file.url.split('/').at(-1)!==file.file)
      throw Error('Invalid E34 detail asset');
    files.set(file.url,file);
  }
  for(const r of releases)if(files.get(r.manifestUrl)?.sha256!==r.sha256)throw Error('Missing E34 detail manifest');
  const moduleId='\0local-e34-detail';
  return {
    name:'e34-detail-preview',enforce:'pre',
    resolveId(source,importer){if(importer&&source.endsWith('/local-e34-detail'))return moduleId;},
    load(source){if(source===moduleId)return 'export default '+JSON.stringify(receipt.releases)+';export const localE34DetailArchives='+JSON.stringify(receipt.archives??[])+';';},
    configureServer(server){
      const changed=(now,old)=>{if(now.mtimeMs>0&&now.mtimeMs!==old.mtimeMs)void server.restart();};
      fs.watchFile(filename,{persistent:false,interval:1000},changed);
      server.httpServer?.once('close',()=>fs.unwatchFile(filename,changed));
      server.middlewares.use((req,res,next)=>{
        const file=files.get(new URL(req.url||'/','http://localhost').pathname);if(!file)return next();
        if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
        try {
          const bytes=fs.readFileSync(path.join(root,file.file));
          if(createHash('sha256').update(bytes).digest('hex')!==file.sha256){res.writeHead(409).end();return;}
          res.setHeader('Content-Type',file.file.endsWith('.json')?'application/json':'model/gltf-binary');
          res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
          res.end(req.method==='HEAD'?undefined:bytes);
        }catch{res.writeHead(404).end();}
      });
    },
  };
}

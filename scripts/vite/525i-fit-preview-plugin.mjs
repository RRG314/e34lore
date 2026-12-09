// Generated 525i fit study is served locally; the release reference stays pinned.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

export function local525iFit(command) {
  if(command!=='serve')return null;
  const root=path.resolve('work/525i-service-candidate');
  const filename=path.join(root,'fit-review.json');
  if(!fs.existsSync(filename))return null;
  const receipt=JSON.parse(fs.readFileSync(filename,'utf8'));
  const release=JSON.parse(fs.readFileSync('data/digital-twin/525i-service-release.json','utf8'));
  if(receipt.release.id===release.id&&receipt.release.revision<=release.revision)return null;
  const archives=receipt.archives ?? [];
  const files=new Map();
  const valid=/^(?:manifest\.)?[a-f0-9]{64}\.(?:json|glb)$/;
  for(const entry of [receipt,...archives]) {
    if(entry.release.id!==release.id || !Number.isSafeInteger(entry.release.revision))throw Error('Invalid local 525i reference');
    const prefix='/models/e34-lore/r'+entry.release.revision+'/';
    for(const file of entry.files) {
      if(!valid.test(file.file)||file.url!==prefix+file.file||!file.file.includes(file.sha256))throw Error('Invalid local 525i asset');
      files.set(file.url,file);
    }
    if(!files.has(entry.release.manifestUrl))throw Error('Missing local 525i manifest');
  }
  const id='\0local-525i-fit-preview';
  return {
    name:'e34-525i-fit-preview',
    enforce:'pre',
    resolveId(source,importer){if(importer&&source.endsWith('/local-reference-candidate'))return id;},
    load(source){if(source===id)return 'export default '+JSON.stringify(receipt.release)+';export const localGeometryChecks=[];export const localReferenceArchives='+JSON.stringify(archives.map(entry=>entry.release))+';';},
    configureServer(server){
      // Generated work folders are excluded from Vite's source watcher.
      const changed=(current,previous)=>{
        if(current.mtimeMs>0&&current.mtimeMs!==previous.mtimeMs)void server.restart();
      };
      fs.watchFile(filename,{persistent:false,interval:1000},changed);
      server.httpServer?.once('close',()=>fs.unwatchFile(filename,changed));
      server.middlewares.use((req,res,next)=>{
        const file=files.get(new URL(req.url||'/','http://localhost').pathname);
        if(!file)return next();
        if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
        try{
          const bytes=fs.readFileSync(path.join(root,file.file));
          if(createHash('sha256').update(bytes).digest('hex')!==file.sha256){res.writeHead(409).end();return;}
          res.setHeader('Content-Type',file.file.endsWith('.json')?'application/json':'model/gltf-binary');
          res.setHeader('Cache-Control','no-store');
          res.setHeader('X-Content-Type-Options','nosniff');
          res.end(req.method==='HEAD'?undefined:bytes);
        }catch{res.writeHead(404).end();}
      });
    },
  };
}

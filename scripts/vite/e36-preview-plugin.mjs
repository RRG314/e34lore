import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

export function e36PreviewPlugin(command){
  if(command!=='serve'||process.env.E34_E36_BUILD!=='1')return null;
  const root=path.resolve('work/e36/model'),receiptFile=path.join(root,'review.json');
  if(!fs.existsSync(receiptFile))throw Error('Generate the E36 reference before enabling its preview');
  const receipt=JSON.parse(fs.readFileSync(receiptFile,'utf8')),files=new Map();
  if(receipt.release.id!=='e36-325i-coupe-manual')throw Error('Invalid E36 reference identity');
  for(const asset of receipt.files){
    if(!/^\/(?:models\/e36-lore|catalog\/workshop\/e36-325i-coupe-1995)\/r[1-9]\d*\/(?:manifest\.)?[a-f0-9]{64}\.(?:glb|json)$/.test(asset.url)||!asset.url.includes(asset.sha256)||asset.bytes>8*1024*1024)throw Error('Invalid E36 asset receipt');
    const bytes=fs.readFileSync(root+asset.url);
    if(bytes.length!==asset.bytes||createHash('sha256').update(bytes).digest('hex')!==asset.sha256)throw Error('E36 asset hash mismatch');
    files.set(asset.url,asset);
  }
  if(!files.has(receipt.release.manifestUrl))throw Error('Missing E36 manifest');
  const id='\0e36-local-reference';
  return{name:'e36-reference-preview',enforce:'pre',
    resolveId(source,importer){if(importer&&source.endsWith('/local-e36-reference'))return id;},
    load(source){if(source===id)return 'export default '+JSON.stringify(receipt.release)+';';},
    configureServer(server){
      server.watcher.add(receiptFile);
      server.watcher.on('change',changed=>{if(path.resolve(changed)===receiptFile)void server.restart();});
      server.middlewares.use((req,res,next)=>{
      const pathname=new URL(req.url||'/','http://localhost').pathname;
      if(pathname==='/brand/e36-grille.svg'){
        if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
        const bytes=fs.readFileSync('public/brand/e36-grille.svg');
        res.setHeader('Content-Type','image/svg+xml');res.setHeader('Cache-Control','no-cache');res.setHeader('X-Content-Type-Options','nosniff');
        res.end(req.method==='HEAD'?undefined:bytes);return;
      }
      const asset=files.get(pathname);if(!asset)return next();
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
      res.setHeader('Content-Type',asset.url.endsWith('.glb')?'model/gltf-binary':'application/json');res.setHeader('Cache-Control','public,max-age=31536000,immutable');
      res.setHeader('Content-Length',asset.bytes);res.setHeader('X-Content-Type-Options','nosniff');if(req.method==='HEAD'){res.end();return;}fs.createReadStream(root+asset.url).on('error',()=>res.destroy()).pipe(res);
    });},
  };
}

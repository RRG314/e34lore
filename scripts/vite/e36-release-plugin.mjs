import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const pinFile='data/digital-twin/e36-reference.json';
const assetPattern=/^\/(?:models\/e36-lore|catalog\/workshop\/e36-325i-coupe-1995)\/r[1-9]\d*\/(?:manifest\.)?[a-f0-9]{64}\.(?:glb|json)$/;
export const e36ReleaseEnabled=()=>process.env.E34_E36_BUILD==='1';

export function readE36Asset(root,asset){
  if(!assetPattern.test(asset.url)||!/^[a-f0-9]{64}$/.test(asset.sha256)||!asset.url.includes(asset.sha256)
      ||!Number.isSafeInteger(asset.bytes)||asset.bytes<1||asset.bytes>8*1024*1024)
    throw Error('Invalid E36 reference asset');
  const bytes=fs.readFileSync(root+asset.url);
  if(bytes.length!==asset.bytes||createHash('sha256').update(bytes).digest('hex')!==asset.sha256)
    throw Error('E36 reference asset does not match its pin: '+asset.url);
  return bytes;
}

export function checkedE36Reference(root,release){
  if(release.id!=='e36-325i-coupe-manual'||!Number.isSafeInteger(release.revision)||release.revision<53
      ||!/^[a-f0-9]{64}$/.test(release.sha256)
      ||release.contextId!=='e36-context-fb40ef3b486452dc06c15049'
      ||release.manifestUrl!=='/models/e36-lore/r'+release.revision+'/manifest.'+release.sha256+'.json')
    throw Error('Invalid E36 reference pin');
  const manifestAsset={url:release.manifestUrl,sha256:release.sha256,bytes:fs.statSync(root+release.manifestUrl).size};
  const model=JSON.parse(readE36Asset(root,manifestAsset));
  if(model.id!==release.id||model.revision!==release.revision||model.catalog?.context?.id!==release.contextId
      ||!model.cabin||!model.assets?.length||!model.openingPanels?.length)
    throw Error('E36 reference identity or coverage mismatch');
  const files=[manifestAsset,...model.assets,...Object.values(model.catalog.assemblies),model.catalog.search];
  const byUrl=new Map();
  for(const asset of files){readE36Asset(root,asset);byUrl.set(asset.url,asset);}
  if(model.assets.reduce((bytes,asset)=>bytes+asset.bytes,0)>24*1024*1024)
    throw Error('E36 reference exceeds the vehicle download budget');
  return {model,files:[...byUrl.values()]};
}

export function e36ReleasePlugin(command,content){
  if(!e36ReleaseEnabled())return null;
  const preview=command==='serve';
  if(!preview&&!content.release)throw Error('An E36 release build requires the reviewed release asset pack');
  const candidate=preview&&process.env.E34_E36_PREVIEW_ROOT;
  const root=candidate?path.resolve(candidate):content.publicDir;
  const referenceFile=candidate?path.join(root,'review.json'):pinFile;
  const document=JSON.parse(fs.readFileSync(referenceFile,'utf8'));
  const release=candidate?document.release:document;
  const {files}=checkedE36Reference(root,release),byUrl=new Map(files.map(asset=>[asset.url,asset]));
  const id='\0e36-vehicle-reference';
  return {name:'e36-vehicle-reference',enforce:'pre',
    resolveId(source,importer){if(importer&&source.endsWith('/local-e36-reference'))return id;},
    load(source){if(source===id)return 'export default '+JSON.stringify(release)+';';},
    configureServer(server){
      const inputs=[referenceFile,pinFile].map(file=>path.resolve(file));
      server.watcher.add(inputs);
      server.watcher.on('change',changed=>{if(inputs.includes(path.resolve(changed)))void server.restart();});
      server.middlewares.use((req,res,next)=>{
        const pathname=new URL(req.url||'/','http://localhost').pathname;
        const brand=pathname==='/brand/e36-grille.svg';
        const asset=byUrl.get(pathname);if(!brand&&!asset)return next();
        if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
        if(brand){
          const bytes=fs.readFileSync('public/brand/e36-grille.svg');
          res.writeHead(200,{'Content-Type':'image/svg+xml','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
          res.end(req.method==='HEAD'?undefined:bytes);return;
        }
        res.writeHead(200,{'Content-Type':pathname.endsWith('.glb')?'model/gltf-binary':'application/json',
          'Cache-Control':'public,max-age=31536000,immutable','Content-Length':asset.bytes,'X-Content-Type-Options':'nosniff'});
        if(req.method==='HEAD'){res.end();return;}
        fs.createReadStream(root+asset.url).on('error',()=>res.destroy()).pipe(res);
      });
    },
  };
}

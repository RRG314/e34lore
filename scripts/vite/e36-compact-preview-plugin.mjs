import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import notices from '../../data/model-notices.json' with {type:'json'};

export function validateCompactPublication(receipt) {
 const notice = notices['e36-318ti-compact-manual'];
 if (receipt.publication !== 'noncommercial-reference' || receipt.license !== notice.license ||
     receipt.licenseBasis !== 'public-license' || receipt.source !== notice.url ||
     receipt.release?.id !== 'e36-318ti-compact-manual') throw Error('Invalid Compact noncommercial publication receipt');
}

/** Site publication uses a separate asset pack; editable source models are never bundled. */
export function e36CompactPreviewPlugin(command,content){
 const release=process.env.E34_E36_COMPACT_BUILD==='1';
 if(!release&&process.env.E34_E36_COMPACT_PREVIEW!=='1')return null;
 if(!release&&(command!=='serve'||process.env.E34_SITE_MODE!=='local'))throw Error('The Compact preview is local only');
 if(release&&!content?.release)throw Error('The Compact release requires its reviewed asset pack');
 const root=release?content.publicDir:path.resolve('work/e36-compact/preview');
 const receipt=JSON.parse(fs.readFileSync(release?path.resolve(process.env.E34_ASSET_PACK,'e36-compact-release.json'):root+'/review.json','utf8'));
 if(release)validateCompactPublication(receipt);
 else if(receipt.publication!=='local-only'||receipt.license!=='CC BY-NC 4.0'||receipt.release.id!=='e36-318ti-compact-manual')throw Error('Invalid Compact preview receipt');
 const files=new Map();
 for(const asset of receipt.files){
  if(!/^\/(?:models\/e36-lore|catalog\/workshop\/e36-318ti-compact-1995)\/r[1-9]\d*\/(?:manifest\.)?[a-f0-9]{64}\.(?:json|glb)$/.test(asset.url)||asset.bytes>8*1024*1024)throw Error('Invalid Compact asset');
  const bytes=fs.readFileSync(root+asset.url);
  if(bytes.length!==asset.bytes||createHash('sha256').update(bytes).digest('hex')!==asset.sha256)throw Error('Compact asset hash mismatch');
  files.set(asset.url,asset);
 }
 const model=JSON.parse(fs.readFileSync(root+receipt.release.manifestUrl,'utf8'));
 if(model.id!==receipt.release.id||model.revision!==receipt.release.revision||model.catalog?.modelId!==model.id||model.catalog?.modelRevision!==model.revision||!model.openingPanels?.length)
  throw Error('The Compact model and catalog do not match their release');
 const published=!release&&content?.release?['e36-compact-reference','e36-compact-archives'].flatMap(name=>{
  const value=JSON.parse(fs.readFileSync('data/digital-twin/'+name+'.json','utf8'));return Array.isArray(value)?value:[value];
 }):[];
 const archives=[...new Map([...(receipt.archives||[]),...published].filter(pin=>pin.revision!==receipt.release.revision).map(pin=>[pin.id+':'+pin.revision,pin])).values()];
 const virtual='\0e36-compact-local-reference';
 return{name:'e36-compact-local-reference',enforce:'pre',
  resolveId(source,importer){if(importer&&source.endsWith('/local-e36-compact'))return virtual;},
  load(source){if(source===virtual)return 'export default '+JSON.stringify(receipt.release)+'; export const compactArchives = '+JSON.stringify(archives)+';';},
  configureServer(server){server.middlewares.use((req,res,next)=>{
   const asset=files.get(new URL(req.url||'/','http://localhost').pathname);if(!asset)return next();
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
   res.writeHead(200,{'Content-Type':asset.url.endsWith('.glb')?'model/gltf-binary':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Length':asset.bytes});
   if(req.method==='HEAD')res.end();else fs.createReadStream(root+asset.url).on('error',()=>res.destroy()).pipe(res);
  });},
 };
}

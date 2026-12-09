import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {siteContent} from './site-content.mjs';
import {sha,immutable,readJson,replaceJson,localReferenceTools} from '../tools/geometry/local-reference-review.mjs';

const receiptFile=process.argv[2];
if(!receiptFile)throw Error('Usage: node scripts/stage-reference-release.mjs <review-receipt.json>');
const content=siteContent();assert(content.release,'Set E34_ASSET_PACK to the release pack.');
const receipt=await readJson(receiptFile),root=path.dirname(path.resolve(receiptFile));
const vehicles=await readJson('data/digital-twin/vehicle-references.json');
const service=await readJson('data/digital-twin/525i-service-release.json');
const archives=await readJson('data/digital-twin/workshop-panel-archives.json');
const allowed=new Map([service,...vehicles].map(pin=>[pin.id,pin]));
const tools=await localReferenceTools(),copies=new Map();
const assetPath=/^\/models\/e34-lore\/r[1-9]\d*\/(?:manifest\.)?[a-f0-9]{64}\.(?:glb|json)$/;
async function checked(asset){
 assert(assetPath.test(asset.url),'Invalid model release asset path');
 for(const file of [path.join(root,path.basename(asset.url)),path.resolve('work/525i-service-candidate',path.basename(asset.url)),content.publicDir+asset.url]){
  try{const bytes=await fs.readFile(file);assert.equal(sha(bytes),asset.sha256,'Release hash differs');
   if(asset.bytes)assert.equal(bytes.length,asset.bytes,'Release length differs');
   copies.set(asset.url,bytes);return bytes;
  }catch(error){if(error.code!=='ENOENT')throw error;}
 }
 throw Error('Missing model release asset: '+asset.url);
}
assert(receipt.releases.length>0&&new Set(receipt.releases.map(p=>p.id)).size===receipt.releases.length);
for(const pin of receipt.releases){
 const previous=allowed.get(pin.id);assert(previous,'Unknown released vehicle');
 assert(pin.revision>=previous.revision,'A release cannot move backwards');
 if(pin.revision===previous.revision)assert.equal(pin.sha256,previous.sha256,'An immutable revision differs');
 const model=tools.parseReference(JSON.parse(await checked({...pin,url:pin.manifestUrl})));
 assert.equal(model.id,pin.id);assert.equal(model.revision,pin.revision);
 assert.equal(model.catalog.context.id,pin.contextId);
 for(const asset of model.assets)await checked(asset);
 for(const asset of [...Object.values(model.catalog.assemblies),model.catalog.search]){
  const bytes=await fs.readFile(content.publicDir+asset.url);assert.equal(sha(bytes),asset.sha256);assert.equal(bytes.length,asset.bytes);
 }
 assert.equal(model.nodes.filter(n=>n.assetId).length,pin.renderableCount);
}
// Nothing reaches the network. Retain every previously published reference.
for(const [url,bytes] of copies)await immutable(content.publicDir+url,bytes);
const previous=receipt.releases.flatMap(pin=>{const old=allowed.get(pin.id);return old.revision===pin.revision?[]:[old];});
await replaceJson('data/digital-twin/workshop-panel-archives.json',[...new Map([...archives,...previous].map(pin=>[pin.id+':'+pin.revision,pin])).values()]);
await replaceJson('data/digital-twin/vehicle-references.json',vehicles.map(pin=>receipt.releases.find(next=>next.id===pin.id)??pin));
const nextService=receipt.releases.find(pin=>pin.id===service.id);
if(nextService)await replaceJson('data/digital-twin/525i-service-release.json',nextService);
await fs.mkdir('work/release-readiness',{recursive:true});
const values=receipt.releases.map(pin=>{
 assert(/^[a-z0-9-]+$/.test(pin.id)&&/^[a-f0-9]{64}$/.test(pin.sha256)&&Number.isSafeInteger(pin.revision));
 return `('${pin.id}',${pin.revision},'${pin.sha256}')`;
}).join(',\n');
await fs.writeFile('work/release-readiness/model-pins.sql',`insert into e34_private.build_references(id,revision,sha256) values\n${values}\non conflict(id,revision) do nothing;\ndo $$begin if exists(select 1 from (values ${values}) as expected(id,revision,sha256) left join e34_private.build_references actual using(id,revision) where actual.sha256 is distinct from expected.sha256) then raise exception 'An immutable model reference differs';end if;end $$;\n`);
console.log(JSON.stringify({staged:receipt.releases.map(({id,revision})=>({id,revision})),files:copies.size,retainedPrevious:previous.length}));

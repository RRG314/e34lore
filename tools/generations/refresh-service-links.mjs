import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {immutable,readJson,sha,localReferenceTools} from '../geometry/local-reference-review.mjs';
import {bindReferenceServiceGuides} from './service-guide-bindings.mjs';

const [pinPath,series,revisionText,publicRoot,outputRoot]=process.argv.slice(2);
const revision=Number(revisionText);
assert(pinPath&&['e30','e34','e36'].includes(series)&&Number.isInteger(revision)&&publicRoot&&outputRoot,'Usage: refresh-service-links.mjs reference.json e30|e34|e36 revision public-root output-root');
const document=await readJson(pinPath),pin=document.release??document,source=await fs.readFile(publicRoot+pin.manifestUrl);
assert.equal(sha(source),pin.sha256,'Reference manifest hash mismatch');
const model=JSON.parse(source);
assert.equal(model.id,pin.id,'Reference identity mismatch');
if(model.id==='e36-318ti-compact-manual'){
 assert(document.publication==='local-only'&&document.license==='CC BY-NC 4.0','The Compact remains a local noncommercial reference');
 for(const assembly of Object.values(model.catalog.assemblies))assembly.manual=assembly.manual.filter(source=>source.title!=='Body and Frame · Air Bag(s) Arming and Disarming');
}
assert(revision>model.revision);
const tools=await localReferenceTools();
bindReferenceServiceGuides(model,{...tools,series,guides:tools.guidesForReference(series,model.id)});
model.revision=revision;model.catalog.modelRevision=revision;tools.parseReference(model);
const bytes=Buffer.from(JSON.stringify(model));assert(bytes.length<4*1024*1024,'Reference manifest exceeds loader budget');
const hash=sha(bytes),url='/models/'+series+'-lore/r'+revision+'/manifest.'+hash+'.json';await immutable(outputRoot+url,bytes);
const release={...pin,revision,manifestUrl:url,sha256:hash};
const files=[{url,sha256:hash,bytes:bytes.length},...(document.files??[]).filter(file=>file.url!==pin.manifestUrl)];
await fs.mkdir(outputRoot,{recursive:true});await fs.writeFile(outputRoot+'/review.json',JSON.stringify({... (document.release?document:{}),release,files},null,2)+'\n');
console.log(JSON.stringify({series,revision,guides:Object.keys(model.catalog.guides).length,linkedComponents:Object.values(model.catalog.bindings).filter(binding=>binding.guideIds.length).length,manifestBytes:bytes.length}));

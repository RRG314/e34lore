import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {immutable,readJson,sha,localReferenceTools} from '../geometry/local-reference-review.mjs';
import {bindE36ServiceGuides,bindE36M50TUPlugs} from './e36-service-bindings.mjs';
import {configureE36ClimateRoof} from './e36-climate-roof-bindings.mjs';

const [pinPath,revisionText,publicRoot,outputRoot]=process.argv.slice(2);
const revision=Number(revisionText);
assert(pinPath&&publicRoot&&outputRoot&&Number.isInteger(revision),
  'Usage: refresh-e36-service-reference.mjs reference.json revision public-root output-root');
const pin=await readJson(pinPath),model=await readJson(publicRoot+pin.manifestUrl);
assert.equal(model.id,'e36-325i-coupe-manual');assert(revision>model.revision);
const tools=await localReferenceTools();
if(model.nodes.some(node=>node.id==='e36roof:deflector'))configureE36ClimateRoof(model);
const assembly=Object.values(model.catalog.assemblies).find(row=>row.key==='ignition_coil_spark_plug');
assert(assembly,'Missing E36 ignition assembly');
bindE36M50TUPlugs(model,assembly,await readJson(publicRoot+assembly.url));
bindE36ServiceGuides(model,tools);
model.revision=revision;model.catalog.modelRevision=revision;
tools.parseReference(model);
const bytes=Buffer.from(JSON.stringify(model));assert(bytes.length<4*1024*1024,'Reference manifest exceeds loader budget');
const hash=sha(bytes),url='/models/e36-lore/r'+revision+'/manifest.'+hash+'.json';
await immutable(outputRoot+url,bytes);
const release={...pin,revision,manifestUrl:url,sha256:hash};
await fs.mkdir(outputRoot,{recursive:true});
await fs.writeFile(outputRoot+'/review.json',JSON.stringify({release,files:[{url,sha256:hash,bytes:bytes.length}]},null,2)+'\n');
console.log(JSON.stringify({revision,parts:release.renderableCount,guides:Object.keys(model.catalog.guides).length,reusedAssets:model.assets.length,manifestBytes:bytes.length}));

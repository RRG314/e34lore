import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const bundled=await build({stdin:{contents:"export {assemblyProcedures} from './src/digital-twin/public/assembly-service';export {guidesForSeries,repairTopicsFor} from './src/repair/library';export {recognitionCoverage} from './src/scanner/reference-library';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const {assemblyProcedures,guidesForSeries,repairTopicsFor,recognitionCoverage}=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].contents).toString('base64'));
const read=name=>JSON.parse(fs.readFileSync('data/digital-twin/'+name+'.json','utf8'));
const pins=[read('525i-service-release'),{...read('public-reference'),label:'525i Sedan · Manual'},...read('vehicle-references'),read('e30-candidate'),...read('e30-vehicle-references'),read('e36-reference'),read('e36-compact-reference')];
const jobs=Object.values(assemblyProcedures),series=['e30','e34','e36'];
const scanner=recognitionCoverage();
const table=[
 '| Series | Selectable references | Guided job definitions | Guide entries | With step-level source blocks | Repair topics |',
 '| --- | ---: | ---: | ---: | ---: | ---: |',
 ...series.map(s=>`| ${s.toUpperCase()} | ${pins.filter(p=>p.id.startsWith(s+'-')).length} | ${jobs.filter(j=>j.modelId.startsWith(s+'-')).length} | ${guidesForSeries(s).length} | ${guidesForSeries(s).filter(g=>g.jobSupport).length} | ${repairTopicsFor(s).length} |`),
 '',
 '| Reference | Revision | Modeled part entries | Guided job definitions |',
 '| --- | ---: | ---: | ---: |',
 ...pins.sort((a,b)=>a.id.localeCompare(b.id)).map(p=>`| ${p.id} | ${p.revision} | ${p.renderableCount.toLocaleString('en-US')} | ${jobs.filter(j=>j.modelId===p.id&&(j.minimumRevision??0)<=p.revision).length} |`),
 '',
 `The scanner image index contains ${scanner.photos} reviewed photographs: ${scanner.photos-scanner.negativePhotos} positive references across ${scanner.coveredFamilies} component families and ${scanner.negativePhotos} negative examples. ${scanner.missingPhotographs.length} positive families have no reviewed photograph; exact-OEM image references: ${scanner.exactOemReferences}. Category recognition is separate from exact part identification.`,
 '',
 'Generate these tables with `npm run docs:update`; verify them with `npm run docs:check`.',
].join('\n');
const filename='docs/feature-inventory.md',text=fs.readFileSync(filename,'utf8');
const expression=/(?<=<!-- inventory:start -->)[\s\S]*?(?=<!-- inventory:end -->)/;
assert(expression.test(text),'Inventory section markers are missing');
const updated=text.replace(expression,'\n'+table+'\n');
if(process.argv.includes('--write'))fs.writeFileSync(filename,updated);
else assert.equal(updated,text,'Feature inventory counts are stale. Run npm run docs:update.');
const documents=['README.md','CONTRIBUTING.md','SECURITY.md',...fs.readdirSync('docs',{recursive:true}).filter(n=>n.endsWith('.md')).map(n=>'docs/'+n)];
let links=0;
for(const file of documents){
 const markdown=fs.readFileSync(file,'utf8');
 for(const match of markdown.matchAll(/\[[^\]\n]*\]\(([^)\n]+)\)/g)){
  const target=match[1].replace(/^<|>$/g,'').split(/\s+"/)[0];if(/^(?:https?:|mailto:|#)/.test(target))continue;
  const local=decodeURIComponent(target.split('#')[0]);if(!local)continue;
  assert(fs.existsSync(path.resolve(path.dirname(file),local)),file+' has a missing target: '+target);links++;
 }
}
console.log(`PASS documentation counts, ${documents.length} Markdown documents and ${links} local links.`);

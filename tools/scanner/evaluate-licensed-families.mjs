import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {pipeline,RawImage,env} from '@huggingface/transformers';
import {assertPartitionSeparation} from './reference-integrity.mjs';

const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2){
  if(!['--manifest','--directory','--model','--output','--baseline','--baseline-policy'].includes(args[i])||!args[i+1]||options[args[i]])throw Error('Invalid evaluation options.');
  options[args[i]]=args[i+1];
}
for(const key of ['--manifest','--directory','--model','--output'])if(!options[key])throw Error('Required options: --manifest <sources.json> --directory <image directory> --model <pinned CLIP directory> --output <work directory>.');
const output=resolve(options['--output']);
if(!output.startsWith(resolve('work')+'/'))throw Error('Evaluation receipts must stay under work/.');
await mkdir(output,{recursive:true});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const modulePath=join(output,'recognition.mjs');
await build({stdin:{contents:"export {comparePartImages} from './src/scanner/identify-part.ts'; export {categoryMetrics} from './src/scanner/evaluation-metrics.ts'; export {componentFamilies} from './src/scanner/families.ts'; export {licensedFamilyIndexSchema} from './src/scanner/licensed-family-comparison.ts';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',packages:'external',outfile:modulePath,logLevel:'silent'});
const {comparePartImages,categoryMetrics,componentFamilies,licensedFamilyIndexSchema}=await import(pathToFileURL(modulePath));
const indexBytes=await readFile('data/scanner/licensed-family/reference-index.json'),index=licensedFamilyIndexSchema.parse(JSON.parse(indexBytes));
const baselineBytes=options['--baseline']?await readFile(options['--baseline']):null,baseline=baselineBytes?licensedFamilyIndexSchema.parse(JSON.parse(baselineBytes)):null;
const baselinePolicy=options['--baseline-policy']?await import(pathToFileURL(resolve(options['--baseline-policy']))):null;
const manifestBytes=await readFile(options['--manifest']),manifest=JSON.parse(manifestBytes);
if(!Array.isArray(manifest.records)||!manifest.records.length||manifest.records.length>1000)throw Error('Provide 1–1000 labeled evaluation images.');
const allowed=new Set(['unknown',...componentFamilies.filter(f=>!f.negative).map(f=>f.id)]);
for(const row of manifest.records)if(!allowed.has(row.expected)||!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(row.file))throw Error('Invalid expected category or image file.');
const partitions=assertPartitionSeparation(index.records.map(r=>({...r,sha256:r.sourceSha256})),manifest.records);
if(baseline)assertPartitionSeparation(baseline.records.map(r=>({...r,sha256:r.sourceSha256})),manifest.records);
const modelPath=resolve(options['--model']),modelHash=sha(await readFile(modelPath+'/onnx/vision_model_quantized.onnx'));
if(modelHash!=='583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299')throw Error('Pinned image encoder differs.');
const freeze={indexSha256:sha(indexBytes),baselineSha256:baselineBytes?sha(baselineBytes):null,manifestSha256:sha(manifestBytes),
  inferenceSha256:sha(await readFile(modulePath)),baselinePolicySha256:options['--baseline-policy']?sha(await readFile(options['--baseline-policy'])):null,modelSha256:modelHash};
try{const previous=JSON.parse(await readFile(join(output,'freeze.json')));if(JSON.stringify(previous)!==JSON.stringify(freeze))throw Error('Frozen inputs changed. Choose a new output directory and treat previously inspected photos as regressions.');}
catch(error){if(error.code!=='ENOENT')throw error;await writeFile(join(output,'freeze.json'),JSON.stringify(freeze,null,2)+'\n');}
env.allowLocalModels=true;env.allowRemoteModels=false;env.useBrowserCache=false;env.useFSCache=false;
let encoder;const records=[];
try{for(const row of manifest.records){
  const file=join(resolve(options['--directory']),row.file),bytes=await readFile(file);
  if(sha(bytes)!==row.sha256)throw Error('Evaluation photo changed: '+row.id);
  const raw=await RawImage.read(file);let vector;
  const encode=async image=>{
    if(vector)return vector;
    encoder??=await pipeline('image-feature-extraction',modelPath,{dtype:'q8',device:'cpu',local_files_only:true,session_options:{intraOpNumThreads:2,interOpNumThreads:1}});
    const tensor=await encoder(image,{});
    try{if(tensor.dims.length!==2||tensor.dims[0]!==1||tensor.dims[1]!==512)throw Error('Unsupported image representation.');vector=Array.from(tensor.data,Number);return vector;}finally{tensor.dispose();}
  };
  const start=performance.now(),result=await comparePartImages([raw],index,encode);
  const before=baseline?(baselinePolicy&&vector?baselinePolicy.compareLicensedFamilies([vector],baseline):await comparePartImages([raw],baseline,encode)):null;
  records.push({id:row.id,expected:row.expected,partition:row.partition||'unspecified',sourceSha256:row.sha256,result,before,cpuMs:performance.now()-start});
  console.log(row.id+': '+(before?(before.candidates[0]?.id||'unknown')+' → ':'')+(result.candidates[0]?.id||'unknown'));
}}finally{await encoder?.dispose();}
const metrics=(key,rows=records)=>categoryMetrics(rows.map(row=>({expected:row.expected,predicted:row[key]?.candidates[0]?.id||null,proposed:row[key]?.status==='review',acceptedOem:row[key]?.accepted||false})));
const partitionsMeasured=Object.fromEntries([...new Set(records.map(row=>row.partition))].map(partition=>{
  const rows=records.filter(row=>row.partition===partition);
  return [partition,{metrics:metrics('result',rows),...(baseline?{baselineMetrics:metrics('before',rows)}:{})}];
}));
const report={schema:1,evaluatedAtUtc:new Date().toISOString(),...freeze,samples:records.length,metrics:metrics('result'),
  ...(baseline?{baselineMetrics:metrics('before')}:{}),partitions:partitionsMeasured,partitionAudit:partitions,
  runtime:'Pinned q8 encoder, Node CPU with two threads.',independentAccuracyEstablished:false,physicalPhoneTested:false,
  limitations:['A small curated set cannot establish population accuracy.','Exact OEM recognition requires a separately verified number-level dataset.','Source and object grouping reduce overlap; pretraining and physical-object independence are unproven.','Phone camera, browser, memory and thermal behavior require physical-device testing.'],records};
await writeFile(join(output,'results.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({metrics:report.metrics,baselineMetrics:report.baselineMetrics},null,2));

import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {pipeline,RawImage,env} from '@huggingface/transformers';

const args=process.argv.slice(2),check=args.length===1&&args[0]==='--check';
if(!check&&(args.length!==2||args[0]!=='--model'))throw Error('Use --check or --model <local pinned CLIP directory>.');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const output='data/scanner/licensed-family',temp=resolve('work/scanner/library.mjs');
await mkdir(resolve('work/scanner'),{recursive:true});
await build({stdin:{contents:"export {wholePartImage} from './src/scanner/whole-part-image.ts'; export {recognitionPhotographs,recognitionCoverage} from './src/scanner/reference-library.ts'; export {licensedFamilyIndexSchema} from './src/scanner/licensed-family-comparison.ts';",resolveDir:process.cwd()},
  bundle:true,platform:'node',format:'esm',packages:'external',outfile:temp,logLevel:'silent'});
const {wholePartImage,recognitionPhotographs,recognitionCoverage,licensedFamilyIndexSchema}=await import(pathToFileURL(temp));
const photos=recognitionPhotographs();
const current=licensedFamilyIndexSchema.parse(JSON.parse(await readFile(output+'/reference-index.json')));
const hashes=new Set();
for(const photo of photos){
  const bytes=await readFile('public'+photo.image);
  if(digest(bytes)!==photo.sha256)throw Error('Changed licensed photograph: '+photo.id);
  if(hashes.has(photo.sha256))throw Error('Duplicate photograph bytes: '+photo.id);
  hashes.add(photo.sha256);
}
if(check){
  if(current.records.length!==photos.length)throw Error('Reference index is stale. Rebuild it with --model.');
  for(const photo of photos){
    const row=current.records.find(r=>r.id===photo.id);
    if(!row||row.family!==photo.family||row.negative!==photo.negative||row.sourceSha256!==photo.sha256
      ||row.source!==photo.source||row.license!==photo.rights.license
      ||row.objectGroup!==(photo.objectGroup||photo.sourceGroup||photo.source))throw Error('Reference evidence differs: '+photo.id);
  }
  console.log(JSON.stringify(recognitionCoverage(),null,2));
}else{
  const modelPath=resolve(args[1]);
  if(digest(await readFile(modelPath+'/onnx/vision_model_quantized.onnx'))!=='583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299')throw Error('Pinned vision model hash differs.');
  env.allowLocalModels=true;env.allowRemoteModels=false;env.useBrowserCache=false;env.useFSCache=false;
  const encoder=await pipeline('image-feature-extraction',modelPath,{dtype:'q8',device:'cpu',local_files_only:true,
    session_options:{intraOpNumThreads:2,interOpNumThreads:1}});
  const records=[];
  try{for(const photo of photos){
    const tensor=await encoder(await wholePartImage(await RawImage.read('public'+photo.image)),{});
    try{
      if(tensor.dims.length!==2||tensor.dims[0]!==1||tensor.dims[1]!==512)throw Error('Unsupported image embedding.');
      const embedding=Array.from(tensor.data,Number),norm=Math.hypot(...embedding);
      if(!Number.isFinite(norm)||norm<.001)throw Error('Invalid image embedding.');
      records.push({id:photo.id,family:photo.family,negative:photo.negative,sourceSha256:photo.sha256,
        source:photo.source,license:photo.rights.license,licenseUrl:photo.rights.licenseUrl,
        attribution:photo.rights.attribution,objectGroup:photo.objectGroup||photo.sourceGroup||photo.source,
        embedding:embedding.map(v=>v/norm)});
    }finally{tensor.dispose();}
    console.log('Encoded '+photo.id);
  }}finally{await encoder.dispose();}
  const index=licensedFamilyIndexSchema.parse({...current,version:'licensed-family-v2',records});
  const bytes=JSON.stringify({...index,records})+'\n';
  await writeFile(output+'/reference-index.json',bytes);
  await writeFile(output+'/provenance.json',JSON.stringify({schema:1,generatedAtUtc:new Date().toISOString(),
    ...recognitionCoverage(),mediaManifestSha256:digest(await readFile('data/parts-media/manifest.json')),
    policySha256:digest(await readFile('src/scanner/licensed-family-comparison.ts')),indexSha256:digest(bytes),
    modelSha256:'583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299',
    retailerReferences:0,memberPhotos:0,scope:'Component categories; exact BMW identity requires separate evidence.',
    evaluation:null,independentAccuracyEstablished:false,physicalPhoneTested:false},null,2)+'\n');
}

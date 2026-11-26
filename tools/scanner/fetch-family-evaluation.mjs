import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';

const args=process.argv.slice(2);
if(args.length!==4||args[0]!=='--manifest'||args[2]!=='--directory')throw Error('Use --manifest <sources.json> --directory <work directory>.');
const manifest=JSON.parse(await readFile(args[1],'utf8')),root=resolve(args[3]);
if(!root.startsWith(resolve('work')+'/'))throw Error('Keep downloaded evaluation images under work/.');
await mkdir(root,{recursive:true});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
for(const row of manifest.records){
  if(!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(row.file)||!/^[a-f0-9]{64}$/.test(row.sha256))throw Error('Invalid frozen image record.');
  if(!/^(CC BY(?:-SA)? (?:2\.0|2\.5|3\.0|4\.0)|CC0 1\.0|Public domain)$/.test(row.rights?.license||''))throw Error('Record a reusable image license before downloading.');
  const file=join(root,row.file);
  try{if(sha(await readFile(file))===row.sha256){console.log('Cached '+row.id);continue;}}catch(error){if(error.code!=='ENOENT')throw error;}
  const url=new URL(row.imageUrl);
  if(url.protocol!=='https:'||url.username||url.password||url.port||!['thumb.wikimedia.org','upload.wikimedia.org'].includes(url.hostname))throw Error('Unapproved image origin.');
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!response.ok||!response.body)throw Error('Image download failed: '+row.id);
  const chunks=[];let size=0;
  for await(const chunk of response.body){size+=chunk.length;if(size>8*1024*1024){await response.body.cancel().catch(()=>{});throw Error('Image exceeds 8 MB.');}chunks.push(chunk);}
  const bytes=Buffer.concat(chunks);
  if(sha(bytes)!==row.sha256)throw Error('Frozen image changed: '+row.id);
  await writeFile(file,bytes);console.log('Downloaded '+row.id);
}

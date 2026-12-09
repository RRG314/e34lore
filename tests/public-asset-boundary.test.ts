import { releasePublic, hasReleasePack } from './release-content';
import {describe,it,expect,vi} from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {assetFiles,privateAssetReason} from '../scripts/ip/asset-boundary.mjs';
import {checkPublicAssets,checkApplicationAssets} from '../scripts/check-public-assets.mjs';
import {copyPublicAssetPackage,prepareDeploymentAssets,archiveUnusedBrowserAssets,checkDeploymentBudget} from '../scripts/ip/prepare-deployment-assets.mjs';
import {checkedE36Reference,e36ReleasePlugin} from '../scripts/vite/e36-release-plugin.mjs';
import {groupAssetAliases,expandAssetAliases} from '../lib/immutable-asset-aliases';
import {immutableAssetAliases} from '../scripts/ip/immutable-asset-aliases.mjs';
import {applicationAssetOverrides} from '../scripts/site-content.mjs';
import {isTransportEncodedAsset,transportHeaders} from '../scripts/ip/compressed-model-manifests.mjs';
import {scannerCorePayloadPath,scannerCoreDirectory} from '../lib/scanner-core-contract.mjs';
import {scannerCoreResponse} from '../worker/scanner-core';

describe('asset release boundaries',()=>{
  it('compresses OCR core delivery losslessly without double-encoding language or inference binaries',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'e34-ocr-delivery-'));
    try{
      const names=['tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js','tesseract-core-relaxedsimd-lstm.wasm.js'].map(name=>'scanner-runtime/ocr/core/'+name);
      const original=Buffer.from('var TesseractCore='+JSON.stringify('embedded wasm '.repeat(1000))+';');
      for(const name of names){expect(isTransportEncodedAsset(name)).toBe(true);await fs.mkdir(path.dirname(path.join(root,'source',name)),{recursive:true});await fs.writeFile(path.join(root,'source',name),original);}
      await copyPublicAssetPackage(path.join(root,'source'),path.join(root,'client'),{});
      for(const name of names){
        const payload=scannerCorePayloadPath(name)!,packed=await fs.readFile(path.join(root,'client',payload));
        expect(packed.length).toBeLessThan(original.length/2);expect(gunzipSync(packed)).toEqual(original);expect(await fs.readFile(path.join(root,'source',name))).toEqual(original);
        await expect(fs.stat(path.join(root,'client',name))).rejects.toMatchObject({code:'ENOENT'});
        const fetch=vi.fn(async(request:Request)=>{expect(new URL(request.url).pathname).toBe('/'+payload);expect(request.headers.get('Accept-Encoding')).toBe('identity');return new Response(request.method==='HEAD'?null:packed,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(packed.length),'ETag':'compressed'}});});
        const response=await scannerCoreResponse(new Request('https://e34lore.com/'+name),{fetch});
        expect(response?.headers.get('Content-Type')).toContain('application/javascript');expect(response?.headers.has('Content-Encoding')).toBe(false);expect(response?.headers.has('Content-Length')).toBe(false);expect(await response?.text()).toBe(original.toString());
        const revised=await scannerCoreResponse(new Request('https://e34lore.com'+scannerCoreDirectory+'/'+path.basename(name)),{fetch});expect(await revised?.text()).toBe(original.toString());
        expect((await scannerCoreResponse(new Request('https://e34lore.com/'+name,{method:'HEAD'}),{fetch}))?.body).toBeNull();
      }
      for(const name of ['scanner-runtime/ocr/lang/eng.traineddata.gz','scanner-runtime/onnx/ort-wasm-simd-threaded.wasm.bin','scanner-runtime/ocr/worker.min.js'])expect(isTransportEncodedAsset(name)).toBe(false);
      expect(transportHeaders).not.toContain('/scanner-runtime/ocr/core/');
      const fetch=vi.fn();
      expect(await scannerCoreResponse(new Request('https://e34lore.com/scanner-runtime/ocr/core/secret.js'),{fetch})).toBeNull();
      expect(await scannerCoreResponse(new Request('https://e34lore.com/'+names[0],{method:'POST'}),{fetch})).toBeNull();expect(fetch).not.toHaveBeenCalled();
      const missing=await scannerCoreResponse(new Request('https://e34lore.com/'+names[0]),{fetch:async()=>new Response(null,{status:404})});expect(missing?.status).toBe(404);
    }finally{await fs.rm(root,{recursive:true,force:true});}
  });
  it('keeps exact immutable URLs while grouping repeated revision directories',()=>{
    const aliases={'/models/car/r2/a.glb':'/models/car/r1/a.glb','/models/car/r2/b.glb':'/models/car/r1/b.glb','/catalog/r3/c.json':'/catalog/r1/c.json'};
    expect(expandAssetAliases(groupAssetAliases(aliases))).toEqual(aliases);
    expect(expandAssetAliases([])['/missing']).toBeUndefined();
    expect(()=>groupAssetAliases({'/a/file.glb':'/b/different.glb'})).toThrow('retain their filename');
  });
  it.skipIf(!hasReleasePack)('round-trips every released immutable alias',()=>{
    const aliases=immutableAssetAliases(releasePublic);
    expect(expandAssetAliases(groupAssetAliases(aliases))).toEqual(aliases);
    expect(JSON.stringify(groupAssetAliases(aliases)).length).toBeLessThan(JSON.stringify(aliases).length);
  });
  it('uses the current app update files without replacing release-pack branding or models',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'e34-app-assets-')),source=path.join(root,'pack'),dest=path.join(root,'client');
    try{
      await fs.mkdir(source);await fs.writeFile(path.join(source,'sw.js'),'old worker');
      await fs.writeFile(path.join(source,'favicon.svg'),'release branding');
      const worker=path.join(root,'current-sw.js');await fs.writeFile(worker,'current worker');
      await copyPublicAssetPackage(source,dest,{overrides:{'sw.js':worker}});
      expect(await fs.readFile(path.join(dest,'sw.js'),'utf8')).toBe('current worker');
      expect(await fs.readFile(path.join(source,'sw.js'),'utf8')).toBe('old worker');
      expect(await fs.readFile(path.join(dest,'favicon.svg'),'utf8')).toBe('release branding');
      expect(Object.keys(applicationAssetOverrides({release:true}))).toEqual(['sw.js','manifest.webmanifest','offline.html','fonts/noto-sans-regular.ttf','fonts/noto-sans-OFL.txt']);
      expect(applicationAssetOverrides({release:false})).toEqual({});
    }finally{await fs.rm(root,{recursive:true,force:true});}
  });
  it('validates source app files independently of scanner assets generated into the release pack',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'e34-app-inventory-'));
    try{
      await fs.mkdir(path.join(root,'public'));await fs.mkdir(path.join(root,'data/ip'),{recursive:true});
      const files:Record<string,string>={'scanner-runtime/generated.js':'not present in source checkout'};
      for(const name of ['sw.js','manifest.webmanifest','offline.html','fonts/noto-sans-regular.ttf','fonts/noto-sans-OFL.txt']){
        await fs.mkdir(path.dirname(path.join(root,'public',name)),{recursive:true});await fs.writeFile(path.join(root,'public',name),name);
        files[name]=createHash('sha256').update(name).digest('hex');
      }
      await fs.writeFile(path.join(root,'data/ip/public-assets.json'),JSON.stringify({files}));
      expect(await checkApplicationAssets(root)).toBe(5);
      await fs.writeFile(path.join(root,'public/sw.js'),'unreviewed worker');
      await expect(checkApplicationAssets(root)).rejects.toThrow('without provenance');
    }finally{await fs.rm(root,{recursive:true,force:true});}
  });
  it('applies the public asset plan before copying without modifying source bytes',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'e34-public-package-')),source=path.join(root,'source'),dest=path.join(root,'client');
    try{
      await fs.mkdir(source);for(const name of ['mesh.glb','alias.glb','preview.glb','photo.jpg'])await fs.writeFile(path.join(source,name),'original '+name);
      const result=await copyPublicAssetPackage(source,dest,{aliases:{'/alias.glb':'/mesh.glb'},omitted:new Set(['/preview.glb']),compressed:new Set(['/mesh.glb'])});
      expect(result.files).toBe(2);expect(result.skipped).toBe(2);
      expect(gunzipSync(await fs.readFile(path.join(dest,'mesh.glb'))).toString()).toBe('original mesh.glb');
      expect(await fs.readFile(path.join(source,'mesh.glb'),'utf8')).toBe('original mesh.glb');
      expect(await fs.readFile(path.join(dest,'photo.jpg'),'utf8')).toBe('original photo.jpg');
      expect((await fs.readdir(dest)).sort()).toEqual(['mesh.glb','photo.jpg']);
    }finally{await fs.rm(root,{recursive:true,force:true});}
  });
  it('counts archive headers for long paths and rejects an archive that exceeds its limit',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'e34-archive-budget-'));
    try{
      const directory=path.join(root,'dist'), nested=path.join(directory,'models','a'.repeat(120));
      await fs.mkdir(nested,{recursive:true});
      await fs.writeFile(path.join(nested,'part.glb'),Buffer.alloc(513));
      const bytes=await checkDeploymentBudget(directory);
      expect(bytes).toBeGreaterThan(513);
      await expect(checkDeploymentBudget(directory,bytes+64*1024-1)).rejects.toThrow('including file headers');
      expect(await checkDeploymentBudget(directory,bytes+64*1024)).toBe(bytes);
    }finally{await fs.rm(root,{recursive:true,force:true});}
  });
  it('archives an identical unused browser worker but keeps referenced server modules',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'e34-browser-worker-'));
    const client=path.join(root,'client'),server=path.join(root,'server'),archive=path.join(root,'archive');
    try{
      for(const directory of [client+'/_next/static/workers',server+'/ssr/_next/static/workers'])await fs.mkdir(directory,{recursive:true});
      for(const name of ['unused.js','referenced.js']){
        await fs.writeFile(client+'/_next/static/workers/'+name,'browser worker');
        await fs.writeFile(server+'/ssr/_next/static/workers/'+name,'browser worker');
      }
      await fs.writeFile(server+'/entry.js',"import './ssr/_next/static/workers/referenced.js';");
      expect(await archiveUnusedBrowserAssets(client,server,archive)).toBe(1);
      expect(await fs.readFile(client+'/_next/static/workers/unused.js','utf8')).toBe('browser worker');
      expect(await fs.readFile(server+'/ssr/_next/static/workers/referenced.js','utf8')).toBe('browser worker');
      expect(await fs.readFile(archive+'/ssr/_next/static/workers/unused.js','utf8')).toBe('browser worker');
    }finally{await fs.rm(root,{recursive:true,force:true});}
  });
  it('checks the E36 manifest, mesh and catalog graph before accepting a release',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'e36-reference-pin-'));
    const asset=async(prefix:string,value:string)=>{
      const bytes=Buffer.from(value),sha256=createHash('sha256').update(bytes).digest('hex');
      const url=prefix+sha256+(prefix.includes('/models/')?'.glb':'.json');
      await fs.mkdir(path.dirname(root+url),{recursive:true});await fs.writeFile(root+url,bytes);
      return {url,bytes:bytes.length,sha256};
    };
    try{
      const mesh=await asset('/models/e36-lore/r53/','mesh fixture');
      const page=await asset('/catalog/workshop/e36-325i-coupe-1995/r53/','{"items":[]}');
      const search=await asset('/catalog/workshop/e36-325i-coupe-1995/r53/','{"search":[]}');
      const model={id:'e36-325i-coupe-manual',revision:53,cabin:{driver:{}},openingPanels:[{}],assets:[mesh],catalog:{context:{id:'e36-context-fb40ef3b486452dc06c15049'},assemblies:{page},search}};
      const bytes=Buffer.from(JSON.stringify(model)),sha256=createHash('sha256').update(bytes).digest('hex');
      const pin={id:model.id,revision:53,contextId:model.catalog.context.id,sha256,manifestUrl:'/models/e36-lore/r53/manifest.'+sha256+'.json'};
      await fs.writeFile(root+pin.manifestUrl,bytes);
      expect(checkedE36Reference(root,pin).files).toHaveLength(4);
      expect(()=>checkedE36Reference(root,{...pin,revision:52})).toThrow('Invalid E36');
      await fs.writeFile(root+page.url,'changed catalog');
      expect(()=>checkedE36Reference(root,pin)).toThrow('does not match its pin');
    }finally{await fs.rm(root,{recursive:true,force:true});}
  });
  it('cannot enable an E36 production reference from private development output alone',()=>{
    vi.stubEnv('E34_E36_BUILD','1');
    try{expect(()=>e36ReleasePlugin('build',{release:false,publicDir:'/unused'})).toThrow('reviewed release asset pack');}
    finally{vi.unstubAllEnvs();}
  });
  it('physically separates generated source indexes instead of relying on uploader ignore behavior',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'e34-ip-package-'));
    const client=path.join(root,'client'),server=path.join(root,'server');
    try{
      await fs.mkdir(path.join(client,'.vite'),{recursive:true});
      await fs.writeFile(path.join(client,'.vite/manifest.json'),'{}');
      await fs.writeFile(path.join(client,'.vite/vinext-client-reference-sources.json'),'{}');
      await fs.writeFile(path.join(client,'.assetsignore'),'wrangler.json\n.dev.vars\n.vite\n');
      await fs.writeFile(path.join(client,'viewer.js'),'runtime');
      expect(await prepareDeploymentAssets(client,server)).toBe(3);
      expect(await assetFiles(client)).toEqual(['viewer.js']);
      expect(await fs.readFile(path.join(server,'build-indexes/.vite/manifest.json'),'utf8')).toBe('{}');
    }finally{await fs.rm(root,{recursive:true,force:true});}
  });
  it('rejects confidential/source assets, including nested documents and source maps',()=>{
    for(const p of ['.env.local','.git/config','private/photo.jpg','docs/ip/policy.md','data/manual.pdf','manual.pdf','MASTER_SPEC.md','models/car.blend','models/car.FCStd','models/private.glb','engine.master.glb','assets/a.js.map','assets/../.dev.vars','src/main.tsx','qa-responsive.html','catalog/archive.zip','wrangler.json']) expect(privateAssetReason(p),p).not.toBeNull();
  });
  it('preserves viewer files, attribution, Android association and pinned OCR data',()=>{
    for(const p of ['models/e34-lore/r14/abc.glb','models/e34-525i/LICENSE.md','fonts/dmsans-OFL.txt','scanner/REFERENCE-CREDITS.md','.well-known/assetlinks.json','assets/hero/photo-original.jpg','scanner-runtime/ocr/lang/eng.traineddata.gz','assets/main.js','assets/worker.wasm','offline.html']) expect(privateAssetReason(p),p).toBeNull();
  });
  it('rejects symlinked public assets',async()=>{
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'e34-ip-tree-'));
    try {await fs.symlink('/etc/hosts',path.join(dir,'copy.txt'));await expect(assetFiles(dir)).rejects.toThrow('Symlink');}
    finally{await fs.rm(dir,{recursive:true,force:true});}
  });
  it('requires matching release hashes and rejects a new model even if ignored by Git',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'e34-ip-release-'));
    try {
      await fs.mkdir(path.join(root,'public/models'),{recursive:true});
      await fs.mkdir(path.join(root,'data/ip'),{recursive:true});
      const file=path.join(root,'public/models/reference.glb');
      await fs.writeFile(file,'viewer fixture');
      await fs.writeFile(path.join(root,'data/ip/public-assets.json'),JSON.stringify({files:{'models/reference.glb':createHash('sha256').update('viewer fixture').digest('hex')}}));
      expect(await checkPublicAssets(root)).toBe(1);
      await fs.writeFile(file,'changed geometry');
      await expect(checkPublicAssets(root)).rejects.toThrow('without provenance');
      await fs.writeFile(file,'viewer fixture');
      await fs.writeFile(path.join(root,'public/models/new-car.glb'),'unpublished fixture');
      await expect(checkPublicAssets(root)).rejects.toThrow('Public assets changed');
    }finally{await fs.rm(root,{recursive:true,force:true});}
  });
  it('checks the executable scanner payload across gzip versions',async()=>{
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'e34-onnx-pin-'));
    const name='scanner-runtime/onnx/ort-wasm-simd-threaded.wasm.bin';
    const payload=Buffer.alloc(256, 3);
    try{
      const asset=path.join(root,'public',name);
      await fs.mkdir(path.dirname(asset),{recursive:true});
      await fs.mkdir(path.join(root,'data/ip'),{recursive:true});
      await fs.writeFile(path.join(root,'data/ip/public-assets.json'),JSON.stringify({files:{[name]:createHash('sha256').update(payload).digest('hex')}}));
      await fs.writeFile(asset,gzipSync(payload,{level:1}));
      expect(await checkPublicAssets(root)).toBe(1);
      await fs.writeFile(asset,gzipSync(payload,{level:9}));
      expect(await checkPublicAssets(root)).toBe(1);
      await fs.writeFile(asset,gzipSync(Buffer.alloc(256, 4)));
      await expect(checkPublicAssets(root)).rejects.toThrow('without provenance');
    }finally{await fs.rm(root,{recursive:true,force:true});}
  });
});

describe.skipIf(!hasReleasePack)('active model attribution',()=>{
 it('carries actual viewer hashes and all recorded creators for every active reference',async()=>{
  const current=JSON.parse(await fs.readFile('data/digital-twin/public-reference.json','utf8'));
  const variants=JSON.parse(await fs.readFile('data/digital-twin/vehicle-references.json','utf8'));
  const notice=JSON.parse(await fs.readFile((releasePublic + '/models/ATTRIBUTION.json'),'utf8'));
  const files=new Map(notice.files.map((entry:{file:string})=>[entry.file,entry]));
  for(const release of [current,...variants]){
   const model=JSON.parse(await fs.readFile(releasePublic +release.manifestUrl,'utf8'));
   for(const asset of model.assets){
    const entry=files.get(asset.url) as {sha256:string;sourceCredit:{url?:string;source?:string}[]};
    expect(entry,asset.url).toBeDefined();expect(entry.sha256).toBe(asset.sha256);
    for(const credit of model.credits||[model.credit])expect(entry.sourceCredit.some(c=>c.url===credit.url||c.source===credit.url)).toBe(true);
   }
  }
 });
});

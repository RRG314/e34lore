import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {siteContent,applicationAssetOverrides} from '../site-content.mjs';
import {assetFiles} from './asset-boundary.mjs';
import {e30ReleaseEnabled} from '../vite/e30-release-plugin.mjs';
import {immutableAssetAliases} from './immutable-asset-aliases.mjs';
import {compressModelAsset, modelAssetPackage, releaseManifestPaths,transportEncodedAssets,transportHeaders} from './compressed-model-manifests.mjs';
import {scannerCorePayloadPath} from '../../lib/scanner-core-contract.mjs';

export async function prepareDeploymentAssets(clientDir, serverDir) {
  // Sites' upload currently exposes files excluded by Wrangler's .assetsignore.
  // Keep source/build indexes physically outside its public upload directory.
  const indexes = ['.vite/manifest.json','.vite/vinext-client-reference-sources.json'];
  const actual = await assetFiles(path.join(clientDir,'.vite'));
  assert.deepEqual(actual,['manifest.json','vinext-client-reference-sources.json'],'Unexpected Vite metadata; review before packaging');
  const ignore = await fs.readFile(path.join(clientDir,'.assetsignore'),'utf8');
  assert.deepEqual(ignore.trim().split(/\r?\n/),['wrangler.json','.dev.vars','.vite'],'Unexpected asset exclusions');
  const destination=path.join(serverDir,'build-indexes');
  await fs.mkdir(destination,{recursive:true});
  for(const filename of [...indexes,'.assetsignore']){
    const target=path.join(destination,filename);
    await fs.mkdir(path.dirname(target),{recursive:true});
    await fs.rename(path.join(clientDir,filename),target);
  }
  await fs.rmdir(path.join(clientDir,'.vite'));
  return indexes.length+1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const content=siteContent();
 if(content.release && e30ReleaseEnabled()) {
   const aliases=immutableAssetAliases(content.publicDir);
   const {compressed, omitted} = modelAssetPackage(aliases);
   const result=await copyPublicAssetPackage(content.publicDir,'dist/client',{
     aliases,omitted,compressed:new Set([...releaseManifestPaths(),...compressed,...await transportEncodedAssets(content.publicDir)]),overrides:applicationAssetOverrides(content),
   });
   await fs.appendFile('dist/client/_headers',transportHeaders);
   console.log('Packaged '+result.files+' public assets once; omitted '+result.skipped+' duplicate or preview assets and saved '+result.saved+' bytes by compression.');
 }
 const count=await prepareDeploymentAssets('dist/client','dist/server');
 const maps=await archiveServerMaps(path.resolve('dist/server'),path.resolve('work/server-source-maps'));
 const browserAssets=await archiveUnusedBrowserAssets(path.resolve('dist/client'),path.resolve('dist/server'),path.resolve('work/server-browser-assets'));
 console.log(`Moved ${count} private build indexes and ${maps} server source maps outside the upload tree; runtime bundles unchanged.`);
 console.log(`Archived ${browserAssets} unused server copies of browser workers; public worker URLs unchanged.`);
 if (e30ReleaseEnabled()) {
   const bytes = await checkDeploymentBudget(path.resolve('dist'));
   console.log('Site archive expands to ' + bytes + ' bytes, including file headers; 64 KiB reserved for packaging metadata.');
 }
}

// Apply the release plan before copying, so archived and duplicate raw models
// never occupy temporary output. Source files remain byte-for-byte unchanged.
export async function copyPublicAssetPackage(sourceDir,destinationDir,{aliases={},omitted=new Set(),compressed=new Set(),overrides={}}={}){
 let files=0,skipped=0,saved=0;
 for(const name of [...new Set([...await assetFiles(sourceDir),...Object.keys(overrides)])]){
  const url='/'+name;if(aliases[url]||omitted.has(url)){skipped++;continue;}
  const source=overrides[name]??path.join(sourceDir,name),corePayload=scannerCorePayloadPath(name),destination=path.join(destinationDir,corePayload??name);
  await fs.mkdir(path.dirname(destination),{recursive:true});
  if(compressed.has(url)||corePayload){
   const raw=await fs.readFile(source),packed=compressModelAsset(raw);
   await fs.writeFile(destination,packed);saved+=raw.length-packed.length;
  }else await fs.copyFile(source,destination);
  files++;
 }
 return {files,skipped,saved};
}

// Stream the same tar format used by Sites without writing another archive.
// Long paths and filesystem metadata make a fixed per-file allowance unreliable.
export async function checkDeploymentBudget(directory, limit = 256 * 1024 * 1024) {
  const root = path.resolve(directory);
  const bytes = await new Promise((resolve, reject) => {
    const child = spawn(process.platform === 'win32' ? 'tar.exe' : 'tar',
      ['-cf', '-', path.basename(root)], {
        cwd: path.dirname(root), env: {...process.env, COPYFILE_DISABLE: '1'},
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    let size = 0, error = '';
    child.stdout.on('data', chunk => { size += chunk.length; });
    child.stderr.on('data', chunk => { error = (error + chunk.toString()).slice(-4000); });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve(size) : reject(new Error('Cannot measure deployment archive: ' + error)));
  });
  assert(bytes + 64 * 1024 <= limit, 'Site archive exceeds the deployment limit including file headers and packaging metadata: ' + bytes + ' bytes.');
  return bytes;
}


// Debugging maps do not belong in the deployed Worker archive. Preserve them
// separately; this leaves every executable module and immutable asset intact.
export async function archiveServerMaps(serverDir, destinationDir) {
  let count=0;
  async function visit(directory) {
    for (const item of await fs.readdir(directory,{withFileTypes:true})) {
      const file=path.join(directory,item.name);
      if(item.isDirectory()) await visit(file);
      else if(item.isFile()&&item.name.endsWith('.map')) {
        const destination=path.join(destinationDir,path.relative(serverDir,file));
        await fs.mkdir(path.dirname(destination),{recursive:true});
        await fs.rename(file,destination);count++;
      }
    }
  }
  await visit(serverDir);return count;
}

// Vite can emit a browser worker into both builds even when SSR no longer
// references it. Keep its public copy and archive only byte-identical,
// unreferenced server output. Executable SSR modules are never removed.
export async function archiveUnusedBrowserAssets(clientDir,serverDir,destinationDir){
 const names=await assetFiles(serverDir),scripts=names.filter(name=>name.endsWith('.js'));
 const text=new Map(await Promise.all(scripts.map(async name=>[name,await fs.readFile(path.join(serverDir,name),'utf8')])));
 let count=0;
 for(const name of scripts.filter(name=>name.includes('/_next/static/workers/'))){
  const publicName=name.slice(name.indexOf('_next/')),filename=path.basename(name);
  if([...text].some(([other,source])=>other!==name&&source.includes(filename)))continue;
  const serverFile=path.join(serverDir,name),clientFile=path.join(clientDir,publicName);
  let client;try{client=await fs.readFile(clientFile);}catch(error){if(error.code==='ENOENT')continue;throw error;}
  if(!client.equals(await fs.readFile(serverFile)))continue;
  const target=path.join(destinationDir,name);await fs.mkdir(path.dirname(target),{recursive:true});
  await fs.rename(serverFile,target);count++;
 }
 return count;
}

import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { siteContent, applicationAssets } from './site-content.mjs';
import { assetFiles, privateAssetReason, reviewedAssetPayload } from './ip/asset-boundary.mjs';
import siteUse from '../data/site-use.json' with {type:'json'};
import {validateCompactPublication} from './vite/e36-compact-preview-plugin.mjs';

/** @param {string} [root] */
export async function checkPublicAssets(root) {
const content = root === undefined ? siteContent() : {
  publicDir: path.join(root, "public"),
  assetIndex: path.join(root, "data/ip/public-assets.json"),
};
const { publicDir, assetIndex } = content;
const lock = JSON.parse(await fs.readFile(assetIndex, 'utf8'));
const actual = await assetFiles(publicDir);
const expected = Object.keys(lock.files).sort();
if (root === undefined && content.release) {
  const receiptPath = path.resolve(publicDir, '..', 'e36-compact-release.json');
  try { validateCompactPublication(JSON.parse(await fs.readFile(receiptPath, 'utf8'))); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (siteUse.mode === 'noncommercial-reference' && actual.includes('ads.txt')) {
    const sellers = (await fs.readFile(path.join(publicDir, 'ads.txt'), 'utf8')).split(/\r?\n/).filter(line => line.trim() && !line.trim().startsWith('#'));
    if (sellers.length) throw new Error('Advertising sellers must be removed from a noncommercial reference build');
  }
}
if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error('Public assets changed. Review provenance and run npm run ip:inventory; do not copy unpublished models or masters into public.');
await checkInventoryFiles(publicDir, actual, lock);
return actual.length + (root === undefined && content.release ? await checkApplicationAssets() : 0);
}

async function checkInventoryFiles(publicDir, files, lock) {
for (const filename of files) {
  const reason = privateAssetReason(filename);
  if (reason) throw new Error(`Public asset rejected (${reason}): ${filename}`);
  const bytes = await fs.readFile(path.join(publicDir, filename));
  const sha = createHash('sha256').update(reviewedAssetPayload(filename, bytes)).digest('hex');
  if (sha !== lock.files[filename]) throw new Error(`Public asset changed without provenance review: ${filename}`);
}
}

export async function checkApplicationAssets(root = process.cwd()) {
 const lock = JSON.parse(await fs.readFile(path.join(root, 'data/ip/public-assets.json'), 'utf8'));
 await checkInventoryFiles(path.join(root, 'public'), applicationAssets, lock);
 return applicationAssets.length;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const count = await checkPublicAssets();
  console.log(`PASS: ${count} public files match the reviewed release inventory; no source documents, maps, archives, keys or editable masters.`);
}

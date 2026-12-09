import fs from 'node:fs';
import path from 'node:path';
import { siteContent } from '../site-content.mjs';
import {assetFiles} from './asset-boundary.mjs';
import { gunzipSync, gzipSync } from 'node:zlib';

const registry = 'data/digital-twin/';
const current = ['public-reference', 'vehicle-references', '525i-service-release', 'e30-candidate','e30-vehicle-references'];
const previous = ['workshop-panel-archives', 'reference-archives', '525i-automatic-reference'];
// Earlier readers may still be using an older manifest. Compress only new
// service meshes and compatible archived paths.
const firstGuidedRepairGeometry = {e30:1191,e34:1047,e36:53};
const manifestPath = /^\/models\/(?:e34|e30|e36)-lore\/r\d+\/manifest\.[a-f0-9]{64}\.json$/;

function modelPins() {
  return [...current, ...previous, ...(process.env.E34_E36_BUILD==='1'?['e36-reference']:[]),...(process.env.E34_E36_COMPACT_BUILD==='1'?['e36-compact-reference','e36-compact-archives']:[])].flatMap(name => {
    const value = JSON.parse(fs.readFileSync(registry + name + '.json', 'utf8'));
    if (name === 'reference-archives') return Object.values(value);
    return value;
  });
}

export function releaseManifestPaths() {
  return new Set(modelPins().filter(pin => !pin.previewOnly).map(({ manifestUrl }) => {
    if (!manifestPath.test(manifestUrl)) throw Error('Invalid released model manifest path');
    return manifestUrl;
  }));
}

export function modelAssetPackage(aliases) {
  const {publicDir}=siteContent();
  const pins = modelPins();
  const previewDirectories = new Set(pins.filter(pin => pin.previewOnly).map(pin => path.posix.dirname(pin.manifestUrl)));
  const kept = new Set();
  const compressed = new Set();
  for (const pin of pins.filter(pin => !pin.previewOnly)) {
    const { assets,catalog } = JSON.parse(fs.readFileSync(publicDir + pin.manifestUrl, 'utf8'));
    // E36 first ships with the bounded catalog reader. Earlier E30/E34 readers
    // keep their existing catalog bytes at their immutable URLs.
    if(pin.id.startsWith('e36-'))for(const asset of [...Object.values(catalog.assemblies),catalog.search]){
      const url=aliases[asset.url]??asset.url;
      kept.add(url);compressed.add(url);
    }
    for (const asset of assets) {
      const url = aliases[asset.url] ?? asset.url;
      kept.add(url);
      const directory = path.posix.dirname(url);
      const revision = /^\/models\/(e30|e34|e36)-lore\/r(\d+)$/.exec(directory);
      const guidedRepairAsset = pin.id==='e36-318ti-compact-manual' || revision && Number(revision[2]) >= firstGuidedRepairGeometry[revision[1]];
      // Keep the archived reference available within the Site package limit.
      // The Workshop loader accepts both raw and gzip geometry at these URLs.
      const archivedServiceAsset = /^\/models\/(?:e34-lore\/r(?:19|24|1008|1021)|e30-lore\/r(?:1144|1159))$/.test(directory);
      if (guidedRepairAsset || archivedServiceAsset || previewDirectories.has(directory) || (pin.id.startsWith('e30-') && pin.revision >= 1177 && directory === path.posix.dirname(pin.manifestUrl))) {
        compressed.add(url);
      }
    }
  }
  for (const [alias, canonical] of Object.entries(aliases)) {
    if (!previewDirectories.has(path.posix.dirname(alias))) kept.add(canonical);
  }
  const omitted = new Set();
  for (const directory of previewDirectories) {
    if (!fs.existsSync(publicDir + directory)) continue;
    for (const name of fs.readdirSync(publicDir + directory)) {
      const url = directory + '/' + name;
      if (!kept.has(url) && !kept.has(aliases[url])) omitted.add(url);
    }
  }
  return { compressed, omitted };
}

/** HTTP content encoding keeps decoded bytes and immutable URLs unchanged for older readers. */
export function isTransportEncodedAsset(name) {
  return /^(?:models\/.*\.(?:glb|json)|catalog\/workshop\/.*\.json|scanner-runtime\/ocr\/core\/tesseract-core(?:-simd|-relaxedsimd)?-lstm\.wasm\.js)$/.test(name);
}
export async function transportEncodedAssets(publicDir) {
  return new Set((await assetFiles(publicDir)).filter(isTransportEncodedAsset).map(name=>'/'+name));
}
export const transportHeaders = '\n/models/*.glb\n  Content-Encoding: gzip\n/models/*.json\n  Content-Encoding: gzip\n/catalog/workshop/*.json\n  Content-Encoding: gzip\n/scanner-runtime/ocr/core/*.wasm.js\n  Content-Encoding: gzip\n';

export function compressModelAsset(bytes) {
  return gzipSync(bytes, { level: 9 });
}

export function unpackModelManifest(bytes) {
  return gunzipSync(bytes, { maxOutputLength: 4 * 1024 * 1024 });
}

export function unpackModelGeometry(bytes) {
  return gunzipSync(bytes, { maxOutputLength: 8 * 1024 * 1024 });
}

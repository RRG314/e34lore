import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import { dirname } from 'node:path';
import { build } from 'esbuild';

export const sha = bytes => createHash('sha256').update(bytes).digest('hex');
export const readJson = async path => JSON.parse(await fs.readFile(path, 'utf8'));
export const nameOf = url => url.split('/').at(-1);
export async function immutable(path, bytes) {
  await fs.mkdir(dirname(path), { recursive: true });
  try {
    await fs.writeFile(path, bytes, { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    assert.equal(sha(await fs.readFile(path)), sha(bytes), `Existing revision differs at ${path}`);
  }
}
export async function replaceJson(path, value) {
  await fs.writeFile(path + '.tmp', JSON.stringify(value, null, 2) + '\n');
  await fs.rename(path + '.tmp', path);
}
export function linkAssemblyManuals(model, procedures, geometryParts) {
  for (const job of Object.values(procedures).filter(job => job.modelId === model.id && (job.minimumRevision ?? 0) <= model.revision)) {
    for (const id of geometryParts(job)) {
      const node = model.nodes.find(node => node.id === id), binding = model.catalog?.bindings[id];
      assert(node?.assetId && binding, 'Missing repair component reference: ' + job.id + ' / ' + id);
      node.guideIds = [...new Set([...node.guideIds, job.guide])];
      binding.guideIds = [...new Set([...binding.guideIds, job.guide])];
      for (const manual of job.manuals.filter(link => link.href.startsWith('/manual/'))) {
        if (binding.manual.some(link => link.href === manual.href)) continue;
        const url = new URL(manual.href, 'https://e34lore.com'), page = Number(url.searchParams.get('pdf') || url.searchParams.get('page') || 0);
        binding.manual.push({chapter: url.pathname.split('/').at(-1), page, pdf: page,
          printed: manual.title, title: manual.title, href: manual.href, guides: [job.guide]});
      }
    }
  }
}
export async function localReferenceTools() {
  const bundle = await build({
    stdin: { contents: `export {parseReference,members,visibleNodes,defaultView,resolveInitial} from './src/digital-twin/public/model.ts';
      export {parts as canonicalParts} from './src/data/catalog.ts';
      export {catalogPartIdentity} from './src/domain/part-identity.ts';
      export {planFor,separationOffset} from './src/digital-twin/public/explosion.ts';
      export {availableAssemblyServices,assemblyProcedures,assemblyCatalogParts,assemblyGeometryParts} from './src/digital-twin/public/assembly-service.ts';
      import {guidesForSeries,guidesForReference} from './src/repair/library.ts';
      export {guidesForReference} from './src/repair/library.ts';
      export const e36Guides=guidesForReference('e36','e36-325i-coupe-manual'),e36CompactGuides=guidesForReference('e36','e36-318ti-compact-manual'),e30Guides=guidesForSeries('e30'),e34Guides=guidesForSeries('e34');
      export {specsForNode} from './src/servicing/repair-specs.ts';`, resolveDir: process.cwd() },
    bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'silent',
  });
  return import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
}

import { loadCatalogPage, loadCatalogSearch, type CatalogIndex } from "../digital-twin/public/catalog";
import { loadReference, referenceRelease,referencesForSeries } from "../digital-twin/public/load-reference";
import type { CatalogContext, CatalogHit, CatalogPosition } from "../domain/catalog";
import { modelKey, type Series } from "../series/registry";

const references = {
  e30: "e30-325i-coupe-manual",
  e34: "e34-525i-sedan-automatic",
  e36: "e36-325i-coupe-manual",
} satisfies Record<Series, string>;

type BrowseReference = Awaited<ReturnType<typeof browseReference>>;
const loaded = new Map<string, Promise<BrowseReference>>();
function catalogReferences(){
  const contexts=new Set<string>();
  return (Object.keys(references) as Series[]).flatMap(series=>[
    {series,id:references[series]},...referencesForSeries(series).map(ref=>({series,id:ref.id})),
  ]).filter(ref=>{
    const release=referenceRelease(undefined,ref.id);if(!release)return false;
    const key='contextId' in release&&typeof release.contextId==='string'?release.contextId:ref.id;
    if(contexts.has(key))return false;contexts.add(key);return true;
  });
}

async function browseReference(series: Series,id:string) {
  const ref = await loadReference(AbortSignal.timeout(20000), undefined, id);
  const { catalog, vehicleReference: vehicle } = ref;
  if (!catalog || !vehicle) throw Error("The local catalog reference could not load.");
  const context: CatalogContext & { series: Series } = {
    id: catalog.context.id, name: catalog.context.name, scope: catalog.context.scope,
    series, model_id: modelKey(series,vehicle.model), model_year: vehicle.year, body: vehicle.body,
    engine: vehicle.engine.replace(/B\d\d.*$/,''), market: null, expected_pages: catalog.coverage.expectedPages,
    imported_pages: catalog.coverage.sourcePages, assembly_count: Object.keys(catalog.assemblies).length,
    position_count: catalog.coverage.sourcePositions, distinct_parts: catalog.coverage.distinctNumbers,
    import_status: catalog.coverage.sourcePages >= catalog.coverage.expectedPages ? "complete" : "partial",
  };
  return { catalog, context };
}

function reference({series,id}:{series:Series;id:string}) {
  const cached = loaded.get(id);
  if (cached) return cached;
  const fetch = browseReference(series,id).catch(error => {
    loaded.delete(id);
    throw error;
  });
  loaded.set(id, fetch);
  return fetch;
}

const eq = (params: URLSearchParams, field: string) => {
  const raw = params.get(field);
  return raw?.startsWith("eq.") ? raw.slice(3) : null;
};

function assemblyRow(page: CatalogIndex["assemblies"][string]) {
  return { id: page.id, title: page.title, source_category: page.category,
    source_id: page.key, boundary: page.key, catalog_context_id: page.contextId };
}

async function positionRows(ref: BrowseReference, assemblyId: string, signal: AbortSignal) {
  const page = await loadCatalogPage(assemblyId, signal, ref.catalog);
  return page.items.map(item => ({
    id: item.id, part_id: item.partId, assembly_id: assemblyId, context_id: ref.context.id,
    reference: item.reference, source_name: item.name, required_quantity: item.quantity,
    package_quantity: item.packageQuantity, conditions: item.conditions, source_url: page.sourceUrl,
    source_sha256: page.sourceSha256, active: true,
    parts: { id: item.partId, name: item.name, number_normalized: item.number },
    assemblies: assemblyRow(ref.catalog.assemblies[assemblyId]), vehicle_catalog_contexts: ref.context,
  } satisfies CatalogPosition & { assemblies: ReturnType<typeof assemblyRow>; vehicle_catalog_contexts: CatalogContext; package_quantity: number | null }));
}

export async function referenceCatalogRows(table: string, params: URLSearchParams, signal: AbortSignal, preferredSeries?:Series): Promise<object[]> {
  const contextId=eq(params,'catalog_context_id')||eq(params,'context_id')||eq(params,'assemblies.catalog_context_id');
  const series=catalogReferences().filter(ref=>{
    const release=referenceRelease(undefined,ref.id);
    return !!release&&(!eq(params,'series')||ref.series===eq(params,'series'))&&
      (contextId?'contextId' in release&&release.contextId===contextId:!preferredSeries||ref.series===preferredSeries);
  });
  const refs = await Promise.all(series.map(reference));
  signal.throwIfAborted();
  if (table === "catalog_inventory") return refs.map(ref => ref.context);
  if (table === "assemblies") return refs.flatMap(ref => Object.values(ref.catalog.assemblies).map(assemblyRow));
  if(table==='technical_drawings'&&!eq(params,'assembly_id'))return refs.flatMap(ref=>Object.values(ref.catalog.assemblies).flatMap(page=>page.drawingPreviews??[]));

  const assembly = eq(params,"assembly_id"), position = table === "part_assembly_positions" && eq(params,"id");
  const part = eq(params,table === "parts" ? "id" : "part_id");
  const number = table === 'parts' ? eq(params,'number_normalized') : null;
  const requestedAssembly = assembly || (position ? position.split("-").slice(0,-1).join("-") : null);
  if (requestedAssembly) {
    const ref = refs.find(ref => !!ref.catalog.assemblies[requestedAssembly]);
    if(!ref)return [];
    if(table==='technical_drawings')return (await loadCatalogPage(requestedAssembly,signal,ref.catalog)).drawings??[];
    return await positionRows(ref,requestedAssembly,signal);
  }
  if (!part&&!number) return [];
  const parts: object[] = [], positions: CatalogPosition[] = [];
  for (const ref of refs) {
    const index = await loadCatalogSearch(signal,ref.catalog);
    const matches = index.filter(row => part ? row.partId === part : row.number === number);
    if (!matches.length) continue;
    if (table === "parts") {
      const match = matches[0], page = ref.catalog.assemblies[match.assemblyId];
      parts.push({ id: match.partId, name: match.name, number_normalized: match.number, detail: {},
        sources: { title: page.title, url: page.sourceUrl } });
      break;
    }
    for (const id of new Set(matches.map(row => row.assemblyId))) {
      positions.push(...(await positionRows(ref,id,signal)).filter(row => row.part_id === part));
    }
  }
  return table === "parts" ? parts : positions;
}

export async function referenceCatalogSearch(data: Record<string, unknown>, signal: AbortSignal): Promise<CatalogHit[]> {
  const words = typeof data.search_query === "string" ? data.search_query.toLowerCase().match(/[a-z0-9]+/g) || [] : [];
  const series = catalogReferences().filter(ref=>{
    const release=referenceRelease(undefined,ref.id);
    return (!data.series_filter||data.series_filter===ref.series)&&(!data.context_filter||release&&'contextId' in release&&release.contextId===data.context_filter);
  });
  const results: CatalogHit[] = [];
  for (const ref of await Promise.all(series.map(reference))) {
    if (data.context_filter && data.context_filter !== ref.context.id) continue;
    const rows = await loadCatalogSearch(signal,ref.catalog);
    for (const row of rows) {
      if (!words.every(word => (row.name.toLowerCase()+" "+row.number).includes(word))) continue;
      const { number, positionId, assemblyId } = row;
      if (typeof data.after_number === "string" && (number < data.after_number || number === data.after_number &&
        (typeof data.after_position !== "string" || positionId <= data.after_position))) continue;
      results.push({ position_id: positionId, part_id: row.partId, number_normalized: number, name: row.name,
        assembly_id: assemblyId, assembly_title: ref.catalog.assemblies[assemblyId].title,
        context_id: ref.context.id, context_name: ref.context.name, reference: "", required_quantity: null, conditions: [] });
    }
  }
  results.sort((a,b) => a.number_normalized.localeCompare(b.number_normalized) || a.position_id.localeCompare(b.position_id));
  const unique = data.after_position || data.context_filter ? results :
    [...new Map([...results].reverse().map(row => [row.part_id,row])).values()].reverse();
  return unique.slice(0,typeof data.max_results === "number" ? Math.min(100,Math.max(1,data.max_results)) : 31);
}

"use client";
import {useKeyedResource} from "../hooks/use-keyed-resource";
import { db, useApp } from "./context";
import { formatPartNumber } from "../domain/fitment";
import { catalogSearchQuery, rankCatalogSuggestions, type CatalogIdentityHit } from "../domain/catalog";
import { catalogOrderingRows } from "../lib/catalog-integrity";
import { findSeriesCatalogParts } from "../series/catalog";
export type PartIdentity = {
  id: string;
  name: string;
  number_normalized: string | null;
  positionId?: string;
  assemblyId?: string;
  contextId?: string;
  contextName?: string;
};
export function CatalogPartField({
  value,
  selected,
  onChange,
  onSelect,
  catalogOnly=false,
  contextId,
  contextOnly=false,
  disabled=false,
  label="Manufacturer / OEM number or catalog search",
}: {
  catalogOnly?: boolean;
  contextId?: string;
  contextOnly?: boolean;
  disabled?: boolean;
  label?: string;
  value: string;
  selected: PartIdentity | null;
  onChange: (value: string) => void;
  onSelect: (part: PartIdentity) => void;
}) {
  const {series, seriesEnabled} = useApp();
  const query=value.trim();
  const resource=useKeyedResource<PartIdentity[]>(JSON.stringify([series,query,selected?.id,catalogOnly,contextId,contextOnly]),async signal=>{
    if(contextOnly&&!contextId)return [];
    const number=query.replace(/[\s-]/g,"");
    if (seriesEnabled) {
      return findSeriesCatalogParts(series, query, contextId, 8, signal,contextOnly?'context':'series');
    }
    if(!contextOnly&&/^\d{11}$/.test(number)){
      const r=await db.from("parts").select("id,name,number_normalized").eq("number_normalized",number).abortSignal(signal).maybeSingle();
      if(r.error)throw r.error;return r.data?[r.data]:[];
    }
    const params={search_query:catalogSearchQuery(query),max_results:30};
    const lookup=contextId ? db.rpc("catalog_find_parts",{...params,context_filter:contextId})
      : db.rpc("catalog_search_parts",params);
    const r=await lookup.abortSignal(signal);
    if(r.error)throw r.error;
    const seen=new Set<string>();
    return rankCatalogSuggestions(catalogOrderingRows((r.data||[])as CatalogIdentityHit[]),query,contextId).filter(part=>{
      if(seen.has(part.part_id))return false;
      seen.add(part.part_id);
      return true;
    }).slice(0,8).map(part=>({
      id:part.part_id,name:part.name,number_normalized:part.number_normalized,
    }));
  },{enabled:query.length>=2&&!selected&&!disabled,delayMs:250,failureMessage:"Catalog lookup is unavailable. Check your connection and retry."});
  const hits=resource.data||[],error=resource.error,loading=resource.loading;
  return (
    <div className="catalog-part-field">
      <label>
        {label}
        <input
          aria-label={label}
          name="number"
          maxLength={60}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      {selected ? (
        <p className="small">
          Selected part: <strong>{selected.name}</strong> ·{" "}
          {formatPartNumber(selected.number_normalized)}
        </p>
      ) : (
        <>
          {loading && (
            <p role="status" className="small muted">
              Searching catalog…
            </p>
          )}
          {hits.length > 0 && (
            <div
              className="catalog-part-suggestions"
              aria-label="Matching catalog identities"
            >
              {hits.map((part) => (
                <button
                  key={part.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(part)}
                >
                  <code>{formatPartNumber(part.number_normalized)}</code>
                  <span>{part.name}{part.contextName && part.contextId !== contextId && <small> · {part.contextName}</small>}</span>
                </button>
              ))}
            </div>
          )}
          {error && (
            <p role="status" className="small muted">
              {error} <button type="button" className="text-link" onClick={resource.retry}>Retry lookup</button>
            </p>
          )}
          {!disabled&&!loading&&!error&&query.length>=2&&hits.length===0&&<p role="status" className="small muted">No matching catalog records. Try a part name or the complete BMW number.</p>}

        </>
      )}
    </div>
  );
}

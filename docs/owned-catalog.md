# Parts catalog

The catalog joins canonical BMW part numbers to their positions in source assemblies. Keep body, production date, market and equipment restrictions with each ordering observation. A catalog lookup should never infer VIN fitment from a model-year selection.

The demo contains one synthetic cooling assembly per series. To import real records for a separate deployment, use source data you have permission to use. Work from a separate asset pack and preserve source URLs, record hashes and corrections.

## Tables and search

- `parts` remains the canonical identity table. Legacy curated IDs are preserved; newly observed IDs use `bmw-<number>`.
- `vehicle_catalog_contexts` identifies explicit source selections. Unknown body, engine and market are nullable; missing values are never invented.
- `assemblies` extends the existing table with context, category and catalog status.
- `part_assembly_positions` is the public, security-invoker view of ordering observations. Alternatives at one callout retain independent quantities, conditions, source hashes and stable IDs. Superseded observations remain addressable by saved records.
- `catalog_positions` keeps each stable position ID, canonical part, source receipt, listing reference and observation timestamps. Its composite foreign keys preserve exact position/part matches in scans and discussions.
- `catalog_listing_facts` stores an immutable listing fingerprint and its description, quantities and restrictions once, even when several vehicle selections contain the same listing. `catalog_source_receipts` stores each document URL and SHA-256 once per observed assembly revision. Digests use 32-byte binary storage; the public view returns the original hexadecimal strings.
- `part_supersessions` stores direct, source-scoped replacement observations. Replacement relationships do not imply transitive interchange.
- `technical_drawings` accepts a local image or an allowlisted external source image, with source attribution, original coordinate system and selection anchors. External artwork rights remain separate from factual catalog records.
- Private import receipts and position history remain inaccessible to browser clients.

`catalog_inventory` is a security-invoker view. `catalog_find_parts` provides bounded, stable number/position cursors within a source selection. `catalog_search_parts` limits distinct identities, so a frequently repeated fastener cannot consume every result. It also resolves exact archive-only numbers. Both RPCs use the caller's read permissions; browsers have no catalog mutation grant.

## Import

The Python tools under [tools](../tools) normalize records and register source evidence. Keep source snapshots and raw provider material outside Git. A newer import must keep existing canonical IDs and archive superseded positions so earlier links still resolve. Verify search, assembly drawings, and position links against the imported data before release.

Generate imports against the current schema. Generated SQL uses the private `upsert_catalog_position` function rather than `ON CONFLICT` against the public view. Browsers cannot call this importer or change shared evidence. Each generated assembly batch checks its estimated size against the configured database budget and a separate reserve for member activity.

The normalization migrations support an online copy: apply the preparation migration, call `e34_private.stage_catalog_positions(cursor, 5000)` until it returns null, then apply the completion migration. Existing reads continue to use the original table during copying. The final transaction compares every original observation with its normalized representation and preserves all incoming foreign keys before removing the duplicate storage. A mismatch aborts the switch. Fresh installations can apply both migrations normally.

The owner dashboard reports registered accounts, confirmed members, community profiles, database usage and uploaded-file totals separately. These reports require a current staff role and verified authenticator session. The public member-count endpoint returns only the confirmed, non-anonymous account total.

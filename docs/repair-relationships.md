# Component and repair relationships

A selected part can be linked to a service procedure, moved for access to another repair, or simply shown to explain an assembly. These are different relationships. The Workshop and catalog use the same [reverse index](../src/repair/relationships.ts) and [repair list](../src/repair/ComponentRepairs.tsx).

## Sources of a relationship

| Authored field | Meaning in the lookup | What it does not establish |
| --- | --- | --- |
| `catalogParts` | Existing catalog-to-service association; shown under **Service procedures** | It does not mean every listed part is replaced in that job. Some jobs cover a whole assembly. |
| `step.access` | An authored access operation involving the occurrence | It does not distinguish removal, disconnection or opening on its own, or establish that the operation is unconditional. |
| `step.componentRoles` | Explicit removal, disconnection, repositioning, inspection, replacement, installation, reassembly or opening, with optional requirements/conditions | The role is not inferred from a mesh offset or from the wording of an unrelated step. |
| `focus`, `frame`, movement/panel references and procedure `parts` | The part appears in the authored procedure; shown as context unless a stronger authored role exists | Appearance in a frame, geometric attachment or proximity is not a removal dependency. |

Specific role annotations currently cover a subset of the steps. Unannotated operations retain their actual action, source link and step number. They are not relabeled required removal to increase apparent coverage. A conditional annotation must state its condition.

## Existing identities

`ComponentContext` carries the canonical part, ordering position, assembly, catalog source context, installed node, model ID and immutable revision. These remain separate identities. The catalog resolves a position or number to explicit bindings in its selected model; the reverse index then uses **model ID + installed node ID**. It does not join on a part name or assume that matching engine-family words establish fitment.

The same OEM number can identify several occurrences, and one position can have several catalog alternatives. Matching occurrences are retained, while the procedure/step list is deduplicated. A catalog row without individual geometry can retain its written references. No new node or OEM number is generated to make a lookup succeed.

```mermaid
flowchart LR
    C[ComponentContext] --> B[Catalog binding in selected reference]
    B --> N[Installed node IDs]
    P[Authored AssemblyProcedure and steps] --> I[Reverse index by model and node]
    N --> I
    I --> S[Service procedures]
    I --> A[Access operations with source and step]
    I --> R[Other contextual references]
    S --> W[Existing Repair viewer or written guide]
    A --> W
    R --> W
```

## Forward and reverse lookup

The forward data remains in [assembly-service.ts](../src/digital-twin/public/assembly-service.ts) and its assembly-specific modules. `assemblyGeometryParts` identifies occurrences used by the scene, `assemblyAccess` retains the authored access list, and `assemblyScene` applies the ordered transforms. These functions do not derive collision-free real-world removal paths.

`createRepairRelationshipIndex` visits the authored procedures once. Each step contributes its existing component references and optional explicit roles to a map. A lookup reads only the selected model/node buckets. It filters minimum model revisions and merges repeated occurrences without rescanning every procedure. No database table, graph service, vector index, API call or additional model download is required.

The in-memory index is bounded by the bundled authored definitions. It is rebuilt when that module changes. Procedure IDs must be unique; explicit roles must point to an occurrence already present in the authored procedure, and a source must exist for every step. `availableAssemblyServices` separately decides whether the selected model has the meshes and opening controls required to run the 3D job. A written relation can remain useful when that geometry is unavailable.

```mermaid
flowchart TD
    D[Assembly-specific source definitions] --> F[Forward scene and access list]
    D --> I[One reverse index construction]
    F --> V[Available model and opening controls]
    I --> Q[Model ID, revision and installed occurrences]
    Q --> G[Grouped service, access and reference results]
    V --> U[Open 3D repair when available]
    G --> U
    G --> T[Written step and technical source]
```

## Interaction

Select a component, choose **Related repairs**, then open the appropriate procedure. Access operations and contextual appearances are grouped separately from the existing service links. Expand a result to see the exact authored action, step number, available tools and source. Written-step links preserve the component and vehicle reference. **Open 3D repair** starts the existing job from its beginning; opening a reference does not record that real work has been completed.

The existing component vocabulary also accepts phrases such as “repairs involving the water pump” and “procedures requiring water pump removal.” An access-intent search filters to authored access/specific action roles. Ordinary component names, synonyms and OEM-number searches retain their existing routes. There is no generated answer or guessed maintenance operation.

The M50 water-pump example includes the pump service, radiator-hose disconnection, fan/shroud removal, pump extraction and refit. Fan-service frames also show the pump as context. The latter does not establish that fan service requires removal of the pump. If no other procedure actually requires pump removal, the interface must not invent one.

## Verification and contribution

[Relationship tests](../tests/repair-relationships.test.ts) cover forward/reverse membership, source and step retention, revisions, repeated occurrences, model isolation, optional and conditional annotations, context-only geometry and missing repair coverage. With the release asset pack, they also validate applicable occurrence IDs against the actual reference manifests. The normal catalog tests retain context/position and quarantine checks.

Add a role beside the step that establishes it and retain that step's manual source. Do not maintain a second hand-edited reverse database. When extending a procedure copied to another configuration, map its role occurrence IDs and sources along with its geometry references. Invalid annotations should fail validation rather than disappear silently.

This design follows the separation of prerequisites, actions, optional steps and related references in [OASIS DITA tasks](https://docs.oasis-open.org/dita/v1.2/os/spec/common/task2.html) and [step importance](https://docs.oasis-open.org/dita/dita/v1.3/os/part2-tech-content/langRef/technicalContent/step.html). It uses that distinction within the existing application data; it does not claim DITA or S1000D conformance.

## Lookup measurement

A December 8, 2026 local Node 22 measurement used all 152 authored jobs and 2,462 indexed installed occurrences. Index construction took about 21 ms. Across 10,000 warm lookups, median lookup time was 0.0005 ms and the 95th percentile was 0.0014 ms. The comparison that rescanned same-model geometry membership had a 0.99 ms 95th percentile across 1,000 samples; it answers a simpler membership question, not the full classified lookup.

These are source-data microbenchmarks, not browser interaction or network latency. Allocated heap increased by about 4.2 MiB during construction, including allocator effects; this is not a retained-memory measurement. A lookup adds no API requests or transferred bytes because it uses the already bundled procedure data. Device, startup and rendering costs need separate measurement. The index does not load a vehicle's geometry.

The existing written-repair search was also measured over 1,000 warm searches cycling component names, repair-intent phrases, an OEM number and a suspension term: median 0.030 ms, 95th percentile 0.081 ms. This covers the local authored search, not database catalog queries or end-user page loading.

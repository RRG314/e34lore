# Architecture

E34 Lore, E30 Lore and E36 Lore run in one React and TypeScript application. The App Router provides stable public URLs and Vinext serves the app through a Worker on Sites.

## Vehicle and reference data

The central registry in `src/series/registry.ts` groups manufacturer, series, chassis, models and configurations. A chassis entry owns its coverage description, imagery and credits, available resources, default reference and model choices. Availability is controlled by the existing build flags. New chassis reuse the shared page structure and connect their own catalog, manual and immutable model assets.

The root homepage introduces the platform; `/vehicles` browses its registry and `/library` opens the selected chassis' references. Dedicated landing pages live at `/e34`, `/e30` and `/e36`. Established E34 technical URLs remain unprefixed. E30 and E36 technical URLs retain their chassis prefixes. Shared account, Garage and community routes stay universal. Vehicle selection persists on the device; explicit technical URLs take precedence. Changing chassis clears component-specific technical selections.

The shared vehicle context drives the Workshop, catalog, scanner, and service references. Each generation uses its own vehicle definitions, catalog records, manual references, and model revisions. The catalog preserves the source configuration and applicability conditions for a part. Missing evidence stays unknown.

The Three.js Workshop loads immutable manifests and model assets. The existing `ComponentContext` connects selections to source positions, diagrams and service references. Explore, Catalog and Repair share one viewer with independent assembly separation; repair dependencies remain separate from the physical parent tree. Build releases that viewer and restores its bounded session snapshot on return. Saved views and builds resolve against their recorded model revision. [Workshop behavior and data flow](public-workshop.md) · [Model development](digital-twin-workshop.md)

Repair guides and manual locators link to their sources. Follow the stated model, engine, and production conditions when using a reference. [Catalog evidence](owned-catalog.md)

BMW part-number, VIN and source-catalog parsing remain separate, BMW-specific adapters. The registry can describe another manufacturer, but its identifiers, applicability rules and technical sources still need an adapter. E36 references include the 1995 US 325is Coupe and 318ti Compact. Their catalog, wiring, chassis and service differences remain tied to their own sources; a shared interface does not make their coverage identical.

The public roadmap is maintained in `src/data/roadmap.ts`. The homepage preview and full roadmap use that same source, with released tools distinguished from coverage gaps and planned work.

## Accounts and member records

Supabase Auth handles sign-in and recovery. PostgreSQL row-level security enforces ownership for vehicles, maintenance records, builds, scans, and private photos. Members use one Garage for all supported vehicles and explicitly select what to share. Staff operations require a staff role and a verified authenticator session.

Owner vehicle reports reuse selected Garage records and freeze the content shared with a recipient. PDFs are generated on demand; private photos and delivery history remain owner-scoped. [Vehicle reports](vehicle-reports.md)

The baseline schema is in [database](../database). Incremental migrations and Edge Functions are in [supabase](../supabase). [API and data](api-and-data.md) · [Community architecture](community-architecture.md)

## Scanner and analytics

The Part Scanner compares images and reads markings in the browser. Catalog lookups and private saves use the existing backend. [Part Scanner](scanner/README.md)

Cloudflare measures traffic on public pages. Supabase stores daily totals for selected public actions and serves the owner report. The site keeps photos and private Garage records outside analytics. Staff reports are served through the authenticated management area.

## Hosting and verification

GitHub Actions verifies the source. Maintainers publish through Sites after the production build and live checks pass. The browser-installed app uses the same hosted routes. [Development and releases](local-development-and-release.md)

## System boundaries

```mermaid
flowchart TD
    U[Browser or installed browser app] --> R[App Router through Vinext]
    R --> S[Shared Shell and vehicle context]
    S --> W[Workshop and component workspace]
    S --> C[Catalog, scanner, manuals and repairs]
    S --> G[Garage, maintenance and community]
    W --> M[Immutable manifests and model assets]
    W --> C
    G --> A[Supabase Auth]
    G --> P[PostgREST and scoped RPCs]
    P --> D[PostgreSQL with row-level policies]
    G --> E[Edge Functions]
    E --> O[Private object storage and configured email/push]
```

```mermaid
flowchart LR
    V[Saved vehicle configuration] --> X[Selected catalog source context]
    X --> L[Ordering position and source facts]
    L --> P[Canonical part number]
    L --> T[Technical drawing and callout]
    X --> M[Immutable model reference]
    M --> N[Installed occurrence and assembly hierarchy]
    N --> B[Explicit catalog binding]
    B --> L
    N --> Q[ComponentContext]
    Q --> F[Tools, sources and repair relationships]
    Q --> S[Scanner confirmation and private Garage save]
```

A saved vehicle is an owner's record. A model reference is a particular display/mechanical configuration. A catalog context is a source selection with its own year, body, engine, transmission and restrictions. The source selection can be incomplete. None of these records should silently replace the others.

## Logical data and access

| Data domain | Source and relationship | Access boundary |
| --- | --- | --- |
| Catalog | `parts`, `assemblies`, `vehicle_catalog_contexts`, positions, listing facts and source receipts; drawings and supersessions retain source links | Public reference reads; reviewed imports and quarantine rules control claims. Compatibility views are not a second private owner database. |
| Workshop | Immutable JSON/GLB pins, explicit catalog bindings, appearance targets and model revision registrations | Public released references; private inspection/build state remains owner-scoped. An archive pin is retained when saved records depend on it. |
| Repairs | Authored TypeScript definitions, generated guide revisions/step index and editorial archives | Public reference content; user progress and work records are separate. Reverse relationships are derived from the source definitions. |
| Accounts | Supabase Auth identities and sessions, profiles and separately stored staff roles | Ownership predicates govern private rows. Staff actions require the relevant role and active MFA session. |
| Garage | Cars, private scans, photographs, service records, maintenance, installations, journals and builds | One owner account across chassis. Published cars/builds/photos use separate public projections and explicit publication workflows. |
| Reports | Owner drafts, immutable report versions, selected photo copies, hashed share tokens and delivery intents | Owner access; recipients see only a deliberately shared version through an expiring/revocable link. Report data is not public analytics. |
| Community | Threads, replies, editorial submissions, reviews and moderation queues | Public published content, verified-member contributions, restricted moderation. |
| Analytics | Public action allowlists, daily aggregates and authenticated owner reports | No Garage content, photos or private record identifiers in traffic/event reporting. |
| Commercial | Private program approvals, credentials metadata, products, match reviews, offers, campaigns and aggregate accounting | Dormant public interfaces; staff/MFA controls on administration. Server secrets are not stored in public product records. |

```mermaid
flowchart LR
    GH[GitHub source and pull requests] --> CI[Source, demo, policy and package checks]
    CI --> MA[Maintainer release approval]
    MA --> SI[Sites version and Cloudflare Worker]
    SI --> AS[Reviewed public assets]
    SI --> SB[Existing Supabase services]
    SB --> AU[Auth]
    SB --> DB[PostgreSQL]
    SB --> ST[Private Storage]
    SB --> EF[Edge Functions]
    EF --> PR[Configured email, push and directory providers]
```

Sites is the publication service; Cloudflare Workers execute the application and serve its asset package. Supabase provides the database, authentication, private file storage and provider functions. DNS and domain registration are separate operator responsibilities. D1 and R2 are optional platform capabilities, not active application data bindings in the current hosting manifest. This architecture does not use AWS, and the component/repair work adds no infrastructure service.

## Repository source map

| Area | Start here |
| --- | --- |
| Routes, server metadata and response headers | [app](../app), [worker](../worker), [Shell](../src/components/Shell.tsx) |
| Shared UI, selected vehicle and page navigation | [components](../src/components), [vehicle](../src/vehicle), [series](../src/series) |
| Workshop modes, hierarchy and component selection | [digital-twin/public](../src/digital-twin/public), [ComponentContext](../src/servicing/context.ts) |
| Renderer, opening/explosion transforms and bounded loading | [renderer](../src/digital-twin/public/renderer.ts), [layout](../src/digital-twin/public/layout.ts), [graphics](../src/graphics) |
| Geometry and release asset preparation | [tools](../tools), [model pins](../data/digital-twin), [asset boundary](../scripts/ip) |
| Catalog and diagrams | [catalog domain](../src/domain/catalog.ts), [catalog bindings](../src/digital-twin/public/catalog.ts), [owned catalog](owned-catalog.md) |
| Repair procedures, specifications and reverse lookup | [repair](../src/repair), [servicing](../src/servicing), [assembly-service](../src/digital-twin/public/assembly-service.ts) |
| Search | [search domain](../src/domain/search.ts), [repair search](../src/domain/repair-search.ts), catalog RPC definitions under [database](../database) |
| Scanner recognition and photo workflow | [scanner](../src/scanner), [scanner media function](../supabase/functions/scanner-media) |
| Garage, maintenance and vehicle reports | [Owner](../src/components/Owner.tsx), [maintenance](../src/maintenance), [reports](../src/reports) |
| Community, specialists and public projects | [community](../src/community), [directory](specialist-directory.md), [member records](member-cars-and-management.md) |
| Auth, data clients and provider boundaries | [lib](../src/lib), [API/data](api-and-data.md), [functions](../supabase/functions) |
| Dormant offers and sponsorships | [affiliate domain](../src/domain/affiliates.ts), [commercial components](../src/components/Commercial.tsx), [sponsorship](../src/sponsorship) |
| Driving, guidance and analytics | [driving](../src/driving), [guidance](../src/guidance), [analytics](../src/analytics) |
| Schema, migrations and security tests | [database](../database), [migrations](../supabase/migrations), [tests](../tests) |
| Demo, builds, CI and releases | [demo](../src/demo), [scripts](../scripts), [workflow](../.github/workflows/check.yml), [release guide](local-development-and-release.md) |

## Consolidation decisions

Keep the existing App Router/Worker boundary, shared vehicle context and ComponentContext. They already connect the principal workflows. `src/digital-twin/workspace.ts` is not the current resolver path; the public resolver is `src/digital-twin/public/workspace.ts`. Inspection hierarchies and repair access dependencies answer different questions and remain separate.

The private Workshop supports member submissions/inspection archives, while the public Workshop loads released reference assets. Build Studio has its own working state and renderer lifecycle. These are distinct access or editing modes, not interchangeable copies to delete merely because both render a car. Legacy repair routes remain compatibility entry points; avoid removing saved links without a migration/redirect strategy.

The Next package supplies compatible App Router interfaces; Vinext builds those interfaces for the Worker. Vite is the build/development tool, not an additional website. Scanner encoder/OCR runtimes and PDF/font runtimes load for different tasks; do not combine them into the homepage bundle.

## Technology responsibilities

Dependency versions are pinned in [package.json](../package.json) and [package-lock.json](../package-lock.json); the lockfile is the version authority. React renders the shared client interfaces. TypeScript checks the application and domain contracts. Next-compatible App Router modules run through Vinext and the Cloudflare Vite plugin, with Wrangler packaging the Worker. Three.js manages model rendering and graphics disposal. Leaflet supplies directory maps; Recharts renders management charts. Browser OCR uses Tesseract, while Transformers.js supplies the scanner's visual encoder. PDF-lib and Fontkit generate owner report documents.

Supabase JS calls Auth, PostgREST, Storage and the narrow Edge Function APIs. PostgreSQL stores catalog records and member data in separate access domains. React contexts carry the selected vehicle and session; bounded device state carries inspection preferences and drafts. There is no separate global state server. Maintenance delivery uses its existing scheduled worker, Resend email configuration and VAPID web-push credentials. No notification secret belongs in browser code. Provider delivery, bounce handling and device permissions remain operational dependencies.

Vitest covers domain and rendering contracts. Node HTTP checks and disposable PostgreSQL suites cover route and policy boundaries. Python tests cover import/geometry helpers. GitHub Actions installs the pinned dependencies, runs source/demo/security checks and compiles the Android package. Browser interaction and physical-device checks complement those suites; a unit-test pass does not prove a phone permission or inbox delivery.

## Functional connections

```mermaid
flowchart LR
    H[Home and selected vehicle] --> W[Workshop]
    H --> SC[Scanner]
    SC --> C[Catalog and component workspace]
    W <--> C
    C <--> R[Repair guides and manual sources]
    R --> E[Electrical references]
    R --> G[Private Garage and service history]
    D[Diagnostic notes] --> R
    D --> CO[Community discussions]
    C --> CO
    CO --> SP[Specialist directory]
    G --> RP[Owner vehicle reports]
```

## Logical relationships

```mermaid
erDiagram
    CATALOG_CONTEXT ||--o{ CATALOG_POSITION : lists
    CANONICAL_PART ||--o{ CATALOG_POSITION : identifies
    ASSEMBLY ||--o{ CATALOG_POSITION : contains
    CATALOG_POSITION }o--o{ DRAWING : illustrates
    MODEL_REFERENCE ||--o{ INSTALLED_COMPONENT : contains
    INSTALLED_COMPONENT }o--o{ CATALOG_POSITION : binds
    INSTALLED_COMPONENT }o--o{ REPAIR_STEP : referenced_by
    REPAIR_PROCEDURE ||--o{ REPAIR_STEP : authors
    REPAIR_STEP }o--o{ MANUAL_SOURCE : cites
    OWNER ||--o{ SAVED_CAR : owns
    SAVED_CAR ||--o{ PRIVATE_PHOTO : retains
    SAVED_CAR ||--o{ SERVICE_RECORD : records
    SAVED_CAR ||--o{ VEHICLE_REPORT : summarizes
```

This is a logical map, not a proposed schema migration. Models and procedures are authored assets/definitions; their links are not all database foreign keys. A report freezes selected records rather than granting access to the live Garage. Source context and occurrence identities remain distinct from the canonical part number.

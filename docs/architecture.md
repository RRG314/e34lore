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

The baseline schema is in [database](../database). Incremental migrations and Edge Functions are in [supabase](../supabase). [API and data](api-and-data.md) · [Community architecture](community-architecture.md)

## Scanner and analytics

The Part Scanner compares images and reads markings in the browser. Catalog lookups and private saves use the existing backend. [Part Scanner](scanner/README.md)

Cloudflare measures traffic on public pages. Supabase stores daily totals for selected public actions and serves the owner report. The site keeps photos and private Garage records outside analytics. Staff reports are served through the authenticated management area.

## Hosting and verification

GitHub Actions verifies the source. Maintainers publish through Sites after the production build and live checks pass. The browser-installed app uses the same hosted routes. [Development and releases](local-development-and-release.md)

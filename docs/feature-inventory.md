# Feature inventory

E34 Lore is one application for E30, E34 and E36 references, with shared accounts, My Garage and community records. This inventory describes the source on this branch. A published version may use earlier model pins or omit a backend feature that has not been released with it.

**Available** means an implementation exists. **Limited** means its coverage or verification is incomplete. **Dormant** means it is deliberately disabled. **Planned** means it is not an available capability. These labels describe capability, not engineering certification. A passed test covers its stated case; it does not certify every vehicle or real-world repair.

## Reference and repair coverage

<!-- inventory:start -->
| Series | Selectable references | Guided job definitions | Guide entries | With step-level source blocks | Repair topics |
| --- | ---: | ---: | ---: | ---: | ---: |
| E30 | 3 | 26 | 65 | 62 | 168 |
| E34 | 10 | 50 | 78 | 44 | 350 |
| E36 | 2 | 76 | 100 | 100 | 253 |

| Reference | Revision | Modeled part entries | Guided job definitions |
| --- | ---: | ---: | ---: |
| e30-325i-coupe-automatic | 1189 | 513 | 0 |
| e30-325i-coupe-manual | 1211 | 1,219 | 26 |
| e30-325i-coupe-rear-spoiler | 1190 | 550 | 0 |
| e34-525i-sedan-automatic | 1086 | 1,378 | 30 |
| e34-530i-sedan-automatic | 41 | 752 | 0 |
| e34-530i-sedan-manual | 40 | 715 | 0 |
| e34-530i-touring-automatic | 2154 | 1,253 | 10 |
| e34-530i-touring-manual | 2153 | 1,208 | 10 |
| e34-535i-sedan-automatic | 43 | 466 | 0 |
| e34-535i-sedan-manual | 42 | 442 | 0 |
| e34-540i-sedan-automatic | 45 | 752 | 0 |
| e34-540i-sedan-manual | 44 | 718 | 0 |
| e34-reconstruction-reference | 39 | 468 | 0 |
| e36-318ti-compact-manual | 10 | 1,322 | 38 |
| e36-325i-coupe-manual | 72 | 1,373 | 38 |

The scanner image index contains 30 reviewed photographs: 25 positive references across 19 component families and 5 negative examples. 10 positive families have no reviewed photograph; exact-OEM image references: 0. Category recognition is separate from exact part identification.

Generate these tables with `npm run docs:update`; verify them with `npm run docs:check`.
<!-- inventory:end -->

Guide entries include replacement instructions, inspections, planning material and references. A manual locator points to a source; it is not an authored procedure. Step-level source blocks identify citations, not independent approval of each instruction. The current editorial status of the guide libraries is **draft**.

The model count describes selectable configurations, including appearance variants. A modeled part entry can represent an assembly, trim or a simplified display shape. It is not a count of measured OEM components. Catalog bindings can contain several ordering alternatives. Different engine, body and transmission references do not have equal guided-repair coverage.

## Explore, identify and repair

| System | Status and entry | Implementation and connections | Limits and verification |
| --- | --- | --- | --- |
| Homepage and chassis pages | Available: `/`, `/e30`, `/e34`, `/e36`, `/vehicles` | [Series registry](../src/series/registry.ts), [vehicle imagery](../src/data/vehicle-images.json), [homepage](../src/components/Home.tsx) | Released model choices are separate from catalog-only models. Imagery retains source credits. |
| Vehicle configuration | Available: shared vehicle selector | [Vehicle context](../src/vehicle), [reference resolution](../src/vehicle/reference-context.ts), [series registry](../src/series/registry.ts) | Saved car, source-catalog configuration and display reference are distinct. Production and equipment restrictions remain important. |
| Workshop inspection | Available: chassis `/workshop` | [Workshop modes](../src/digital-twin/public/WorkshopExplorer.tsx), [viewer](../src/digital-twin/public/ReferenceWorkshop.tsx), [renderer](../src/digital-twin/public/renderer.ts) | Selection, focus, camera travel, isolation, hierarchy, independent assembly separation and supported opening panels. A geometric explosion is not a repair sequence. |
| Models and opening panels | Available, limited fidelity | [Immutable pins](../data/digital-twin), [geometry tools](../tools), [opening transforms](../src/digital-twin/public/layout.ts) | Parts have different levels of detail and dimensional evidence. Only supported panels open; no claim of a complete 1:1 reconstruction. Archived pins preserve earlier saved views. |
| Component workspace | Available in model, catalog and scanner | [Component identity](../src/servicing/context.ts), [selection resolver](../src/digital-twin/public/workspace.ts), [part panel](../src/digital-twin/public/ComponentPartReference.tsx) | Catalog alternatives, source restrictions, diagrams, tools, service references and community links. A catalog item can lack individual geometry or an exact OEM identity. |
| Component-to-repair lookup | Available, source-dependent coverage | [Reverse relationships](repair-relationships.md), [index](../src/repair/relationships.ts), [shared repair list](../src/repair/ComponentRepairs.tsx) | Distinguishes catalog service links, authored access steps and parts shown for context. Specific roles appear only where annotated; no dependency is invented from proximity. |
| Guided 3D repairs | Available for listed references | [Procedure definitions](../src/digital-twin/public/assembly-service.ts), [written sequence adapter](../src/repair/assembly-walkthroughs.ts) | Model ID, revision, geometry and opening controls gate availability. Counts are much lower than catalog part counts. Tool and torque completeness varies. |
| Written repairs and manual locators | Available: chassis `/repairs`, `/guides/...`, `/manual/...` | [Repair library](../src/repair/library.ts), [E34 manuals](../src/data/manual.ts), [E30/E36 sources](../src/series) | Authored guides and factory contents locators are separate. Some references require external documents. Guides remain drafts; unresolved sizes and torque conflicts are not filled with guesses. |
| Tools and technical specifications | Available, incomplete across the library | [Service specifications](../src/servicing/repair-specs.ts), [tool lists](../src/servicing/service.ts), [source blocks](../src/domain/guide-support.ts) | Exact values are shown when sourced; generic descriptions remain elsewhere. Model animation does not validate torque, access clearance or the actual fitted hardware. |
| OEM catalog and diagrams | Available: chassis `/parts/catalog` | [Catalog domain](../src/domain/catalog.ts), [model bindings](../src/digital-twin/public/catalog.ts), [catalog storage](owned-catalog.md) | Number, description, assembly, position, quantity, source conditions and replacements. Quarantined applicability records are excluded from automatic claims. A matching number is not universal fitment. |
| Interchange and supersessions | Available, evidence-dependent | [Compatibility UI](../src/components/PartCompatibility.tsx), [fitment](../src/domain/fitment.ts), [catalog schema](../database/owned-catalog.sql) | Source-listed replacement chains and candidate alternatives are distinguished. Cross-chassis compatibility needs evidence. |
| Global and component search | Available: chassis `/search`, Workshop search | [Search vocabulary](../src/domain/search.ts), [repair search](../src/domain/repair-search.ts), [indexed catalog RPCs](../database) | Exact numbers and selected source context take priority. Repair-intent phrases reuse component vocabulary. Search results do not diagnose a fault. |
| Wiring and harnesses | Available, limited reconstruction | Chassis `/electrical`, [ETM and routes](../src/data/wiring-routes.ts), [harness geometry](../src/digital-twin/public/wiring-model.ts) | Circuit references, branch isolation and sleeve separation exist. Routing and wire coverage are illustrative; complete pin-to-pin, gauge, connector and production-specific reconstruction is unfinished. |
| Quick reference | Available: chassis `/quick-reference` | [Reference content](../src/data/quick-reference.ts), [model highlights](../src/data/quick-reference-model.ts) | Task highlights and linked service data share the Workshop. Coverage is vehicle/source dependent. |
| Technical library and encyclopedia | Available: `/library`, chassis `/encyclopedia` | [Library UI](../src/components/PlatformPages.tsx), [series registry](../src/series/registry.ts) | An organized entry to existing references, not a separate technical database. |
| Part Scanner | Available, limited recognition | Chassis `/scanner`, [scanner modules](../src/scanner), [scanner documentation](scanner/README.md) | One part, optional additional angles, browser OCR and visual-family comparison, catalog confirmation and private saves. Reviewed reference images cover only part of the catalog; reliable recognition of every part is not implemented. |
| Diagnostic workbench | Available, limited authored coverage | Chassis `/diagnostics`, [diagnostic UI](../src/components/Diagnostics.tsx), [draft handoff](../src/domain/diagnostic-draft.ts) | Records symptoms and observations and links references, community and reports. It is not a comprehensive diagnostic database or an automated diagnosis. |

## Accounts, records and community

| System | Status and entry | Implementation and connections | Limits and verification |
| --- | --- | --- | --- |
| Authentication and account settings | Available: `/account` | [Auth client](../src/lib/supabase.ts), [account components](../src/components), [session guards](../supabase/functions/_shared/request.mjs) | Email confirmation and active-session guards protect contributions and sensitive operations. Hosted email/OAuth delivery needs separate operational checks. |
| My Garage | Available: `/garage` | [Owner UI](../src/components/Owner.tsx), [owned cars](../src/vehicle/use-owned-cars.tsx), [member data](member-cars-and-management.md) | One account for all chassis. Public stories and private saved cars are separate. RLS and HTTP tests cover ownership; no production records are included in the demo. |
| Vehicle photos and scanner saves | Available, account required to retain on server | [Car media function](../supabase/functions/car-media), [scanner media](../supabase/functions/scanner-media), [photo storage](../src/scanner/photo-storage.ts) | Private uploads are separate from approved public/training material. Review permission, rights and labels before promoting a photo to the scanner library. |
| Maintenance and service history | Available: `/garage/maintenance` | [Maintenance UI](../src/maintenance), [worker](../supabase/functions/maintenance), [maintenance guide](maintenance.md) | Mileage/time schedules, completed work, records and opt-in delivery settings. Real email/push receipt and physical-device behavior require live checks. |
| Restoration journals and installed parts | Available in Garage/community | [Journals](../src/components/Journals.tsx), [community schema](../database/community-integration.sql) | Owner records remain separate from explicitly published projects and discussions. |
| Vehicle reports | Owner-controlled reports | `/garage/reports`, [report editor](../src/reports), [report function](../supabase/functions/vehicle-reports), [report documentation](vehicle-reports.md) | Owner-selected records and photos, Letter/A4 PDFs, frozen versions, revocable private links and delivery history. Email delivery requires the configured notification provider. |
| Build Studio | Available: Workshop Build | [Build Studio](../src/build-studio), [architecture](build-studio/architecture.md) | Appearance, parts, work plan, budget and photos. Equipment packages and exact factory reconstruction are incomplete; a preview is not fitment evidence. |
| Community discussion and replies | Available: `/community` | [Community UI](../src/components/Community.tsx), [community domain](../src/community), [community architecture](community-architecture.md) | Posting, replies, tags, repair experiences, moderation and reports. Verified accounts are required for contributions. |
| Public garages and builds | Available, explicit publishing | `/community/cars`, `/garages`, `/builds`, [member records](member-cars-and-management.md) | These are public projections. They do not expose the owner's private Garage, scans or private photographs. |
| Specialist finder and reviews | Available: `/community/specialists` | [Directory](specialist-directory.md), [directory function](../supabase/functions/specialists), [profile UI](../src/components/SpecialistProfile.tsx) | Nearby/business search, map links, directions, featured listings and verified-member reviews. Coverage depends on upstream data; listings do not establish certification. |
| VIN and vehicle identity | Limited; expanded factory decoding planned | Garage vehicle configuration and [vehicle modules](../src/vehicle) | VIN validation/education and reference matching do not reconstruct every BMW factory option. Licensed production-data access remains an unresolved requirement. |
| Notifications | Available, provider/device dependent | [Notification components](../src/components), [maintenance](maintenance.md), [service worker](../public/sw.js) | In-site notifications and configured email/push paths. Browser permission and a valid subscription are required for push. Offline reminders are not guaranteed. |
| Owner/staff administration | Available to authorized staff | `/manage`, `/admin`, [analytics](../src/analytics), [support](../src/support) | Role and MFA/session checks; public visitors receive no operational records or financial data. |
| Analytics and member count | Available | [Analytics routes](../src/analytics/routes.ts), [events](../src/analytics), [Edge collector](../supabase/functions/analytics) | Cloudflare public-page traffic and bounded public-action aggregates are different measurements. Private Garage/photo content is excluded; analytics is not a recording of everything a visitor does. |

## Driving, delivery and operations

| System | Status | Implementation and limits |
| --- | --- | --- |
| Miniature driving and track building | Available, experimental | [Driving modules](../src/driving), [interaction guide](interactive-vehicles.md). Keyboard, touch and supported tilt; obstacles, ramps, tire marks and optional page navigation. Arcade behavior, not an engineering vehicle simulation. |
| Progression and collectibles | Available, experimental | Existing driving/account progression. Server checks and bounded rewards do not make it a separate economy or payment system. |
| Optional task guidance | Available | [Guidance](../src/guidance), [onboarding](onboarding.md). Help remains optional and uses the actual controls. |
| Browser-installed app | Available | [Manifest](../public/manifest.webmanifest), [service worker](../public/sw.js), `/app`. Same hosted routes and account; no independent copy of the catalog. Online navigation stays fresh. |
| Offline support | Limited | Offline fallback and selected safe icons. Private API responses, photos, account pages and the full technical library are not cached for offline use. |
| Android package | Build infrastructure available | [Android project](../android/project). CI compiles a bundle/debug APK. Play publication, signing, verification and distribution are separate from browser installation. |
| Asset delivery | Available, release assets distributed separately | [Content pack](../scripts/site-content.mjs), [packaging](../scripts/ip/prepare-deployment-assets.mjs). Immutable hashes, aliases, bounded decoding, compression and a package-size gate. Editable masters and restricted source documents stay out of public assets. |
| Database, Auth and private storage | Available | Supabase/PostgreSQL, RLS and owner-scoped Storage. [API/data](api-and-data.md). No provider migration is required for these relationship changes. |
| Hosting and deployments | Available | Sites publishes the Cloudflare Worker; GitHub is source and CI. [Release process](local-development-and-release.md). A merge does not publish the site. D1 and R2 are not current application data bindings. |
| Affiliate and retailer infrastructure | Dormant | Matching, destination checks, referral routes, reviews and staff readiness tools exist. [Commercial controls](affiliate-architecture.md). Public offers and referrals remain disabled. |
| Sponsorship and advertising | Dormant | [Sponsorship implementation](sponsorships.md) and advertising management exist behind controls. No public ads, paid placements or sponsorship campaigns are enabled by this audit. |
| Store and payments | Dormant/unfinished activation | Existing exchange/merchandise and Stripe-related code is not an active retail business. Registration, supplier approval, payment setup and licensing cannot be inferred from source code. |
| Contributions and security | Available | [Fork/PR instructions](../CONTRIBUTING.md), [private security reports](../SECURITY.md), [CI](../.github/workflows/check.yml). Maintainer review and a separate production release remain required. |

## Known coverage gaps

The main gaps are depth and verification, not missing navigation tabs: incomplete vehicle fidelity, fewer guided jobs for non-primary configurations, unfinished wire-level reconstruction, uneven exact tool/specification coverage, a limited reviewed scanner image library and guide editorial review. Granular component-role annotations cover fewer steps than the general reverse index; unannotated context is not labeled required removal.

The included demo has original E30/E34 sample geometry and synthetic catalog reads. Full released E36 geometry and complete licensed vehicle/catalog packs are not bundled in a normal checkout. Authenticated provider workflows need a local backend; the portable SQL suites exercise policy contracts with test doubles, not a complete hosted Supabase installation.

Read [architecture and source map](architecture.md), [component/repair relationships](repair-relationships.md), [commercial readiness](affiliate-architecture.md) and [development checks](local-development-and-release.md). The [public roadmap](../src/data/roadmap.ts) tracks product priorities; it is not a list of certified-complete assemblies.

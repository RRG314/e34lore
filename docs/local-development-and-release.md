# Development and releases

## Standalone demo

Run `npm run dev` to use the built-in demo. The browser reads original sample catalog records and model assets. Public repair and reference pages remain available. Use `node scripts/prepare-scanner-runtime.mjs` before testing browser OCR in the development server. The regular build prepares it automatically.

## Local backend

Use a loopback [Supabase stack](https://supabase.com/docs/guides/local-development/cli/getting-started) for authenticated workflows. Set `E34_SITE_MODE=local`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. Use the local publishable key or legacy anon key. The application schema starts with the SQL baseline under `database/` and uses the migrations in `supabase/migrations/`. The disposable SQL suite in `scripts/test-security-db.py` shows the baseline order and covers Auth and Storage policy checks with local test doubles. A full Supabase bootstrap with Auth, Storage and Edge Functions still needs manual setup.

## Release assets

A release asset pack contains a `public/` directory and its reviewed `public-assets.json` manifest. Place it outside tracked source and set `E34_ASSET_PACK` to its directory. Supply only data and assets authorized for the distribution you are building. The test suites that compare actual release files also use the pack. The retained catalog tests read their sources from `catalog-research/catalog-snapshots/` within that pack.

Public action analytics uses the same generated resource registry in the browser, Edge Function and database. Ship its additive migration and the matching analytics function with navigation changes. `npm run analytics:registry:check` and the analytics tests check that boundary.

The production build requires `E34_SITE_MODE=production`, an explicit HTTPS Supabase origin and a publishable key. Set `E34_E30_BUILD=1` for E30 and add `E34_E36_BUILD=1` for E36. Include `E34_E36_COMPACT_BUILD=1` when publishing the existing 318ti Compact; its reviewed `e36-compact-release.json` receipt must be present in the release pack. E36 uses the immutable pin in `data/digital-twin/e36-reference.json`; the release pack must contain its complete model and catalog graph. Development can load the generated E36 receipt, but a release build never reads model assets from `work/`. Keep deployment credentials in the hosting service and the model revisions required by saved views in the release pack. For an existing database, confirm the applied migration history before deploying new migrations. Earlier catalog imports are managed with the corresponding data pack.

The first E36 release needs the `e36_platform_workflows` and `e36_chassis_guides` migrations and its normalized 1995 coupe catalog import before enabling traffic. They register the model, community tags, service guides and step identities used by Garage records. Apply them once, in migration order, through the normal release process. Check the selected context's inventory and a signed-in save before accepting the release. Account and media tables stay in the shared backend.

E36 model and catalog files are losslessly compressed for delivery. Their pinned lengths and hashes describe decoded bytes; the browser verifies both after bounded decompression. Existing E30 and E34 catalog URLs retain their original delivery format. The packaging check enforces the hosting size limit and excludes editable CAD, source photographs, database dumps and private configuration.

GitHub Actions verifies the demo source. A production release is a separate maintainer action. Record the exact source commit, migration versions and released model revisions.

On macOS, run the Sites packaging helper with `COPYFILE_DISABLE=1` to exclude AppleDouble filesystem metadata. The build streams an uncompressed archive to count file headers and metadata against the 256 MiB hosting limit, with 64 KiB reserved for packaging metadata. Check the final archive's expanded byte size before uploading; the sum of its source files alone is insufficient.

## Contributor checks

`npm run typecheck`, `npm test` and `npm run docs:check` run without a hosted database. The documentation check validates source links and the coverage counts derived from the existing guide/procedure definitions and model pins. `npm run docs:update` refreshes those tables after a deliberate coverage change. The catalog/model byte-integrity suites require the separately supplied release pack and explicitly skip those checks when it is absent.

For policy checks, install PostgreSQL locally and set `E34_POSTGRES_BIN` to its `bin` directory. `npm run test:security:db` and `npm run test:affiliates:db` create disposable Unix-socket-only databases and remove them afterward. They use provider test doubles; they do not configure Auth, Storage or Edge Functions in a full Supabase installation. `tests/affiliate-http.mjs` checks the selected source configuration's dormant or active public boundary without following referrals.

The standalone demo contains original E30/E34 sample models, not the complete released cars. Full E36 geometry needs the separately authorized pack. Set no production environment variables for the demo. Contributors can work on domain logic, public UI, synthetic catalog data, tests and documentation without access to a hosting or database account. The normal fork/PR checks do not receive production secrets.

A production release must publish its matching source, reviewed asset inventory, required migrations and provider functions. Reports require the migration, report function and updated maintenance worker described in [Vehicle reports](vehicle-reports.md); merely deploying its editor does not activate that backend. New immutable model pins and guide revisions need their additive registration migrations while retaining earlier saved revisions.

# Retailer links and advertising

The application implements retailer offers, referral links and advertising placements. They are currently dormant: `data/site-use.json` selects `noncommercial-reference`, the database advertising switch is off, and no active affiliate program is assumed. Retailer records and financial administration use the existing backend and staff permissions.

## Catalog offers

Offers link to canonical part identities and, where applicable, an exact catalog position. A public offer requires an approved program, reviewed product match, published offer and checked destination.

Price, stock and shipping observations have separate validity dates. Product changes require a new review. A retailer link alone establishes neither fitment nor interchange.

## Link handling

The [referral route](../app/go) resolves a saved link identifier. Destination hosts and redirect hops are checked against the configured program. Account credentials and private vehicle information are excluded from outbound links.

Public links include the relevant commercial disclosure. Analytics counts remain separate from recorded conversions and revenue.

## Staff tools

Partner administration covers program applications, retailers, product matching, offers, advertising and revenue. Private contracts, contact information and financial records require staff authorization with MFA.

Provider credentials belong in runtime secret storage. Database records hold references to those secrets. Feed imports use the normalization tools and the same review workflow as manually entered offers.

Operators configure the programs and advertising services available in their deployment. See [API and data](api-and-data.md) and [local development and releases](local-development-and-release.md).

Business requests, reference-specific campaigns and sponsor account reporting are described in [Sponsorships](sponsorships.md).

## Disabled-state controls

The existing [site-use policy](../src/site/site-use.ts) is shared by the Worker and application. In noncommercial mode, referral routes return `410` without a redirect, sponsor entry points lead to the noncommercial information page, and `ads.txt` has no active seller record. Responses use `no-store`. Public components suppress offers, paid placements and enrollment. The service worker does not cache those dynamic routes or private administration responses.

Database controls are independent: an approved program, valid checked link, published offer and reviewed part match are required for public retailer results. Advertising also needs `commercial_settings.advertising_enabled`, an enabled placement and a current approved campaign. Contextual sponsor placements add business approval and exact reference restrictions. Staff administration remains available to authorized maintainers while public commercial features are off.

The [isolated database suite](../scripts/test-affiliate-database.sh) exercises enabled and disabled states, reviewed identity matching, expired observations, destination restrictions, accounting and staff/MFA boundaries. [HTTP checks](../tests/affiliate-http.mjs) verify the public dormant boundary without following a referral or generating advertising traffic. These are software contract tests, not proof of approval by a retailer or successful provider sales attribution.

## Readiness and future activation

Activation is a separate owner decision. A configured adapter, template or application draft does not establish a commercial agreement. No external affiliate account, campaign or payment service is created by this architecture.

1. Clear the rights for every distributed model, photograph and catalog/manual asset for the intended use. Confirm each retailer's current program, approval, destination/template rules, tracking parameters, product-data rights and disclosure requirements. Obtain actual agreements and creative permission; do not guess a provider URL format.
2. Use the existing private `/manage/partners` readiness view. Its `affiliate_launch_readiness` RPC requires staff authorization and MFA and reports missing approval evidence, checked links, reviewed matches and publication requirements. It exposes no credential values. Advertising and sponsor controls remain separate. A ready software record is not a legal or provider approval.
3. Keep the existing schema current, including the affiliate partnership, reporting, readiness and contextual-sponsorship migrations under [migrations](../supabase/migrations). Do not reapply baseline migrations to an existing database. Ordinary activation uses the reviewed records and switches rather than a new schema.
4. Configure the deployment with `E34_SITE_MODE=production`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. These configure the application, not affiliate approval. There is no universal affiliate API key: each approved program's `env:` or `vault:` credential reference must point to its actual server-side secret. Supply a provider secret only when its adapter needs it. Never put it in `NEXT_PUBLIC_*`, link parameters or committed environment files.
5. In an isolated backend, use approved test fixtures to check URL generation, allowed destinations/parameters, exact OEM or documented replacement matching, stale price/stock removal, disclosures, authorized administration and feature-off behavior. Run `npm run test:affiliates:db` and the configured `npm run test:affiliates:http`. Real provider callbacks, feed access and commission reconciliation need a separately authorized sandbox/integration test; they are not certified by these fixtures.
6. After explicit release approval, set the source's site-use mode to `commercial`, enable only the intended database programs/placements, rebuild and publish the matching commit. Confirm the browser app receives the new build, public pages show the correct disclosure and unsupported offers remain absent. Do not test with artificial live clicks or purchases.

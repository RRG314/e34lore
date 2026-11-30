# Specialist directory

The specialist finder connects a place and a repair need to a business profile. Browsing is public. Business facts, owner experiences and private ownership claims are stored separately from private cars, scans, photos and maintenance records.

## Search and profiles

`/community/specialists` starts with location search. When the browser already has location permission, nearby search starts automatically. Otherwise, the visitor can choose **Use my location** or enter a town or postal code. Location denial and browsers without geolocation leave manual search available. Device coordinates are rounded to two decimals before transmission and never attached to an account.

Results put locally featured independents first, then BMW and German/European specialists, other independent businesses, and dealerships last. Distance, best-match and recommendation sorting apply within those groups. A nearby BMW dealer is included at the end of the featured section when one is available in the search area. The finder is the second Community tab, after Discussions; a compact homepage form previews three results without loading the map. Legacy `/specialists` URLs redirect to the current route. Service, manufacturer, chassis, engine, business type, classic work, recommendations and ownership filters are available after choosing a place. Broad searches retain businesses with incomplete capability records. Selecting a service or engine requires that capability in the listing or a customer report. Rating, customer-review availability, website and phone filters support narrower searches. Narrower searches require the stated evidence. Relevance considers owner-reported chassis and service work, business-supplied capabilities, distinct customer recommendations, checked dates and distance. Names containing BMW do not establish expertise.

The map and list use the same result page. Moving the map exposes **Search this area**; its bounding rectangle and a surrounding radius define the search. Areas wider than 400 km require zooming in. Results are paginated. A source result cap is disclosed so a dense area is not presented as complete coverage.

Profiles at `/community/specialists/<slug>` contain available public contact details, source links, services, checked dates an embedded location map, Google and Apple directions, and paginated reviews and business responses. Ownership verification confirms control of the business, not technical expertise. Closed records retain their profile. Merged records keep a link to the retained business.

The original three sourced listings and existing specialist community discussions remain available. Regionally featured businesses are selected separately from distance ranking and customer recommendation counts. A feature does not create a rating or a paid relationship. Only moderators can change a featured area's radius.

## Providers and costs

Geoapify is the primary hosted provider when `GEOAPIFY_API_KEY` is configured on the server. Its Places API uses OpenStreetMap data. The key must never be a browser environment variable, a repository file or part of a returned source URL.

The Free plan currently includes 3,000 credits per day. This application permits at most 400 new location requests and 200 business-discovery requests per UTC day. A discovery returns at most 160 places, costing up to eight credits under the documented 20-results-per-credit pricing. Those limits leave a margin below 3,000 credits for normal directory operation; usage elsewhere in the same Geoapify project also consumes its allowance. The limits are conservative safeguards, not a billing guarantee. No paid subscription or automatic upgrade is required.

The optional account-free provider uses Nominatim and Private.coffee Overpass. Nominatim's [usage policy](https://operations.osmfoundation.org/policies/nominatim/) requires explicit end-user searches, no autocomplete or systematic enumeration, identifying requests, caching, and an absolute application-wide maximum of one request per second. The database serializes each provider's requests and imposes a further 1.2-second cooldown. Failed or stalled work has a 30-second lease. Provider URLs can be changed through server configuration without updating the installed app. Public services have no uptime guarantee; saved directory data remains available during discovery failures.

Geoapify and the optional OSM provider have separate cache namespaces. Location results expire after 30 days and business discoveries after seven days. Cached map areas use a coarse 0.1-degree grid. No precise device position or account identifier is stored in the cache. Search text must contain a public town or postal code, not private documents or personal information.

Map tiles load directly from OpenStreetMap with visible attribution, browser caching, a valid origin referrer, and no bulk or offline prefetch. See the [tile policy](https://operations.osmfoundation.org/policies/tiles/). Provider availability and geographic coverage can vary. Imported tags are possible business matches, not vetted repair recommendations.

## Contributions and moderation

Confirmed, active members can suggest a business, contribute an experience, request a correction, claim a profile or report an issue. New-business forms first check existing records. A client request identifier makes submission retries idempotent. Six contributions per member per hour limit queue abuse. Business-fact contributors acknowledge the Open Database License; photographs require permission and creator credit.

Submissions are private until approved. Claims and reports remain private. `/community/specialists/submissions` returns only the current member's submission statuses. Claim proofs, account emails and private Garage records are never included in public profiles or exports.

`/manage/specialists` requires a current moderator session with MFA. It provides approval, rejection, public-fact editing, closure handling, featured-area selection, duplicate merging, experience visibility controls and moderation history. Ownership claims require manual verification through an existing public business contact. A business owner cannot remove feedback or add extra votes through repeat recommendations. Each customer has one current review and a 1–5 rating; edits remain private until approved, with the earlier review still visible. Authors can cancel pending edits or withdraw published reviews. Verified business owners can submit moderated responses to individual reviews. Review-specific reports are private and can be actioned by moderators. Distinct customers count once; disclosed owners, employees and incentivized contributors do not contribute to the customer recommendation count.

Related links are accepted only for public E34Lore discussions and published Garage stories or journals. Visibility is checked again when profiles are read. Linking a private record does not publish it. Photos use explicitly public, permissioned image URLs; private Garage or scanner media is not republished. Native directory photo uploads, booking and quote requests are separate future work.

## Data and capacity

The migration creates six private, RLS-enabled tables. Public reads and member/staff writes use narrow RPC projections and explicit session checks. Provider cache/import operations are service-only. Public business facts contain no member identities. Existing accounts, private storage policies and saved-car tables are unchanged.

Latitude bounding uses a partial B-tree index; a Haversine calculation checks the radius, including the dateline. An existing-schema solution avoids an additional spatial extension for the initial bounded dataset. Review query plans before materially expanding the directory; PostGIS may become appropriate at larger scale.

Provider cache payloads stay below roughly 7.5 MiB, discovery imports stop at 24 MiB of directory relation storage, and all new directory writes stop at 32 MiB. New imports/contributions also stop when total database size exceeds 448 MiB, reserving capacity for member records. The review desk shows storage and provider usage. Relation sizes include indexes and allocated pages; routine autovacuum remains necessary. A database-wide limit cannot be guaranteed by this feature alone.

OpenStreetMap-derived business facts are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) through `specialist_open_data(after_slug)`, in pages of 100 records with a continuation cursor. The finder includes a JSON download. Authored experiences, photographs, claim evidence and member identities are excluded. Preserve OpenStreetMap attribution and Geoapify attribution when using those services.

## Development and release

The credential-free demo retains the original sourced listings. Nearby discovery and contribution writes require a configured backend. The local review adapter uses the same database functions and provider implementation against disposable records; its optional provider credential is read from an ignored, permission-restricted local configuration.

For a release, apply the tracked directory migration and configure the server-only Geoapify secret in the function environment. The `specialists` edge function serves anonymous reads and must be deployed with JWT verification disabled at the gateway; database writes still require authenticated member or moderator RPCs. Set allowed production origins in its entry point. Recheck current provider terms and quotas before increasing caps.

Focused regression coverage lives in `tests/specialist-directory.test.ts` and the existing `tests/specialist-community.sql`. It covers source conversion, safe public URLs, provider limits and failures, geographic distance, evidence ranking, confirmed-account rules, private submissions, MFA moderation, aliases and recommendation integrity. Physical-device geolocation permission and installed-app behavior should also be checked before publication.

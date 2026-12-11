# API and data

The browser uses Supabase Auth, PostgREST and Edge Functions. Use the publishable key in the browser. Server credentials belong to the operator’s environment. The application uses row-level security to distinguish public references, private owner records and staff review.

| Data | Access |
| --- | --- |
| Catalog, released Workshop references and published guides | Public reads. Reviewed imports maintain stable IDs and revisions. |
| Garage vehicles, VINs, photos, private builds and saved scans | Owner reads and writes. Shared builds and approved photos are served through separate public projections. |
| Forum threads and replies | Public once published. Authors manage their own submissions. |
| Moderation reports and technical corrections | Email-confirmed members can submit. Staff need the applicable role and verification to review. Unsigned visitors and legacy anonymous sessions cannot submit to either queue. |
| Owner vehicle reports | Owner-scoped drafts and frozen versions. Selected recipients use expiring, revocable links; private report rows and photos are not public projections. |
| Support, analytics, and affiliate administration | Staff-only access to private records and controls. Public endpoints expose only the relevant readiness, aggregates or approved offers. |

The SQL baseline lives in [database](../database). [Migrations](../supabase/migrations) extend it and [Edge Functions](../supabase/functions) handle provider integrations and scoped uploads. The standalone demo supplies synthetic catalog reads in memory. It needs neither an Auth session nor a hosted API.

## Sponsorship and audience reports

Approved business recognition is a narrow public projection of the existing private sponsorship ledger. Agreement prices, permissions, staff notes and billing identifiers remain private. The sandbox billing function validates confirmed ownership and server-controlled prices; signed Stripe callbacks cannot approve publication. See [sponsorships](sponsorships.md).

Public-page browser measurement starts automatically and respects saved opt-outs, Global Privacy Control and Do Not Track. Its expiring random identifier supports sessions and return visits; it never contains private page history, raw searches or discussion drafts.

Audience reporting separates automatic public action totals, signed-in member activity and the public-page browser sample. Signed-in reporting stores only account/day totals and a 30-minute inactivity session estimate, not page history or Garage content. Members can opt out and erase those activity days in Privacy choices. Records expire after 90 days and cascade on account deletion. Confirmed-member retention uses completed return days with collection coverage and suppresses rates below five eligible members. Cloudflare visits are a separate metric; they must not be relabelled as unique people or combined with member-session totals.

Public Cloudflare measurement also includes approved business-profile paths and the site's fixed sharing campaign. Unknown campaign parameters and private query fields still suppress that beacon. Automatic application action totals cover client-side navigation separately; they are not interchangeable with Cloudflare visit estimates.

Search Console supplies Google Search clicks, impressions and average position separately from website sessions. A dedicated service account needs only Restricted access to the verified domain and the `webmasters.readonly` scope. Its JSON credential belongs in the server secret `GSC_SERVICE_ACCOUNT_JSON`; it must never be included in browser configuration or source control.

When there is no prior import, the daily search-report job starts with up to 90 days. Subsequent refreshes cover the latest seven completed Pacific dates. It requests finalized web-search data, so recent observations can arrive later. The existing owner dashboard and report exports use these retained figures. Query and page dimensions overlap with daily totals and must not be added together. Imports retain only recognized public paths and normalized technical search topics.

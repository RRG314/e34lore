# Sponsorships

Sponsorship publication and enrollment are currently dormant under the site's noncommercial configuration. The following describes the implemented workflow when explicitly enabled; see [commercial controls](affiliate-architecture.md).

`/sponsors` explains placements and opens a private request process. Businesses use their existing E34 Lore account at `/sponsors/account`. Administrators review applications, agreements and campaigns at `/manage/sponsors`; the existing `/manage/partners` workspace remains the commercial settings and ledger interface.

## Publication workflow

1. A confirmed member submits a business request. Contact details and the proposal are private. Requests are limited to three new applications per account per day and thirty retained requests per account. Members can update submitted, declined or withdrawn requests; requests under review cannot be changed concurrently.
2. An administrator with a current MFA session reviews it. Acceptance creates a draft sponsor linked to the applicant's account. It does not approve an agreement or publish an advertisement.
3. Record the agreed fee, currency, billing period, agreement evidence and public business description. Approval requires an amount and agreement evidence. A specialist profile link must match the business website.
4. Create campaign text, a destination on the sponsor's website, creative permission evidence, UTC start/end times and chassis/reference restrictions. The business reviews and approves that version in its account.
5. An administrator activates the campaign. Both the existing site advertising switch and the reference-placement switch must be enabled. Publication also requires an approved sponsor, business-approved creative and a current publication window.

Changes to campaign text, destination, dates, chassis, references or images clear business approval. A live campaign returns to draft. Changes to the agreement's fee, website, currency, billing period or account assignment suspend its reference campaigns. Account reassignment also clears prior creative approval. Account deletion removes requests, clears the contact copied from the application, disconnects the account and suspends its campaigns. Business and payment records remain available to authorized financial administration.

Application, creative and publication updates produce private account notifications. Emailing applicants and sending invoices are operator actions; this feature does not automatically send email, collect money, create Stripe subscriptions or reactivate the marketplace.

## Reference matching

One text advertisement can appear beside a selected catalog component or after a public repair reference. Scanner confirmation, the interactive repair steps, Workshop, private Garage and account/management pages do not contain these placements. Parts pages use these contextual placements instead of the older general display banners.

Targeting uses public chassis, system, canonical part identity or repair-topic identity. All selected restrictions must match. A campaign cannot combine exact part and exact repair restrictions. Part identities must exist in the catalog; the editor offers existing repair topics. Broad catalog groups are supplemented by the named assembly/component when a cooling reference is identified inside the engine group.

Placements name the advertiser and use `rel="sponsored nofollow noopener noreferrer"` with no referrer on outbound links. Public projections exclude application contacts, account identifiers, contracts, prices agreed with the sponsor and staff notes. Advertising does not establish fitment, technical approval or a customer recommendation. Creative and destination claims still require operator review.

## Reporting and financial records

The existing commercial measurement choice controls browser recording. An impression needs at least 50% visibility for one continuous second while the document is visible. A random, per-view UUID prevents a retried impression or click from counting twice. Event receipts contain campaign, event type, time and that random token; they contain no account, IP address, VIN, search terms or referrer. A daily cleanup and cleanup on subsequent events remove old receipts, normally within 24–48 hours. Receipt collection stops at 20,000 rows or the 448 MiB database safeguard. Counters remain estimates and can include automated traffic.

Daily totals reuse `advertising_daily` and its existing 90-day retention. Sponsor accounts can read only their campaigns' totals. The date-filtered CSV contains UTC date, campaign title, visible impressions and outbound clicks. Print opens a separate activity report that excludes applications, private contacts, staff notes, agreements and payment evidence. These figures do not represent unique visitors, orders, conversions or independently audited billable impressions. A suspended/expired or mismatched campaign cannot collect new counts through this endpoint. The old general-ad endpoint excludes reference placements.

Payment recording reuses `sponsorship_payments`. Amounts use integer cents, require a unique receipt reference, use the agreement's currency and cannot have a future receipt date. Receipt dates retain the entered calendar day and the operator’s IANA timezone; future-date checks use that timezone. Receipts are immutable; financial adjustments belong in the existing ledger. Currency totals come from the database across all receipts, independently of the bounded recent-receipt list. Billing status is maintained separately from receipts. This is a sponsorship register, not bank reconciliation or tax accounting.

## Security and capacity

Applications and event receipts use private RLS-enabled tables with direct member/anonymous grants revoked. Narrow RPCs check current confirmed sessions, ownership or administrator MFA. Writes use revision checks. Account exports include the member's sponsorship projection. The existing service worker caches neither these pages nor their account/API responses.

Public HTTPS destinations reject credentials, session parameters and internal hostnames. Text is rendered as text. This feature does not fetch arbitrary submitted URLs, upload advertising files or load third-party ad scripts. Business logos and creative images in the older commercial workspace retain their existing permission requirements; this initial reference format is text.

Application relation storage has an 8 MiB threshold and writes stop when the database exceeds 448 MiB. These application safeguards do not replace monitoring actual Supabase relation, index, log and storage usage. Existing hosting and database infrastructure are reused without a new paid provider.

## Release

Apply `20261201041939_contextual_sponsorships.sql` after the existing commercial and specialist-directory migrations. The migration adds private application/receipt tables, account ownership and campaign restrictions to the existing commercial records. It does not enable either advertising switch or create a sponsor, contract, payment or campaign.

Test request submission/review, business creative approval, changed-content invalidation, exact reference matching, campaign expiry, measurement consent, receipt entry, report exports and account isolation before enabling real placements. Use an agreed campaign brief covering price, dates, placements, creative rights, claims, reporting definitions, changes, cancellation/refund terms and the business contact. Publication requires actual agreement and creative evidence; application acceptance alone supplies neither.

Disclosure and outbound-link handling follow the [FTC native advertising guidance](https://www.ftc.gov/business-guidance/resources/native-advertising-guide-businesses) and [Google's paid-link guidance](https://developers.google.com/search/docs/crawling-indexing/qualify-outbound-links).

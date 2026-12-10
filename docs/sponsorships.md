# Sponsorships

Sponsorships use the existing business directory, private commercial ledger and owner analytics. A sponsor can receive complimentary recognition without a card, Stripe customer, subscription or payment receipt. Website-development work remains a separate agreement.

## Places and business identity

`/sponsors` presents current partners and the application process. `/sponsors/account` contains a business’s private applications, campaigns and reports. Administrators manage agreements, branding, placements and reporting at `/manage/sponsors` with a current verified MFA session.

Link the agreement to the existing specialist profile by its slug and matching business website. Recognition can appear below the homepage hero, in the footer, on that business profile, beside a documented featured build, in Build Studio, or alongside relevant technical content. Campaigns select chassis, systems and placement types. Public pages can show a persistent sponsor logo strip in the footer and one relevant content placement per sponsor. The two locations are measured separately. Up to six eligible sponsors appear, with founding sponsors listed first. Private Garage, account, scanner capture and management pages do not display recognition.

Approved business photographs reuse the specialist directory’s moderated photo records and credits. A business profile can hold up to twelve photographs, with captions and optional links to registered interactive vehicles. Featured-vehicle galleries use those explicit links, or a matching vehicle-specific source page for older records. A general business homepage does not associate every photograph with one vehicle. No member uploads or private Garage photographs enter these galleries.

Profiles load the full gallery through `specialist_gallery`. Directory summaries keep up to six photos for compatibility with existing clients. Sponsor recognition returns up to six photos, prioritizing the sponsor’s associated interactive vehicles.

Business recognition and work attribution are separate. Record the documented connection: work performed by the business, or a vehicle photographed at its workshop. Sponsorship and a workshop photograph alone do not establish who built or modified a vehicle. The specialist directory’s organic ranking, customer ratings, technical claims and fitment results remain independent.

The placement beneath a homepage hero follows the visible interactive vehicle. It appears for the agreement’s selected homepage reference cars or documented featured builds, and disappears on other cars or photograph slides. Selecting a reference car for sponsorship does not identify it as a customer build. The footer banner remains available independently.

## Agreements and publication

1. Accept an application or add an agreement directly. Record the business, public description, fee, currency, billing period and agreement evidence.
2. Choose paid or complimentary. Complimentary agreements require a zero fee and remain unbilled. Founding designation and its date are retained independently of current publication status.
3. Record permission for the exact logo, description, links and associated builds. Approve that branding after checking the evidence. Private notes, agreed benefits and optional development discounts remain in the private agreement record.
4. Create a placement campaign with dates, chassis, systems, recognition locations and creative permission evidence. Record the business’s approval before making it active.
5. Activate recognition for the agreement and enable the recognition publication setting. An optional agreement end date and the campaign window both apply.

Changing approved branding pauses recognition and removes its approval. Changing campaign creative or targeting removes the campaign’s approval. Reapproval does not silently restore active publication. Revision checks prevent overwriting a newer edit.

Recognition has its own publication control. It does not enable advertising networks, affiliate offers or checkout. The application release setting must also permit recognition. Existing noncommercial releases remain unchanged until reviewed for publication. Asset licenses and third-party publication permissions still apply to the resulting site.

## Measurement and reports

Recognition uses anonymous activity totals. It does not set a visitor cookie or store an IP address, VIN, search term, account identity or referrer. One per-page random receipt token prevents duplicate counting on rerenders and retries within each placement. A footer impression and a relevant content impression are separate placements; neither is a unique visitor count. Impressions require at least half the placement on screen for one continuous second while the document is visible.

Reports distinguish visible impressions, placement clicks, profile views, website referrals, booking-link clicks, phone clicks, featured-build views, completed model loads and sharing handoffs. A click does not establish a customer, appointment, purchase or delivered social post. Identifiable staff, marked test accounts and the sponsor’s own account are excluded. Browser automation is excluded where detectable; the totals are not independently audited advertising measurements.

Activity reuses the existing daily campaign aggregates. Reports support UTC date ranges, the previous calendar month, CSV detail and a printable report that can be saved as PDF. Business accounts see their own campaigns. Public responses exclude agreement fees, contact information, ownership IDs, permissions, financial evidence and staff notes.

Receipts expire after 24 hours when subsequent events arrive; the existing cleanup also removes expired receipts. Daily totals are retained for 90 days. Collection stops at 20,000 receipts or the existing 448 MiB database threshold. These safeguards supplement normal storage monitoring.

## Billing

The `sponsor-billing` Edge Function prepares Stripe-hosted subscription Checkout and Customer Portal in a separate sandbox. Proposed package prices require owner approval before becoming offers. The sandbox cannot use a live Stripe key or process a live event. Test subscriptions do not create production revenue receipts or approve public benefits.

The server reads the approved agreement and checks the configured Stripe price against its amount, currency and monthly interval. Clients cannot submit prices, customer identities or return destinations. Confirmed session and agreement ownership checks run before checkout. Creation is rate limited and uses idempotency keys. Signed callbacks are verified against the raw body with a five-minute timestamp tolerance. Current subscription state is retrieved from Stripe, and event IDs prevent replay. Stale observations cannot replace newer billing state. Failed, paused or canceled subscriptions pause paid recognition; payment never overrides the publication review.

Configure the sandbox with server-only `SPONSOR_BILLING_SANDBOX=enabled`, `SPONSOR_STRIPE_TEST_KEY`, `SPONSOR_STRIPE_TEST_PRICES` and `SPONSOR_STRIPE_WEBHOOK_SECRET`. Keep keys in provider secrets, not source or browser configuration. The price mapping uses currency and integer cents, for example `usd:2500`, mapped to a sandbox Price ID. Register callbacks for Checkout completion, subscription creation/update/deletion and invoice paid/failure. Customer Portal requires an enabled sandbox configuration.

Live billing is not enabled by this implementation. Live billing requires a separately reviewed release; replacing the sandbox key cannot enable it. Before accepting real sponsors, approve the packages and agreement terms, verify the business’s Stripe activation and tax obligations, and complete that live-billing review. Complimentary sponsorship must remain independent of that work.

## Security and validation

All agreement, receipt, billing and activity tables are private with RLS enabled. Public APIs return explicit projections; staff actions require verified MFA and member actions require current confirmed sessions. Existing account, Garage and photo records are not migrated.

The database suite exercises publication approvals, public/private boundaries, matching, deduplication, owner exclusions, complimentary handling and account analytics. Billing tests cover authorization, server-controlled prices, sandbox enforcement and signature validation. Use the disposable local review backend for browser checks; it never connects its test accounts to hosted member data.

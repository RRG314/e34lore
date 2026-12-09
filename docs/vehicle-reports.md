# Vehicle reports

Vehicle reports combine selected My Garage records into an owner-prepared document. Open **My Garage → Vehicle reports**, choose a saved car and a purpose, then select the records to include. Reports can be saved without selecting a shop.

## Preparing and sharing a report

The same editor handles a vehicle summary, service history, condition notes, service request, diagnostic observations, restoration history or a custom report. Existing service records, inspections, installed parts, modifications, scans, journal entries, planned maintenance and photographs remain in their original systems.

Completed service and planned maintenance appear in separate sections, with dated records ordered newest first. A shop name appears as **Prepared for** when selected. Service requests need a concern or requested work before sharing; diagnostic notes need a symptom or observation. Incomplete drafts can still be saved.

VIN, contact details, costs and photographs are excluded by default. In Photographs, choose the saved image of the car and any photos of the concern. Label one as **Main vehicle photo**, and label relevant evidence **Problem or concern**. The main photo appears with the vehicle information; problem photos follow the concern, and other selected images remain supporting photographs. Missing images are omitted rather than replaced with a stock car. Scanner suggestions stay distinguishable from owner-confirmed identifications. Owner observations do not become professional findings or verified diagnoses.

Save a draft to keep it in the account. Unsaved text is also recovered in the current browser tab for up to 24 hours; this temporary recovery copy is not a replacement for saving. If a saved report has changed in another session, the editor asks which draft to use and the server rejects stale saves.

Preview, download, email and link sharing create a frozen version. Editing the current draft cannot change an earlier version. A version also retains copies of its selected photographs, so deleting or editing the original Garage record does not rewrite a document already shared. Duplicate, archive, restore and delete actions are available under **Manage this report**.

PDFs support Letter and A4, with an E34 Lore letterhead, website address, repeated page header and numbered footer. The print view removes navigation and controls. On devices supporting file sharing, **Prepare PDF to share** prepares the file and **Share PDF** opens the device menu. Other browsers download the PDF. PDF filenames contain the vehicle description and report title, never a VIN unless the owner has put one in the title.

Private links expire after 1, 7, 14 or 30 days and can be revoked. Anyone holding a working link can read its selected version; recipients need no account. Revocation cannot recall a PDF already downloaded or an email attachment already delivered.

A specialist can be selected before or after creating a report. **Prepare a service request** carries the business's published website and telephone into the editor. Choose a saved report to add that recipient to it. Email addresses are entered by the owner; they are not guessed. Where no address is available, download or print the PDF, share it from the device, call the business or copy the report summary into its contact form. No form is submitted automatically.

Email requires a separate recipient and content review, followed by **Confirm and send**. Submission to the provider, recipient-server delivery, bounces, failures and uncertain submissions have distinct statuses. These are service inquiries, not appointment confirmations, repair estimates or authorizations.

## Architecture and privacy

- `src/reports` supplies the common editor, staging actions, preview and authenticated client.
- `public.vehicle_reports` authorizes each owner operation against a confirmed account and a current database session. Selected records must belong to that owner and car.
- Drafts, frozen versions, private-link hashes and delivery intents live in `e34_private`. Browser roles cannot read those tables or call the privileged runtime directly. Staff status does not grant access to another owner's report.
- The `vehicle-reports` Edge Function validates owner requests and serves recipient links. Link tokens contain 256 random bits; only their SHA-256 hashes are stored. Expiration, revocation and rate limits are checked on every request, including photo and PDF requests.
- The private `vehicle-report-evidence` bucket contains JPEG copies deduplicated by owner and content hash. Served copies are hash-checked. Storage paths cannot select an arbitrary bucket or remote URL.
- PDF generation uses pinned `pdf-lib` and `fontkit`, with a bundled OFL-licensed Noto Sans font. It runs on demand without a headless browser, persistent PDF files or 3D/scanner assets. Unsupported font characters produce an actionable error and preserve the draft.
- Report routes are excluded from application activity collection and optional visitor analytics. Private responses use no-store, no-referrer and no-index headers. Do not add recipient tokens, VINs, contact details or report content to access logs.

## Capacity and retention

Accounts can keep up to 100 reports. A version is limited to 240 KB of structured text; long histories can be divided between reports. Reports accept up to 200 records per category and 12 photos, with at most 6 MB of selected photo data per version. Source selection is paginated, including preselected records beyond the first page. Private photo thumbnails load only as they approach the viewport; visible choices are resized in the browser rather than retaining full-resolution decoded images. The server enforces 4 MB of draft JSON and 8 MB of version JSON per account, with 8 MB and 16 MB site-wide limits respectively. Report photo copies are limited to 32 MB per account and 64 MB site-wide. These are conservative application budgets, separate from the hosting plan's actual capacity.

Sending is limited to five messages per owner and 25 site-wide per rolling day. Each send has a durable delivery intent and provider idempotency key. Uncertain submissions are not retried automatically. Private links allow 90 requests and six PDF generations per minute per link.

The maintenance worker also runs report cleanup, including when reminders are disabled. It marks interrupted sends as unknown, removes orphan photo copies after 24 hours, removes unused prepared email intents after seven days and retains signed event receipts for 90 days. Deleting its associated car also removes that car’s reports and links. Deleting a report removes its versions and links; unused copied media is subsequently cleaned up. Account data exports include reports and the full maintenance export.

## Deployment requirements

Apply `supabase/migrations/20261208011846_vehicle_reports.sql` with the normal migration process. Deploy the `vehicle-reports` function and updated maintenance worker before releasing the frontend. Then publish the site build containing the bundled font, its license and Reports interface together. The existing frontend continues working while the backend is prepared. The font's SHA-256 is pinned in the function; update that pin when replacing the licensed font.

The function uses the existing server-only `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `RESEND_SUPPORT_API_KEY`. `REPORT_EMAIL_FROM` can override the existing `SUPPORT_FROM` sender. Configure `REPORT_EMAIL_WEBHOOK_SECRET` for the signed Resend `email.delivered`, `email.bounced` and `email.failed` callback at `/functions/v1/vehicle-reports/webhook`. Keep all secrets outside source control.

The function's gateway JWT check is disabled in `supabase/config.toml` because recipient links and signed webhooks do not carry owner tokens. Owner actions still validate Auth and the database session in the handler; do not remove those checks. The sending domain needs its existing verified SPF/DKIM configuration and an appropriate DMARC policy. Missing email configuration leaves PDF and link sharing available and gives a clear error before sending.

Before activation, use an authorized test mailbox to inspect the actual received PDF, sender, Reply-To and signed delivery event. Local capture and synthetic callback tests do not verify email deliverability. Test native sharing, direct printing and downloads on the supported physical devices and installed application.

## Verification

Run the existing type, unit and security checks. `tests/vehicle-reports.sql` checks ownership, revoked sessions, explicit selection, immutable versions, sharing expiration/revocation, cleanup and durable delivery intents against real PostgreSQL. `tests/vehicle-reports.test.ts` checks privacy defaults, draft recovery and contextual additions. The local review backend captures email; it never sends those messages to a real business.

## Industry references

[Tekmetric repair authorization](https://support.tekmetric.com/hc/en-us/articles/4421125978391-Digital-Signature-Authorization-Process) and [Shopmonkey inspection signatures](https://support.shopmonkey.io/hc/en-us/articles/47883995635476-Customer-E-Signatures-on-Inspections) distinguish professional approval workflows from information supplied by an owner. E34Lore reports therefore identify their author and do not authorize repairs.

[CARFAX Car Care DIY records](https://support.carfax.com/article/can-i-add-a-diy-service-into-carfax-car-care/) distinguish owner-entered service history from a CARFAX Vehicle History Report. [AutoVitals image and note organization](https://support.autovitals.com/hc/en-us/articles/4408845974420-The-Images-Notes-Editor) supports separating observations and photographs from recommended work. [ALLDATA Repair](https://www.alldata.com/us/en/repair) supplies professional technical information; E34Lore's report references do not replace those procedures or imply an integration.

[Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys) has a limited provider retention window, so E34Lore also stores a durable send intent. [pdf-lib](https://pdf-lib.js.org/) supports the existing JavaScript and Edge architecture without a separate document server.

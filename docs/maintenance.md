# Vehicle maintenance

Maintenance lives in My Garage at `/garage/maintenance`. Each saved vehicle has its own tasks, odometer history, service records, inspections, receipts and costs. Accounts use the same vehicles across E30, E34 and E36.


Account notification settings are available from **Account → Notifications** and the **Notifications** shortcut in My Garage. The Maintenance Settings tab wraps with the other tabs on phones. Device enrollment appears before reminder preferences; profile sharing, sign-in security and account data controls remain in Account.

## Records and schedules

The task library covers 34 maintenance and ownership topics. Owners can add their own tasks, choose applicable topics, disable tasks, record a condition or use a time, distance, operating-hours, calendar or seasonal schedule. Completing several tasks in one service visit updates only those tasks. Partial work does not restart an interval. Unknown history does not count as completed service.

Service records retain the units used when recorded. Replacements and rollovers distinguish the displayed odometer from known cumulative distance. Estimated mileage is shown separately and does not become a confirmed reading. Corrected service and expense records retain their previous versions. Voiding a service removes it from schedule calculations.

The original `owned_vehicles` and `service_records` tables remain the source of vehicle and service history. Maintenance tables live in `e34_private`; authenticated RPCs enforce a current, confirmed account session and ownership. Subscription credentials are never returned to the browser. Staff administration at `/manage/maintenance` requires a verified MFA session.

## Interval sources

- BMW's service indicator is represented by the indication recorded by the owner, rather than an invented fixed oil-service mileage.
- Bentley's *BMW 5 Series Service Manual*, 020-7, Table d, supplies independently published intervals for covered U.S. E34 configurations. Its coolant interval changes for 1995. Its M20 belt interval does not apply to chain-driven engines.
- BMW's U.S. 5/89 *325i / 325is Owner’s Manual*, p. 53 (PDF 54), supplies the specifically scoped 1989 E30 brake-fluid and coolant intervals. Other editions differ; these values are not extended automatically to later cars.
- Other library topics use owner-recorded condition or an owner-defined interval until a matching schedule is verified. An unverified interval is never described as a factory requirement.

Source and applicability appear with each saved task. Definition changes are versioned and apply to future task creation. They do not overwrite a member's schedule or history. Repair links use existing guides and manuals; installed equipment and catalog restrictions still need to match.

## Reminders

The same pure schedule engine runs in the browser and in the `maintenance` Edge Function. A database outbox provides daily per-account channel limits, cycle deduplication, delivery leases, retries and stale-record checks. Quiet hours use the owner's IANA timezone. Weekly and monthly frequency controls apply to email and push summaries. Storage or restoration pauses notifications without stopping component aging.

In-app notices use the existing Garage notifications. Email uses the existing Resend provider. Push uses standard Web Push and the existing `/sw.js`; no second service worker is registered. Devices subscribe only after the member requests permission. Expired push endpoints are disabled. Lock-screen notifications contain a generic count and a Garage link, rather than private vehicle or receipt details.

An `accepted` email status means the provider accepted the message, not that it reached an inbox. Email and push may be delayed by provider, network or device restrictions. iOS/iPadOS push requires a supported installed Home Screen app; browser permission alone is not sufficient on every device.

## Deployment and activation

Do not activate these steps during local development.

1. Apply `20261201041937_vehicle_maintenance.sql` to the intended Supabase project after reviewing its additive changes and backup. It preserves existing vehicles, photos, journals and service entries. Existing service units are frozen using the vehicle preference at migration time and marked as an assumption; earlier unit changes cannot be reconstructed automatically.
2. Deploy `maintenance` with gateway JWT verification **off** (`supabase functions deploy maintenance --no-verify-jwt`). Every member endpoint verifies the token with Auth and checks its active session. The dispatch route instead requires its separate server-only worker key. Redeploy `delete-account` with its existing configuration to include maintenance-document cleanup.
3. Apply `20261201132607_maintenance_delivery_activation.sql`. The function provisions its worker authorization and one stable VAPID key pair in Supabase Vault through a service-role-only RPC. Browser clients can read only the public push key. Back up Vault with the database; do not rotate the VAPID pair during routine deployments.
4. Configure the existing `RESEND_SUPPORT_API_KEY` with a verified sender. `MAINTENANCE_EMAIL_FROM` overrides `SUPPORT_FROM`; the fallback is `E34 Lore <support@mail.e34lore.com>`. `MAINTENANCE_VAPID_SUBJECT` can override the support contact URI. Server environment keys can override Vault credentials, but an overridden worker key must also match the Cron Vault value.
5. Set `maintenance_job.delivery_scope='test'` and `test_user_id` to the confirmed test account. Enable the job row without creating Cron. Opt in only that account and test real email, supported-device push and installed-app notification links. Both evaluation and delivery claims are restricted to that account. Members can use **Check my reminders now** to check only their own reminders, at most once a minute.
6. After delivery checks pass, set the scope to `live`, clear `test_user_id` and call `maintenance_activate(true)` using service-role authorization. This creates `e34-maintenance-reminders` at `*/15 * * * *`. Monitor the first runs at `/manage/maintenance` and in Supabase Cron/Edge logs. Email and push preferences default off. `MAINTENANCE_ENABLED=false` is an additional server kill switch.
7. Deploy the site and service worker together after approval. Check an existing installed app's update and notification permission flow. To stop scheduled processing, call `maintenance_activate(false)`; set `MAINTENANCE_ENABLED=false` to also stop member-triggered checks.

Migrations do not start Cron or send reminders. Test scope prevents any account other than the designated test account from receiving a batch. Notification permission is requested directly from the Enable button, before network waits; stalled permission or subscription requests return a retry message.

## Capacity and retention

No new paid infrastructure is required. Existing Supabase and Resend allowances still apply; this feature does not make those allowances unlimited. The worker runs for a bounded duration, pages accounts and keeps evaluation time separate from delivery time. Each account receives at most one batch per channel per local day. Maintenance email has a site limit below 50 accepted/processing batches per UTC day, leaving capacity for other email. Retries use the same provider idempotency key and stop within its retention window.

Each attachment is at most 5 MiB. Account document reservations are capped at 200 files and 50 MiB and site reservations at 100 MiB. A separate 48 MiB maintenance-record budget includes an allowance per row; it is an application budget, not an exact measurement of Supabase's physical database usage. Monitor the actual database and storage dashboards too.

Only JPG, PNG, WebP and PDF are accepted, with extension, size and magic-byte checks. Files are private and downloads use short-lived, attachment-mode signed URLs. This is not malware scanning; documents are not published or embedded as trusted HTML. Pending uploads expire after an hour. Deleted documents and deleted vehicles queue file cleanup; account deletion removes owned maintenance uploads before deleting Auth records. Completed delivery logs expire after 90 days. Service history and receipts have no automatic age-based deletion.

## Development checks

Run `npm run typecheck` and `npx vitest run tests/maintenance.test.ts tests/account-deletion.test.ts`. The existing disposable database adapter supports maintenance RPCs, private attachment transport and local reminder capture. Its background check runs without an open page. Clock simulation and captured mail exist only in that adapter, not in the deployed Edge Function.

Use a separate disposable database for ownership, revoked-session, concurrent delivery, upload quota and migration tests. Never replay development fixtures or clock simulation against production.

"use client";
import { useEffect, useState } from "react";
import { db } from "./context";
import { ownerDataStatusSchema, type OwnerDataStatus as Status } from "../domain/owner-dashboard";

const size = (bytes: number) => (bytes / 1048576).toLocaleString(undefined, { maximumFractionDigits: 1 }) + " MiB";

export function OwnerDataStatus({ refreshKey }: { refreshKey: string }) {
  const [response, setResponse] = useState<{ key: string; data?: Status; error?: string } | null>(null);
  const current = response?.key === refreshKey ? response : null;
  useEffect(() => {
    let active = true;
    let request: AbortController | null = null;
    const refresh = async () => {
      if (!active || document.visibilityState === "hidden" || request) return;
      const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
      request = controller;
      try {
        const result = await db.rpc("owner_data_status").abortSignal(controller.signal);
        if (result.error) throw result.error;
        const data = ownerDataStatusSchema.parse(result.data);
        if (active) setResponse({ key: refreshKey, data });
      } catch {
        if (active) setResponse(previous => ({ key: refreshKey,
          ...(previous?.key === refreshKey ? { data: previous.data } : {}),
          error: "Account and storage totals could not refresh. Use Check again to retry." }));
      } finally { clearTimeout(timer); request = null; }
    };
    void refresh();
    const interval = setInterval(() => { void refresh(); }, 60000);
    const resume = () => { void refresh(); };
    window.addEventListener("focus", resume);
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      active = false; clearInterval(interval); request?.abort();
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [refreshKey]);
  if (!current) return <p role="status">Loading account and storage totals…</p>;
  if (!current.data) return <p role="status">{current.error}</p>;
  const { accounts, database, storage, signups } = current.data;
  const photoBytes = storage.buckets.reduce((sum, row) => sum + row.bytes, 0);
  return <section aria-label="Accounts and storage">
    <h2>Accounts and storage</h2>
    {current.error && <p role="status">{current.error} The last successful totals are shown below.</p>}
    <p className="small muted">Updated {new Date(current.data.generated_at).toLocaleTimeString()}. Refreshes every minute while this page is visible.</p>
    <div className="owner-stat-grid">
      {[["Registered accounts", accounts.registered], ["Confirmed members", accounts.confirmed],
        ["Awaiting email confirmation", accounts.unconfirmed], ["Community profiles", accounts.community_profiles],
        ["Signed in within 30 days", accounts.active_30d], ["Legacy guest accounts", accounts.guests]].map(([label, value]) =>
        <div key={label}><strong>{Number(value).toLocaleString()}</strong><span>{label}</span></div>)}
    </div>
    <p>The public member count includes confirmed accounts. Guest accounts and unconfirmed registrations are counted separately here.</p>
    <p>Latest registration: {accounts.latest_signup ? new Date(accounts.latest_signup).toLocaleDateString() : "No registrations yet"}.</p>
    <p><strong>Database:</strong> {size(database.bytes)} used against a {size(database.budget_bytes)} budget.
      {" "}{size(database.import_headroom_bytes)} available for catalog additions after the {size(database.reserve_bytes)} reserve for account activity.</p>
    <meter min={0} max={database.budget_bytes} value={database.bytes} aria-label="Database storage used" />
    {database.read_only && <p role="alert">Database writes are disabled. New saves and contributions need attention.</p>}
    {database.import_headroom_bytes === 0 && <p role="alert">Catalog imports are paused to protect space for member records.</p>}
    <p><strong>Uploaded files:</strong> {size(photoBytes)} of {size(storage.budget_bytes)}.</p>
    {photoBytes >= storage.budget_bytes * .8 && <p role="alert">Uploaded files are approaching the storage budget.</p>}
    <details><summary>Storage by table and upload bucket</summary>
      <table><thead><tr><th>Table or bucket</th><th>Storage</th><th>Records</th></tr></thead><tbody>
        {database.tables.map(row => <tr key={row.name}><td>{row.name}</td><td>{size(row.bytes)}</td><td>{row.estimated_rows.toLocaleString()} estimated</td></tr>)}
        {storage.buckets.map(row => <tr key={row.bucket_id}><td>{row.bucket_id}</td><td>{size(row.bytes)}</td><td>{row.objects.toLocaleString()} files</td></tr>)}
      </tbody></table>
    </details>
    <details><summary>Signups in the last 30 days</summary>
      {signups.length ? <table><thead><tr><th>Date (UTC)</th><th>Registered</th><th>Confirmed</th></tr></thead><tbody>
        {signups.map(row => <tr key={row.day}><td>{row.day}</td><td>{row.registered}</td><td>{row.confirmed}</td></tr>)}
      </tbody></table> : <p>No new registrations in this period.</p>}
    </details>
  </section>;
}

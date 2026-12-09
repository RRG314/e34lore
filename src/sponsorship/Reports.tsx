"use client";
import { recognitionRows, recognitionCsv } from "./recognition";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { money } from "../domain/affiliates";
import { downloadText } from "../lib/download";
import { DocumentLink } from "../components/DocumentLink";
import { PageIntro, Modal } from "../components/common";
import { campaignTotals, campaignCsv, sponsorshipUtc } from "./domain";
import { chassis, type Workspace, type Targeting } from "./state";
export function CampaignReferences({ targeting }: { targeting: Targeting }) {
  return (
    <div className="related-links">
      {targeting.series
        .filter((s): s is (typeof chassis)[number] =>
          chassis.includes(s as (typeof chassis)[number]),
        )
        .flatMap((series) => [
          ...(targeting.parts || []).map((id) => (
            <DocumentLink
              key={series + ":part:" + id}
              series={series}
              href={
                "/parts/catalog?part=" +
                encodeURIComponent(id) +
                "&workspace=part"
              }
            >
              {series.toUpperCase()} catalog reference
            </DocumentLink>
          )),
          ...(targeting.repairs || []).map((id) => (
            <DocumentLink
              key={series + ":repair:" + id}
              series={series}
              href={"/repairs/" + encodeURIComponent(id)}
            >
              {series.toUpperCase()} repair reference
            </DocumentLink>
          )),
        ])}
    </div>
  );
}
export function CampaignReport({ data }: { data: Workspace }) {
  const [printOpen, setPrintOpen] = useState(false);
  const [sponsorId, setSponsorId] = useState("");
  const campaigns = data.campaigns.filter(
    (c) => !sponsorId || c.sponsorship_id === sponsorId,
  );
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const [from, setFrom] = useState(() =>
      new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10),
    ),
    [through, setThrough] = useState(() =>
      new Date().toISOString().slice(0, 10),
    );
  return (
    <section className="sponsor-panel" id="sponsor-performance">
      <h2>Sponsor performance report</h2>
      <label>
        Business
        <select
          value={sponsorId}
          onChange={(e) => setSponsorId(e.target.value)}
        >
          <option value="">All permitted businesses</option>
          {data.sponsors.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <p>
        Generated {new Date(now).toLocaleString()}. Select a calendar month or
        another date range, then print or save the report as a PDF.
      </p>
      <div className="sponsor-filters">
        <button
          className="button outline"
          onClick={() => {
            const d = new Date(),
              end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0)),
              start = new Date(
                Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1),
              );
            setFrom(start.toISOString().slice(0, 10));
            setThrough(end.toISOString().slice(0, 10));
          }}
        >
          Previous calendar month
        </button>
      </div>
      <p className="small">
        UTC dates. Recognition totals are anonymous activity counts, with no
        visitor identifier or advertising cookie. Owner and automated tests are
        excluded where identifiable. Legacy advertisements cover visitors who
        allow commercial measurement. Neither is a count of unique people,
        customers or confirmed appointments. Daily records are available for 90
        days.
      </p>
      <details>
        <summary>Measurement definitions</summary>
        <p>
          Visible impressions require at least half the placement on screen for
          one continuous second. Repeated renders count once per page view.
          Website, phone and booking clicks show referral intent; they do not
          establish that a visit or sale took place.
        </p>
      </details>

      <div className="sponsor-filters">
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          Through
          <input
            type="date"
            value={through}
            onChange={(e) => setThrough(e.target.value)}
          />
        </label>
        <button
          className="button outline"
          disabled={!!from && !!through && from > through}
          onClick={() =>
            downloadText(
              campaignCsv(campaigns, data.daily, from, through),
              "sponsorship-activity.csv",
              "text/csv;charset=utf-8",
            )
          }
        >
          Download CSV
        </button>
        <button
          className="button outline"
          disabled={!!from && !!through && from > through}
          onClick={() =>
            downloadText(
              recognitionCsv(
                recognitionRows(campaigns, data.daily, from, through),
              ),
              "sponsor-placement-activity.csv",
              "text/csv;charset=utf-8",
            )
          }
        >
          Download placement detail
        </button>
        <button
          className="button outline"
          disabled={!!from && !!through && from > through}
          onClick={() => setPrintOpen(true)}
        >
          Open printable report
        </button>
      </div>
      {printOpen &&
        createPortal(
          <Modal
            title="Sponsor performance report"
            onClose={() => setPrintOpen(false)}
            wide
          >
            <article className="sponsor-report-print">
              <header className="sponsor-report-brand">
                <Image
                  src="/brand/e34-grille.svg"
                  alt=""
                  width={104}
                  height={30}
                />
                <strong>E34 LORE</strong>
              </header>
              <p>
                e34lore.com · Generated{" "}
                {new Date(now).toISOString().slice(0, 16).replace("T", " ")} UTC
              </p>
              <h1>Sponsor performance</h1>
              <p>
                {from || "All available dates"} –{" "}
                {through || "Latest available date"} (UTC)
              </p>
              <p>
                {data.sponsors.find((s) => s.id === sponsorId)?.name ||
                  "All permitted businesses"}
              </p>
              <button className="button outline" onClick={() => window.print()}>
                Print / save PDF
              </button>
              <div className="sponsor-table-wrap">
                <table className="sponsor-table">
                  <thead>
                    <tr>
                      <th>Business / campaign</th>
                      <th>Campaign dates (UTC)</th>
                      <th>Impressions</th>
                      <th>Link actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {campaigns.map((c) => {
                      const totals = campaignTotals(
                        data.daily,
                        c.id,
                        from,
                        through,
                      );
                      return (
                        <tr key={c.id}>
                          <td>
                            {
                              data.sponsors.find(
                                (s) => s.id === c.sponsorship_id,
                              )?.name
                            }{" "}
                            / {c.title}
                          </td>
                          <td>
                            {sponsorshipUtc(c.starts_at).slice(0, 10)} –{" "}
                            {sponsorshipUtc(c.ends_at).slice(0, 10)}
                          </td>
                          <td>{totals.impressions.toLocaleString()}</td>
                          <td>{totals.clicks.toLocaleString()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <h2>Placement activity</h2>
              {recognitionRows(campaigns, data.daily, from, through).length ? (
                <div className="sponsor-table-wrap">
                  <table className="sponsor-table">
                    <thead>
                      <tr>
                        <th>Date (UTC)</th>
                        <th>Campaign</th>
                        <th>Placement</th>
                        <th>Activity</th>
                        <th>Count</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recognitionRows(
                        campaigns,
                        data.daily,
                        from,
                        through,
                      ).map((r) => (
                        <tr
                          key={[r.day, r.campaign, r.placement, r.event].join(
                            ":",
                          )}
                        >
                          <td>{r.day}</td>
                          <td>{r.campaign}</td>
                          <td>{r.placement}</td>
                          <td>{r.event.replaceAll("_", " ")}</td>
                          <td>{r.count.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>No placement activity was recorded in this period.</p>
              )}
              <p>
                Visible impressions require at least half the placement on
                screen for one continuous second. Anonymous sponsor recognition
                and optional legacy advertisement counts are measured
                separately. Owner and test activity are excluded where
                identifiable. These are activity counts, not unique visitors or
                confirmed customers, appointments or sales. Daily data is
                retained for 90 days.
              </p>
            </article>
          </Modal>,
          document.body,
        )}
      <details>
        <summary>Placement activity detail</summary>
        <div className="sponsor-table-wrap">
          <table className="sponsor-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Campaign</th>
                <th>Placement</th>
                <th>Activity</th>
                <th>Count</th>
              </tr>
            </thead>
            <tbody>
              {recognitionRows(campaigns, data.daily, from, through).map(
                (r) => (
                  <tr key={[r.day, r.campaign, r.placement, r.event].join(":")}>
                    <td>{r.day}</td>
                    <td>{r.campaign}</td>
                    <td>{r.placement}</td>
                    <td>{r.event.replaceAll("_", " ")}</td>
                    <td>{r.count}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </details>
      {from && through && from > through ? (
        <p role="alert">Choose an end date on or after the start date.</p>
      ) : (
        <div className="sponsor-table-wrap">
          <table className="sponsor-table">
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Dates</th>
                <th>State</th>
                <th>Impressions</th>
                <th>Clicks</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => {
                const totals = campaignTotals(data.daily, c.id, from, through);
                return (
                  <tr key={c.id}>
                    <td>{c.title}</td>
                    <td>
                      {sponsorshipUtc(c.starts_at).slice(0, 10)} –{" "}
                      {sponsorshipUtc(c.ends_at).slice(0, 10)}
                    </td>
                    <td className="sponsor-status">
                      {c.status === "active"
                        ? Date.parse(c.ends_at) <= now
                          ? "expired"
                          : Date.parse(c.starts_at) > now
                            ? "scheduled"
                            : "active"
                        : c.status}
                    </td>
                    <td>{totals.impressions.toLocaleString()}</td>
                    <td>{totals.clicks.toLocaleString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!data.campaigns.length && <p>No campaigns have been created.</p>}
        </div>
      )}
    </section>
  );
}
export function PaymentHistory({ data }: { data: Workspace }) {
  const totals = new Map<string, bigint>();
  for (const p of data.payment_totals || data.payments)
    totals.set(
      p.currency,
      (totals.get(p.currency) || BigInt(0)) + BigInt(p.amount_cents),
    );
  return (
    <section className="sponsor-panel">
      <h2>Recorded payments</h2>
      {(data.payment_count || 0) > data.payments.length && (
        <p>
          Showing the latest {data.payments.length} of {data.payment_count}{" "}
          receipts. Totals include all recorded receipts.
        </p>
      )}
      {!!totals.size && (
        <p>
          {[...totals]
            .map(([currency, cents]) => money(cents, currency))
            .join(" · ")}
        </p>
      )}
      <div className="sponsor-table-wrap">
        <table className="sponsor-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Business</th>
              <th>Reference</th>
              <th>Amount received</th>
            </tr>
          </thead>
          <tbody>
            {data.payments.map((p, i) => (
              <tr key={p.id || i}>
                <td>{p.received_on}</td>
                <td>
                  {data.sponsors.find((s) => s.id === p.sponsorship_id)?.name}
                </td>
                <td>{p.external_reference}</td>
                <td>{money(p.amount_cents, p.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.payments.length && <p>No payments have been recorded.</p>}
      </div>
      <p className="small">
        Payment receipts are entered after funds are received. Campaign fees and
        billing status are recorded separately. This page does not charge a card
        or initiate a payment.
      </p>
    </section>
  );
}
export function AccountGate({ admin = false }: { admin?: boolean }) {
  return (
    <div className="page sponsorship-page">
      <PageIntro
        eyebrow="SPONSORSHIP"
        title={admin ? "Sponsorship management" : "Your sponsorship account"}
        description={
          admin
            ? "Sign in with your administrator account."
            : "Sign in to submit a request and follow your campaigns."
        }
      />
      <DocumentLink
        series="e34"
        className="button primary"
        href={
          "/account?next=" +
          encodeURIComponent(admin ? "/manage/sponsors" : "/sponsors/account")
        }
      >
        Sign in
      </DocumentLink>
    </div>
  );
}

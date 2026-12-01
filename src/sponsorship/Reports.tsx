"use client";
import { useEffect, useState } from "react";
import { money } from "../domain/affiliates";
import { downloadText } from "../lib/download";
import { DocumentLink } from "../components/DocumentLink";
import { PageIntro } from "../components/common";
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
  const [printError, setPrintError] = useState("");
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
    <section className="sponsor-panel">
      <h2>Campaign activity</h2>
      <p className="small">
        UTC dates. A recorded impression requires at least half the
        advertisement on screen for one second. Counts cover visitors who allow
        commercial measurement; they are not unique people, purchases or a
        guarantee of all traffic. Daily records are available for 90 days.
      </p>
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
              campaignCsv(data.campaigns, data.daily, from, through),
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
          onClick={() => {
            const w = window.open("", "_blank");
            if (!w) {
              setPrintError(
                "Allow the report window, then try printing again.",
              );
              return;
            }
            w.opener = null;
            const d = w.document;
            d.title = "E34 Lore · Sponsorship activity";
            const style = d.createElement("style");
            style.textContent =
              "body{font:14px system-ui,sans-serif;color:#202a24;margin:32px}h1{font-size:26px}table{width:100%;border-collapse:collapse;margin:24px 0}td,th{padding:10px;text-align:left;border-bottom:1px solid #ccc}p{line-height:1.5}button{padding:10px 16px;cursor:pointer}@media print{tr{break-inside:avoid}button{display:none}}";
            d.head.appendChild(style);
            const main = d.createElement("main"),
              heading = d.createElement("h1"),
              period = d.createElement("p"),
              table = d.createElement("table"),
              head = d.createElement("thead"),
              body = d.createElement("tbody");
            heading.textContent = "E34 Lore · Sponsorship activity";
            period.textContent =
              (from || "All available dates") +
              " – " +
              (through || "Latest available date") +
              " (UTC)";
            const row = (values: string[], header = false) => {
              const tr = d.createElement("tr");
              for (const value of values) {
                const cell = d.createElement(header ? "th" : "td");
                cell.textContent = value;
                tr.appendChild(cell);
              }
              return tr;
            };
            head.appendChild(
              row(
                [
                  "Business / campaign",
                  "Campaign dates (UTC)",
                  "Impressions",
                  "Outbound clicks",
                ],
                true,
              ),
            );
            for (const c of data.campaigns) {
              const totals = campaignTotals(data.daily, c.id, from, through);
              body.appendChild(
                row([
                  (data.sponsors.find((s) => s.id === c.sponsorship_id)?.name ||
                    "") +
                    " / " +
                    c.title,
                  sponsorshipUtc(c.starts_at).slice(0, 10) +
                    " – " +
                    sponsorshipUtc(c.ends_at).slice(0, 10),
                  String(totals.impressions),
                  String(totals.clicks),
                ]),
              );
            }
            table.appendChild(head);table.appendChild(body);
            const note = d.createElement("p");
            note.textContent =
              "Recorded activity for visitors who allow commercial measurement. Counts are not unique visitors, purchases or independently audited billable impressions. Daily data is retained for 90 days.";
            const printButton = d.createElement("button");
            printButton.type = "button";
            printButton.textContent = "Print / save PDF";
            printButton.onclick = () => w.print();
            for(const child of [heading,period,printButton,table,note])main.appendChild(child);
            d.body.replaceChildren(main);
            w.focus();
            setPrintError("");
          }}
        >
          Open printable report
        </button>
      </div>
      {printError && <p role="alert">{printError}</p>}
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
              {data.campaigns.map((c) => {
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

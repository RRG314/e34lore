"use client";
import { useState, type FormEvent } from "react";
import { useApp } from "../components/context";
import { DocumentLink } from "../components/DocumentLink";
import { PageIntro, Modal } from "../components/common";
import { systems } from "../data/catalog";
import { money } from "../domain/affiliates";
import { call, useWorkspace, type Application } from "./state";
import { RecordForm, type Editor } from "./Forms";
import {
  CampaignReport,
  PaymentHistory,
  AccountGate,
  CampaignReferences,
} from "./Reports";
import "./sponsorship.css";
export function SponsorshipManagement() {
  const { user, authReady } = useApp(),
    [filter, setFilter] = useState(""),
    [offset, setOffset] = useState(0),
    { data, error, reload } = useWorkspace(true, filter, offset);
  const [review, setReview] = useState<Application | null>(null),
    [editor, setEditor] = useState<Editor | null>(null),
    [notice, setNotice] = useState(""),
    [failure, setFailure] = useState(""),
    [busy, setBusy] = useState(false);
  if (!authReady) return <p className="page">Checking your account…</p>;
  if (!user || user.is_anonymous) return <AccountGate admin />;
  return (
    <div className="page sponsorship-page">
      <PageIntro
        eyebrow="SITE MANAGEMENT"
        title="Sponsorships"
        description="Review requests, approve reference placements and keep campaign and payment records."
        share={false}
      >
        <DocumentLink series="e34" href="/sponsors">
          Public sponsorship page
        </DocumentLink>
        <DocumentLink series="e34" href="/manage/partners">
          Commercial settings & ledger
        </DocumentLink>
      </PageIntro>
      {notice && (
        <p role="status" className="sponsor-notice">
          {notice}
        </p>
      )}
      {(error || failure) && (
        <p role="alert" className="sponsor-error">
          {error || failure} <button onClick={reload}>Reload</button>
        </p>
      )}
      {!data && !error && <p role="status">Loading sponsorship records…</p>}
      {data && (
        <>
          <section className="sponsor-panel">
            <h2>Publication controls</h2>
            <p>
              Site advertising:{" "}
              <strong>{data.enabled ? "enabled" : "disabled"}</strong>.
              Reference sponsorships:{" "}
              <strong>{data.placement_enabled ? "enabled" : "disabled"}</strong>
              .
            </p>
            <p>
              Both controls must be enabled. Only approved sponsors with an
              active campaign in its publication window appear.
            </p>
            <button
              className="button outline"
              disabled={busy}
              onClick={async () => {
                const reason = window.prompt(
                  "Reason for changing reference sponsorship visibility",
                );
                if (!reason) return;
                setBusy(true);
                try {
                  await call("sponsor_admin", {
                    action: "enable",
                    p: { enabled: !data.placement_enabled, reason },
                  });
                  reload();
                } catch (e) {
                  setFailure((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {data.placement_enabled
                ? "Pause reference placements"
                : "Enable reference placements"}
            </button>
          </section>
          <section>
            <h2>Applications</h2>
            <div className="sponsor-filters">
              <label>
                Application status
                <select
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setOffset(0);
                  }}
                >
                  <option value="">All statuses</option>
                  {[
                    "submitted",
                    "in_review",
                    "accepted",
                    "declined",
                    "withdrawn",
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            {data.applications.map((a) => (
              <article className="sponsor-panel" key={a.id}>
                <h3>{a.business_name}</h3>
                <p className="sponsor-status">
                  {a.status.replaceAll("_", " ")}
                </p>
                <p>{a.proposal}</p>
                <dl>
                  <dt>Website</dt>
                  <dd>
                    <a
                      href={a.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      referrerPolicy="no-referrer"
                    >
                      {a.website_url}
                    </a>
                  </dd>
                  <dt>Private contact</dt>
                  <dd>
                    {a.contact_name} · {a.contact_email}
                  </dd>
                  <dt>Chassis</dt>
                  <dd>{a.series.join(", ").toUpperCase()}</dd>
                  <dt>Services</dt>
                  <dd>
                    {a.systems
                      .map((id) => systems.find((s) => s.id === id)?.name || id)
                      .join(", ") || "Not specified"}
                  </dd>
                </dl>
                {a.response && <p>Applicant response: {a.response}</p>}
                {a.internal_notes && <p>Staff notes: {a.internal_notes}</p>}
                {!["accepted", "withdrawn"].includes(a.status) && (
                  <button
                    className="button outline"
                    onClick={() => {
                      setFailure("");
                      setReview(a);
                    }}
                  >
                    Review request
                  </button>
                )}
              </article>
            ))}
            {!data.applications.length && (
              <p>No applications match this status.</p>
            )}
            <div className="form-actions">
              <button
                className="button outline"
                disabled={offset === 0}
                onClick={() => setOffset((v) => Math.max(0, v - 50))}
              >
                Previous requests
              </button>
              <span>
                {Math.min(offset + 1, data.application_count || 0)}–
                {Math.min(offset + 50, data.application_count || 0)} of{" "}
                {data.application_count || 0}
              </span>
              <button
                className="button outline"
                disabled={offset + 50 >= (data.application_count || 0)}
                onClick={() => setOffset((v) => v + 50)}
              >
                Next requests
              </button>
            </div>
          </section>
          <section>
            <h2>Sponsors and agreements</h2>
            {data.sponsors.map((s) => (
              <article className="sponsor-panel" key={s.id}>
                <h3>{s.name}</h3>
                <p className="sponsor-status">
                  {s.status} · {s.billing_status.replaceAll("_", " ")}
                </p>
                <p>
                  {s.contract_cents === null
                    ? "Fee not recorded"
                    : money(s.contract_cents, s.currency)}{" "}
                  · {s.billing_period || "fixed"}
                </p>
                <button
                  className="button outline"
                  onClick={() => setEditor({ kind: "sponsor", record: s })}
                >
                  Edit agreement
                </button>
              </article>
            ))}
          </section>
          <section>
            <h2>Reference campaigns</h2>
            <div className="form-actions">
              <button
                className="button primary"
                disabled={!data.sponsors.length}
                onClick={() => setEditor({ kind: "campaign" })}
              >
                Create campaign
              </button>
              <button
                className="button outline"
                disabled={!data.sponsors.length}
                onClick={() => setEditor({ kind: "payment" })}
              >
                Record payment
              </button>
            </div>
            {data.campaigns.map((c) => (
              <article className="sponsor-panel" key={c.id}>
                <p className="eyebrow">
                  {data.sponsors.find((s) => s.id === c.sponsorship_id)?.name}
                </p>
                <h3>{c.title}</h3>
                <p>{c.body}</p>
                <CampaignReferences targeting={c.targeting} />
                <p>
                  {c.targeting.series.join(", ").toUpperCase()} ·{" "}
                  {c.targeting.systems?.join(", ") || "Specific reference"}
                </p>
                <button
                  className="button outline"
                  onClick={() => setEditor({ kind: "campaign", record: c })}
                >
                  Review campaign
                </button>
              </article>
            ))}
          </section>
          <CampaignReport data={data} />
          <PaymentHistory data={data} />
        </>
      )}
      {review && (
        <Modal
          title={"Review " + review.business_name}
          onClose={() => setReview(null)}
        >
          <form
            className="sponsor-form"
            onSubmit={async (e: FormEvent<HTMLFormElement>) => {
              e.preventDefault();
              setBusy(true);
              setFailure("");
              const f = new FormData(e.currentTarget);
              try {
                await call("sponsor_admin", {
                  action: "review",
                  p: {
                    id: review.id,
                    revision: review.revision,
                    status: f.get("status"),
                    response: f.get("response"),
                    internal_notes: f.get("internal_notes"),
                  },
                });
                setReview(null);
                reload();
                setNotice(
                  "Review saved. Accepted requests create a draft sponsor; the agreement and campaign still require approval.",
                );
              } catch (e) {
                setFailure((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Decision
              <select name="status" defaultValue="in_review">
                <option value="in_review">In review</option>
                <option value="accepted">Accept request</option>
                <option value="declined">Decline request</option>
              </select>
            </label>
            <label className="span-all">
              Response to the applicant
              <textarea
                name="response"
                required
                minLength={10}
                maxLength={2000}
                defaultValue={review.response}
              />
            </label>
            <label className="span-all">
              Private staff notes
              <textarea
                name="internal_notes"
                maxLength={4000}
                defaultValue={review.internal_notes}
              />
            </label>
            {failure && (
              <p role="alert" className="sponsor-error span-all">
                {failure}
              </p>
            )}
            <button className="button primary" disabled={busy}>
              {busy ? "Saving…" : "Save review"}
            </button>
          </form>
        </Modal>
      )}
      {editor && data && (
        <Modal
          title={
            editor.kind === "sponsor"
              ? "Sponsor agreement"
              : editor.kind === "payment"
                ? "Record a received payment"
                : "Reference campaign"
          }
          onClose={() => setEditor(null)}
        >
          <RecordForm
            editor={editor}
            data={data}
            onCancel={() => setEditor(null)}
            onSave={() => {
              setEditor(null);
              reload();
              setNotice("Record saved.");
            }}
          />
        </Modal>
      )}
    </div>
  );
}

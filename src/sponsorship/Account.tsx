"use client";
import {SponsorBilling} from "./Billing";
import { useState } from "react";
import { useApp } from "../components/context";
import { DocumentLink } from "../components/DocumentLink";
import { PageIntro, Modal } from "../components/common";
import { systems } from "../data/catalog";
import { money } from "../domain/affiliates";
import { newSponsorToken, sponsorshipUtc } from "./domain";
import {
  CampaignReport,
  PaymentHistory,
  AccountGate,
  CampaignReferences,
} from "./Reports";
import {
  call,
  useWorkspace,
  chassis,
  type Application,
  type Campaign,
} from "./state";
import "./sponsorship.css";
function ApplicationForm({
  initial,
  onSave,
  onCancel,
  email,
}: {
  initial?: Application;
  onSave: () => void;
  onCancel: () => void;
  email?: string;
}) {
  const [chosen, setChosen] = useState(initial?.series || [...chassis]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [requestId] = useState(newSponsorToken);
  return (
    <form
      className="sponsor-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const f = new FormData(e.currentTarget);
        try {
          await call("submit_sponsorship", {
            p: {
              ...(initial
                ? { id: initial.id, revision: initial.revision }
                : {}),
              request_id: requestId,
              business_name: f.get("business_name"),
              website_url: f.get("website_url"),
              contact_name: f.get("contact_name"),
              contact_email: f.get("contact_email"),
              proposal: f.get("proposal"),
              series: chosen,
              systems: f.getAll("systems"),
              authorized: f.get("authorized") === "on",
            },
          });
          onSave();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Business name
        <input
          name="business_name"
          required
          maxLength={160}
          defaultValue={initial?.business_name}
        />
      </label>
      <label>
        Business website
        <input
          name="website_url"
          type="url"
          placeholder="https://"
          required
          maxLength={4096}
          defaultValue={initial?.website_url}
        />
      </label>
      <label>
        Your name
        <input
          name="contact_name"
          required
          maxLength={160}
          defaultValue={initial?.contact_name}
          autoComplete="name"
        />
      </label>
      <label>
        Contact email
        <input
          name="contact_email"
          type="email"
          required
          maxLength={254}
          defaultValue={initial?.contact_email || email}
          autoComplete="email"
        />
      </label>
      <fieldset className="span-all">
        <legend>BMW chassis</legend>
        <div className="sponsor-choices">
          {chassis.map((id) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={chosen.includes(id)}
                onChange={(e) =>
                  setChosen((old) =>
                    e.target.checked
                      ? [...old, id]
                      : old.filter((v) => v !== id),
                  )
                }
              />
              {id.toUpperCase()}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="span-all">
        <legend>Parts and services</legend>
        <div className="sponsor-choices">
          {systems.map((s) => (
            <label key={s.id}>
              <input
                name="systems"
                value={s.id}
                type="checkbox"
                defaultChecked={initial?.systems.includes(s.id)}
              />
              {s.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="span-all">
        What would you like to sponsor?
        <textarea
          name="proposal"
          minLength={30}
          maxLength={4000}
          required
          defaultValue={initial?.proposal}
        />
      </label>
      <p className="span-all small">
        Your application and contact details are private. Please include the
        products or services, coverage area and campaign dates you have in mind.
      </p>
      <label className="span-all sponsor-check">
        <input name="authorized" type="checkbox" required />I am authorized to
        represent this business and may be contacted about this request.
      </label>
      {error && (
        <p className="span-all sponsor-error" role="alert">
          {error}
        </p>
      )}
      <div className="span-all form-actions">
        <button className="button primary" disabled={busy || !chosen.length}>
          {busy
            ? "Submitting…"
            : initial
              ? "Resubmit request"
              : "Submit request"}
        </button>
        <button
          type="button"
          className="button outline"
          onClick={onCancel}
          disabled={busy}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
function CreativeReview({
  campaigns,
  reload,
  notify,
}: {
  campaigns: Campaign[];
  reload: () => void;
  notify: (message: string) => void;
}) {
  const [busy, setBusy] = useState("");
  if (!campaigns.length) return null;
  return (
    <section>
      <h2>Your campaign creative</h2>
      {campaigns.map((c) => (
        <article className="sponsor-panel" key={c.id}>
          <p className="eyebrow">ADVERTISEMENT PREVIEW</p>
          <h3>{c.title}</h3>
          <p>{c.body}</p>
          <p>
            {sponsorshipUtc(c.starts_at).slice(0, 16).replace("T", " ")} –{" "}
            {sponsorshipUtc(c.ends_at).slice(0, 16).replace("T", " ")} UTC
          </p>
          <p>
            {c.targeting.series.join(", ").toUpperCase()} ·{" "}
            {c.targeting.systems
              ?.map((id) => systems.find((s) => s.id === id)?.name || id)
              .join(", ") || "Specific reference"}
          </p>
          <CampaignReferences targeting={c.targeting} />
          <a
            href={c.destination_url}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
          >
            Check destination
          </a>
          {c.sponsor_approved_at ? (
            <p>Creative approved {c.sponsor_approved_at.slice(0, 10)}.</p>
          ) : (
            ["draft", "approved"].includes(c.status) && (
              <>
                <p>
                  Check the wording, coverage, dates and destination. E34 Lore
                  controls publication after the agreement is recorded.
                </p>
                <button
                  className="button primary"
                  disabled={!!busy}
                  onClick={async () => {
                    setBusy(c.id);
                    try {
                      await call("approve_sponsor_campaign", {
                        target_campaign: c.id,
                        expected_updated_at: c.updated_at,
                      });
                      reload();
                      notify("Creative approval recorded.");
                    } catch (e) {
                      notify((e as Error).message);
                    } finally {
                      setBusy("");
                    }
                  }}
                >
                  {busy === c.id ? "Saving…" : "Approve campaign creative"}
                </button>
              </>
            )
          )}
        </article>
      ))}
    </section>
  );
}
export function SponsorAccount({ apply = false }: { apply?: boolean }) {
  const { user, authReady } = useApp(),
    { data, error, reload } = useWorkspace(false, "", 0),
    [form, setForm] = useState<Application | "new" | null>(
      apply ? "new" : null,
    ),
    [notice, setNotice] = useState("");
  if (!authReady) return <p className="page">Checking your account…</p>;
  if (!user || user.is_anonymous) return <AccountGate />;
  return (
    <div className="page sponsorship-page">
      <PageIntro
        eyebrow="SPONSORSHIP"
        title="Your sponsorship account"
        description="Applications, approved campaigns and payment records for your business."
        share={false}
      >
        <button className="button primary" onClick={() => setForm("new")}>
          New request
        </button>
        <DocumentLink series="e34" href="/sponsors">
          Sponsorship information
        </DocumentLink>
      </PageIntro>
      {notice && (
        <p className="sponsor-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="sponsor-error" role="alert">
          {error} <button onClick={reload}>Try again</button>
        </p>
      )}
      {!data && !error && <p role="status">Loading your sponsorships…</p>}
      {data && (
        <>
          <section>
            <h2>Your requests</h2>
            {!data.applications.length && (
              <p>Start a request to tell us about your business.</p>
            )}
            {data.applications.map((a) => (
              <article className="sponsor-panel" key={a.id}>
                <h3>{a.business_name}</h3>
                <p>
                  <span className="sponsor-status">
                    {a.status.replaceAll("_", " ")}
                  </span>{" "}
                  · Updated {a.updated_at.slice(0, 10)}
                </p>
                <p>{a.proposal}</p>
                {a.response && (
                  <div className="sponsor-notice">
                    <strong>Response from E34 Lore</strong>
                    <p>{a.response}</p>
                  </div>
                )}
                <div className="form-actions">
                  {["submitted", "declined", "withdrawn"].includes(
                    a.status,
                  ) && (
                    <button
                      className="button outline"
                      onClick={() => setForm(a)}
                    >
                      Update request
                    </button>
                  )}
                  {["submitted", "in_review"].includes(a.status) && (
                    <button
                      className="button outline"
                      onClick={async () => {
                        if (
                          !window.confirm("Withdraw this sponsorship request?")
                        )
                          return;
                        try {
                          await call("submit_sponsorship", {
                            p: {
                              id: a.id,
                              revision: a.revision,
                              withdraw: true,
                            },
                          });
                          reload();
                          setNotice("Request withdrawn.");
                        } catch (e) {
                          setNotice((e as Error).message);
                        }
                      }}
                    >
                      Withdraw request
                    </button>
                  )}
                </div>
              </article>
            ))}
          </section>
          {data.sponsors.map((s) => (
            <section className="sponsor-panel" key={s.id}>
              <h2>{s.name}</h2>
              <dl>
                <dt>Sponsor status</dt>
                <dd className="sponsor-status">{s.status}</dd>
                <dt>Agreed fee</dt>
                <dd>
                  {s.contract_cents === null
                    ? "Not yet agreed"
                    : money(s.contract_cents, s.currency)}
                </dd>
                <dt>Billing status</dt>
                <dd className="sponsor-status">
                  {s.billing_status.replaceAll("_", " ")}
                </dd>
              </dl>
              {s.arrangement==='paid'&&s.status==='approved'&&s.billing_period==='monthly'&&<SponsorBilling sponsorId={s.id}/>}
              <DocumentLink series="e34" href="/support">
                Request a campaign change or contact support
              </DocumentLink>
            </section>
          ))}
          <CreativeReview
            campaigns={data.campaigns}
            reload={reload}
            notify={setNotice}
          />
          <CampaignReport data={data} />
          <PaymentHistory data={data} />
        </>
      )}
      {form && (
        <Modal
          title={form === "new" ? "Request sponsorship" : "Update your request"}
          onClose={() => setForm(null)}
        >
          <ApplicationForm
            email={user.email}
            initial={form === "new" ? undefined : form}
            onCancel={() => setForm(null)}
            onSave={() => {
              setForm(null);
              reload();
              setNotice(
                "Your request has been submitted. You can check its status here.",
              );
            }}
          />
        </Modal>
      )}
    </div>
  );
}

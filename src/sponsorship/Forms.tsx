"use client";
import { useState } from "react";
import { referencesForSeries } from "../digital-twin/public/load-reference";
import { recognitionSlots } from "./recognition";
import { sponsorshipUtc } from "./domain";
import {
  CatalogPartField,
  type PartIdentity,
} from "../components/CatalogPartField";
import { systems } from "../data/catalog";
import { repairTopicsFor } from "../repair/library";
import {
  call,
  chassis,
  currencies,
  today,
  type Sponsor,
  type Campaign,
  type Workspace,
} from "./state";
function CurrencyField({ value = "USD" }: { value?: string }) {
  return (
    <label>
      Currency
      <select name="currency" defaultValue={value}>
        {currencies.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    </label>
  );
}
function cents(value: FormDataEntryValue | null) {
  if (value === null || value === "") return null;
  const text = String(value);
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(text))
    throw Error("Enter a non-negative amount with up to two decimal places.");
  const [whole, fraction = ""] = text.split(".");
  return Number(BigInt(whole) * BigInt(100) + BigInt(fraction.padEnd(2, "0")));
}
export type Editor =
  | { kind: "sponsor"; record: Sponsor }
  | { kind: "campaign"; record?: Campaign }
  | { kind: "payment" };
export function RecordForm({
  editor,
  data,
  onSave,
  onCancel,
}: {
  editor: Editor;
  data: Workspace;
  onSave: () => void;
  onCancel: () => void;
}) {
  const record =
    editor.kind === "sponsor"
      ? editor.record
      : editor.kind === "campaign"
        ? editor.record
        : undefined;
  const campaign = editor.kind === "campaign" ? editor.record : undefined;
  const [chosen, setChosen] = useState(
      campaign?.targeting.series || [...chassis],
    ),
    [part, setPart] = useState<PartIdentity | null>(null),
    [query, setQuery] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const topics = [
    ...new Map(
      chosen
        .flatMap((id) => repairTopicsFor(id as (typeof chassis)[number]))
        .map((t) => [t.id, t]),
    ).values(),
  ];
  return (
    <form
      className="sponsor-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const f = new FormData(e.currentTarget);
        try {
          let entity: string, r: Record<string, unknown>;
          if (editor.kind === "sponsor") {
            entity = "sponsorships";
            r = {
              id: editor.record.id,
              name: f.get("name"),
              website_url: f.get("website_url"),
              public_description: f.get("public_description"),
              business_slug: f.get("business_slug"),
              designation: f.get("designation"),
              founding_since: f.get("founding_since") || null,
              arrangement: f.get("arrangement"),
              recognition_status: f.get("recognition_status"),
              recognition_start: f.get("recognition_start") || null,
              recognition_end: f.get("recognition_end") || null,
              logo_url: f.get("logo_url") || null,
              branding_permission: f.get("branding_permission"),
              benefits: f.get("benefits"),
              internal_notes: f.get("internal_notes"),
              development_discount: f.get("development_discount"),
              public_links: Object.fromEntries([
                ...[
                  "appointment",
                  "phone",
                  "facebook",
                  "instagram",
                  "builds",
                ].flatMap((k) => (f.get(k) ? [[k, f.get(k)]] : [])),
                ["featured", f.getAll("featured")],
                ["hero_references", f.getAll("hero_references")],
              ]),
              status: f.get("status"),
              contract_cents: cents(f.get("amount")),
              currency: f.get("currency"),
              billing_period: f.get("billing_period"),
              billing_status: f.get("billing_status"),
              contract_evidence_url: f.get("contract_evidence_url") || null,
            };
          } else if (editor.kind === "campaign") {
            entity = "advertising_campaigns";
            const exactRepair = String(f.get("repair_id") || "");
            const exactParts = part
              ? [part.id]
              : f.get("keep_part") === "on"
                ? campaign?.targeting.parts || []
                : [];
            r = {
              ...(record ? { id: record.id } : {}),
              sponsorship_id: f.get("sponsorship_id"),
              placement_id: f.get("placement_id"),
              recognition_slots: f.getAll("recognition_slots"),
              title: f.get("title"),
              body: f.get("body"),
              destination_url: f.get("destination_url"),
              creative_permission_url: f.get("creative_permission_url"),
              starts_at: new Date(
                String(f.get("starts_at")) + "Z",
              ).toISOString(),
              ends_at: new Date(String(f.get("ends_at")) + "Z").toISOString(),
              status: f.get("status"),
              priority: 0,
              targeting: {
                series: chosen,
                systems: f.getAll("systems"),
                parts: exactParts,
                repairs: exactRepair ? [exactRepair] : [],
              },
            };
          } else {
            entity = "sponsorship_payments";
            r = {
              sponsorship_id: f.get("sponsorship_id"),
              external_reference: f.get("external_reference"),
              amount_cents: cents(f.get("amount")),
              currency: f.get("currency"),
              received_on: f.get("received_on"),
              received_time_zone:
                Intl.DateTimeFormat().resolvedOptions().timeZone,
              evidence_url: f.get("evidence_url"),
              notes: f.get("notes"),
            };
          }
          await call("sponsor_admin", {
            action: "record",
            p: {
              entity,
              record: r,
              reason: f.get("reason"),
              expected_updated_at: record?.updated_at || null,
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
      {editor.kind === "sponsor" ? (
        <>
          <label>
            Business name
            <input
              name="name"
              required
              maxLength={160}
              defaultValue={editor.record.name}
            />
          </label>
          <label>
            Business website
            <input
              type="url"
              name="website_url"
              required
              defaultValue={editor.record.website_url}
            />
          </label>
          <label className="span-all">
            Public business description
            <textarea
              name="public_description"
              maxLength={1200}
              defaultValue={editor.record.public_description}
            />
          </label>
          <label>
            Sponsor status
            <select name="status" defaultValue={editor.record.status}>
              {["draft", "approved", "suspended", "expired"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Specialist directory profile slug
            <input
              name="business_slug"
              defaultValue={editor.record.business_slug}
              maxLength={160}
            />
            <small>
              Leave blank when there is no verified matching listing.
            </small>
          </label>
          <label>
            Recognition designation
            <select
              name="designation"
              defaultValue={editor.record.designation || "sponsor"}
            >
              <option value="sponsor">Sponsor</option>
              <option value="founding">Founding Sponsor</option>
            </select>
          </label>
          <label>
            Founding date
            <input
              name="founding_since"
              type="date"
              defaultValue={editor.record.founding_since || ""}
            />
          </label>
          <label>
            Arrangement
            <select
              name="arrangement"
              defaultValue={editor.record.arrangement || "paid"}
            >
              <option value="complimentary">Complimentary</option>
              <option value="paid">Paid</option>
            </select>
          </label>
          <label>
            Recognition status
            <select
              name="recognition_status"
              defaultValue={editor.record.recognition_status || "inactive"}
            >
              {["inactive", "active", "archived"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Start date
            <input
              name="recognition_start"
              type="date"
              defaultValue={editor.record.recognition_start || ""}
            />
          </label>
          <label>
            End date (optional)
            <input
              name="recognition_end"
              type="date"
              defaultValue={editor.record.recognition_end || ""}
            />
          </label>
          <label className="span-all">
            Business logo URL
            <input
              type="url"
              name="logo_url"
              defaultValue={editor.record.logo_url || ""}
            />
          </label>
          <label className="span-all">
            Branding permission evidence
            <textarea
              name="branding_permission"
              maxLength={2000}
              defaultValue={editor.record.branding_permission}
            />
            <small>
              Record who approved publication, when, and the permitted use.
              Editing branding pauses recognition until it is approved again.
            </small>
          </label>
          {(
            ["appointment", "phone", "facebook", "instagram", "builds"] as const
          ).map((key) => (
            <label key={key}>
              {
                {
                  appointment: "Appointment URL",
                  phone: "Business phone",
                  facebook: "Facebook URL",
                  instagram: "Instagram URL",
                  builds: "Customer builds URL",
                }[key]
              }
              <input
                type={key === "phone" ? "tel" : "url"}
                name={key}
                defaultValue={editor.record.public_links?.[key]}
              />
            </label>
          ))}
          <fieldset className="span-all">
            <legend>Homepage vehicle placements</legend>
            <p>
              Select reference cars that may show this sponsor beneath the
              model.
            </p>
            {chassis.flatMap((series) =>
              referencesForSeries(series).map((reference) => (
                <label key={reference.id}>
                  <input
                    type="checkbox"
                    name="hero_references"
                    value={reference.id}
                    defaultChecked={editor.record.public_links?.hero_references?.includes(
                      reference.id,
                    )}
                  />
                  {series.toUpperCase()} · {reference.label}
                </label>
              )),
            )}
          </fieldset>
          <fieldset className="span-all">
            <legend>Documented featured builds</legend>
            {[
              ["custom-e92-335i", "Custom E92 335i"],
              ["2002-turbo", "2002 Turbo"],
            ].map(([slug, label]) => (
              <label key={slug}>
                <input
                  type="checkbox"
                  name="featured"
                  value={slug}
                  defaultChecked={editor.record.public_links?.featured?.includes(
                    slug,
                  )}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <label className="span-all">
            Agreed benefits
            <textarea
              name="benefits"
              maxLength={4000}
              defaultValue={editor.record.benefits}
            />
          </label>
          <label className="span-all">
            Private notes
            <textarea
              name="internal_notes"
              maxLength={4000}
              defaultValue={editor.record.internal_notes}
            />
          </label>
          <label className="span-all">
            Separate development discount (optional)
            <textarea
              name="development_discount"
              maxLength={2000}
              defaultValue={editor.record.development_discount}
            />
            <small>
              This does not create a website-development order or charge.
            </small>
          </label>
          <label>
            Agreed fee
            <input
              name="amount"
              type="number"
              min="0"
              step="0.01"
              defaultValue={
                editor.record.contract_cents === null
                  ? ""
                  : Number(editor.record.contract_cents) / 100
              }
            />
          </label>
          <CurrencyField value={editor.record.currency} />
          <label>
            Agreement evidence URL
            <input
              type="url"
              name="contract_evidence_url"
              defaultValue={editor.record.contract_evidence_url}
            />
          </label>
          <label>
            Billing period
            <select
              name="billing_period"
              defaultValue={editor.record.billing_period || "fixed"}
            >
              <option value="fixed">Fixed</option>
              <option value="monthly">Monthly</option>
            </select>
          </label>
          <label>
            Billing status
            <select
              name="billing_status"
              defaultValue={editor.record.billing_status}
            >
              {["unbilled", "invoiced", "part_paid", "paid", "cancelled"].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
          </label>
        </>
      ) : (
        <>
          <label className="span-all">
            Sponsor
            <select
              name="sponsorship_id"
              required
              defaultValue={campaign?.sponsorship_id || ""}
            >
              <option value="">Choose a business</option>
              {data.sponsors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {s.status}
                </option>
              ))}
            </select>
          </label>
          {editor.kind === "campaign" ? (
            <>
              <label>
                Placement type
                <select
                  name="placement_id"
                  defaultValue={campaign?.placement_id || "sponsor_recognition"}
                >
                  <option value="sponsor_recognition">
                    Sponsor recognition
                  </option>
                  <option value="reference_detail">
                    Reference advertisement
                  </option>
                </select>
              </label>
              <fieldset className="span-all">
                <legend>Recognition placements</legend>
                {recognitionSlots.map((slot) => (
                  <label key={slot}>
                    <input
                      type="checkbox"
                      name="recognition_slots"
                      value={slot}
                      defaultChecked={campaign?.recognition_slots?.includes(
                        slot,
                      )}
                    />
                    {slot === "build"
                      ? "Build Studio"
                      : slot[0].toUpperCase() + slot.slice(1)}
                  </label>
                ))}
              </fieldset>
              <label className="span-all">
                Placement title
                <input
                  name="title"
                  required
                  maxLength={160}
                  defaultValue={campaign?.title}
                />
              </label>
              <label className="span-all">
                Placement text
                <textarea
                  name="body"
                  required
                  maxLength={500}
                  defaultValue={campaign?.body}
                />
              </label>
              <label>
                Business destination
                <input
                  type="url"
                  name="destination_url"
                  required
                  defaultValue={campaign?.destination_url}
                />
              </label>
              <label>
                Creative approval evidence URL
                <input
                  type="url"
                  name="creative_permission_url"
                  required
                  defaultValue={campaign?.creative_permission_url}
                />
              </label>
              <label>
                Starts (UTC)
                <input
                  name="starts_at"
                  type="datetime-local"
                  required
                  defaultValue={
                    campaign
                      ? sponsorshipUtc(campaign.starts_at).slice(0, 16)
                      : undefined
                  }
                />
              </label>
              <label>
                Ends (UTC)
                <input
                  name="ends_at"
                  type="datetime-local"
                  required
                  defaultValue={
                    campaign
                      ? sponsorshipUtc(campaign.ends_at).slice(0, 16)
                      : undefined
                  }
                />
              </label>
              <fieldset className="span-all">
                <legend>Chassis</legend>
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
                <legend>Relevant systems</legend>
                <div className="sponsor-choices">
                  {systems.map((s) => (
                    <label key={s.id}>
                      <input
                        type="checkbox"
                        name="systems"
                        value={s.id}
                        defaultChecked={campaign?.targeting.systems?.includes(
                          s.id,
                        )}
                      />
                      {s.name}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="span-all">
                <CatalogPartField
                  value={query}
                  selected={part}
                  onChange={(v) => {
                    setQuery(v);
                    setPart(null);
                  }}
                  onSelect={(p) => {
                    setPart(p);
                    setQuery(p.number_normalized || p.name);
                  }}
                  label="Limit to a catalog part (optional)"
                />
                {!!campaign?.targeting.parts?.length && !part && (
                  <label className="sponsor-check">
                    <input type="checkbox" name="keep_part" defaultChecked />
                    Keep current part restriction:{" "}
                    {campaign.targeting.parts.join(", ")}
                  </label>
                )}
              </div>
              <label className="span-all">
                Limit to a repair topic (optional)
                <select
                  name="repair_id"
                  defaultValue={campaign?.targeting.repairs?.[0] || ""}
                >
                  <option value="">All matching topics</option>
                  {topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} · {t.id}
                    </option>
                  ))}
                </select>
              </label>
              <p className="span-all small">
                Choose a relevant system or one exact part or repair. Every
                selected restriction must match. An advertisement does not
                establish product fitment.
              </p>
              <label>
                Campaign state
                <select
                  name="status"
                  defaultValue={campaign?.status || "draft"}
                >
                  {["draft", "approved", "active", "suspended", "expired"].map(
                    (s) => (
                      <option key={s}>{s}</option>
                    ),
                  )}
                </select>
              </label>
            </>
          ) : (
            <>
              <label>
                Receipt reference
                <input name="external_reference" required maxLength={160} />
              </label>
              <label>
                Date received
                <input
                  name="received_on"
                  type="date"
                  required
                  max={today()}
                  defaultValue={today()}
                />
              </label>
              <label>
                Amount received
                <input
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                />
              </label>
              <CurrencyField />
              <label className="span-all">
                Receipt evidence URL
                <input name="evidence_url" type="url" required />
              </label>
              <label className="span-all">
                Receipt notes
                <textarea name="notes" maxLength={2000} />
              </label>
            </>
          )}
        </>
      )}
      <label className="span-all">
        Reason for this change
        <textarea name="reason" required minLength={10} maxLength={2000} />
      </label>
      {error && (
        <p className="span-all sponsor-error" role="alert">
          {error}
        </p>
      )}
      <div className="span-all form-actions">
        <button className="button primary" disabled={busy}>
          {busy ? "Saving…" : "Save record"}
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

"use client";
import { useCallback, useEffect, useState } from "react";
import { db } from "../components/context";
import { PageIntro, Notice } from "../components/common";
import { DocumentLink } from "../components/DocumentLink";
import { maintenanceLibrary } from "../../supabase/functions/_shared/maintenance-library.mjs";
import type { Json } from "./types";
import "./maintenance.css";
type Definition = { id: string; version: number; content: Json };
type State = {
  job: {
    enabled: boolean;
    last_started?: string;
    last_finished?: string;
    last_error?: string;
    processed: number;
    record_bytes: number;
    template_version: number;
    mail_template: { heading: string; intro: string };
  };
  definitions: Definition[];
  history: { definition_id: string; version: number; created_at: string }[];
  deliveries: { channel: string; status: string; count: number }[];
};
export function MaintenanceManagement() {
  const [data, setData] = useState<State | null>(null),
    [error, setError] = useState(""),
    [id, setId] = useState("oil"),
    [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await db.rpc("maintenance_admin", { action: "read" });
    if (r.error)
      setError(
        "A staff account with a verified security key or authenticator session is required.",
      );
    else setData(r.data as State);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load the protected administration endpoint after mount.
    void load();
  }, [load]);
  const saved = data?.definitions.find((d) => d.id === id),
    base = maintenanceLibrary.find((d) => d.id === id),
    content = saved?.content || base;
  return (
    <div className="page maintenance-page">
      <PageIntro
        eyebrow="ADMINISTRATION"
        title="Maintenance sources & delivery"
        description="Versioned schedules and reminder health."
      />
      <DocumentLink href="/manage">Administration</DocumentLink>
      {error && <Notice>{error}</Notice>}
      {data && (
        <>
          <section>
            <h2>Reminder worker</h2>
            <p>
              {data.job.enabled ? "Enabled" : "Disabled"} · Last run:{" "}
              {data.job.last_finished || "Not run"} · {data.job.processed}{" "}
              accepted batches
            </p>
            {data.job.last_error && <p>{data.job.last_error}</p>}
            {data.deliveries.map((d) => (
              <p key={d.channel + d.status}>
                {d.channel} · {d.status} · {d.count}
              </p>
            ))}
          </section>
          <section>
            <h2>Email template</h2>
            <form
              className="maintenance-form"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                const f = new FormData(e.currentTarget);
                const r = await db.rpc("maintenance_admin", {
                  action: "email_template",
                  p: {
                    version: data.job.template_version,
                    heading: String(f.get("heading")),
                    intro: String(f.get("intro")),
                  },
                });
                if (r.error) setError(r.error.message);
                else await load();
                setBusy(false);
              }}
            >
              <label>
                Heading
                <input
                  name="heading"
                  required
                  minLength={3}
                  maxLength={100}
                  defaultValue={data.job.mail_template.heading}
                />
              </label>
              <label>
                Introduction
                <textarea
                  name="intro"
                  required
                  minLength={3}
                  maxLength={500}
                  defaultValue={data.job.mail_template.intro}
                />
              </label>
              <p>
                Reminders include the due work, vehicle and notification
                settings link. Keep this text about maintenance.
              </p>
              <button className="button" disabled={busy}>
                Save template version
              </button>
            </form>
            <p>
              {(data.job.record_bytes / 1048576).toFixed(2)} MiB of the 48 MiB
              maintenance-record budget is in use. Documents have a separate
              storage budget.
            </p>
          </section>
          <section>
            <h2>Task definitions</h2>
            <p>
              Changes apply to future task creation. Existing owner schedules
              and service history are preserved.
            </p>
            <label>
              Definition
              <select value={id} onChange={(e) => setId(e.target.value)}>
                {maintenanceLibrary.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </label>
            <form
              key={id + ":" + (saved?.version || 0)}
              className="maintenance-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                setBusy(true);
                try {
                  const c = {
                    ...content,
                    title: String(f.get("title")),
                    notes: String(f.get("notes")),
                    schedule: JSON.parse(String(f.get("schedule"))),
                    source: {
                      kind: String(f.get("source_kind")),
                      label: String(f.get("source_label")),
                      href: String(f.get("source_href")),
                      scope: String(f.get("scope")),
                    },
                    applicability: JSON.parse(String(f.get("applicability"))),
                  };
                  const r = await db.rpc("maintenance_admin", {
                    action: "definition",
                    p: { id, version: saved?.version || 0, content: c },
                  });
                  if (r.error) throw r.error;
                  setError("");
                  await load();
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                Title
                <input
                  name="title"
                  defaultValue={String(content?.title || "")}
                  required
                />
              </label>
              <label>
                Notes
                <textarea
                  name="notes"
                  defaultValue={String(content?.notes || "")}
                />
              </label>
              <label>
                Schedule
                <textarea
                  name="schedule"
                  defaultValue={JSON.stringify(content?.schedule, null, 2)}
                  required
                />
              </label>
              <label>
                Applicability
                <textarea
                  name="applicability"
                  defaultValue={JSON.stringify(content?.applicability, null, 2)}
                  required
                />
              </label>
              <label>
                Source type
                <select
                  name="source_kind"
                  defaultValue={String(
                    (content?.source as Json)?.kind || "condition",
                  )}
                >
                  {["owner", "factory", "independent", "condition"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Source title
                <input
                  name="source_label"
                  defaultValue={String((content?.source as Json)?.label || "")}
                  required
                />
              </label>
              <label>
                Source link on this site
                <input
                  name="source_href"
                  defaultValue={String((content?.source as Json)?.href || "")}
                />
              </label>
              <label>
                Applicable configuration and restrictions
                <input
                  name="scope"
                  defaultValue={String((content?.source as Json)?.scope || "")}
                />
              </label>
              <button className="button" disabled={busy}>
                Save new definition version
              </button>
            </form>
          </section>
          <details>
            <summary>Definition history</summary>
            {data.history.map((h) => (
              <p key={h.definition_id + ":" + h.version}>
                {h.definition_id} · Version {h.version} ·{" "}
                {h.created_at.slice(0, 10)}
              </p>
            ))}
          </details>
        </>
      )}
    </div>
  );
}

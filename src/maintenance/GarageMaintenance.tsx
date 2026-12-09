"use client";
import { useCallback, useEffect, useState } from "react";
import { db, useApp } from "../components/context";
import backend from "../lib/backend";
import { DocumentLink } from "../components/DocumentLink";
import { PageIntro, Modal, Notice } from "../components/common";
import { downloadText } from "../lib/download";
import { seriesForModel, seriesHref } from "../series/registry";
import { useOwnedCars } from "../vehicle/use-owned-cars";
import {
  maintenanceSummary,
  inUnit,
  localDay,
  expenseTotals,
} from "../../supabase/functions/_shared/maintenance.mjs";
import { media } from "./api";
import { ReportAction } from "../reports/ReportAction";
import { maintenanceResourceLinks } from "./resources";
import {
  TaskForm,
  ServiceForm,
  MileageForm,
  ExpenseForm,
  InspectionForm,
  PreferencesForm,
  ProfileForm,
  Documents,
  CostDistance,
  ExportHistory,
  PushDevices,
  Money,
  ExpenseSummary,
} from "./Forms";
import type {
  Car,
  Task,
  Service,
  Expense,
  MaintenanceData,
  Evaluation,
} from "./types";
import "./maintenance.css";
const statuses: Record<string, string> = {
  overdue: "Overdue",
  due: "Due",
  approaching: "Coming up",
  inspection_required: "Inspection needed",
  unknown_history: "History unknown",
  insufficient_mileage: "More mileage information needed",
  up_to_date: "Up to date",
  not_applicable: "Disabled",
};
const date = () =>
  localDay(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
export function GarageMaintenance({
  initialVehicle = "",
  initialTab = "",
  initialTask = "",
  initialAction = "",
}: {
  initialVehicle?: string;
  initialTab?: string;
  initialTask?: string;
  initialAction?: string;
}) {
  const { user, authReady } = useApp(),
    owned = useOwnedCars();
  const [data, setData] = useState<MaintenanceData | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [vehicle, setVehicle] = useState(initialVehicle),
    [tab, setTab] = useState(
      initialTab === "settings"
        ? "Settings"
        : initialTask
          ? "Schedule"
          : initialTab === "history"
            ? "History"
            : "Overview",
    ),
    [modal, setModal] = useState(initialAction === "service" ? "service" : ""),
    [edit, setEdit] = useState<Task | Service | Expense | null>(null),
    [expanded, setExpanded] = useState(initialTask),
    [message, setMessage] = useState(""),
    [from, setFrom] = useState(""),
    [through, setThrough] = useState("");
  const load = useCallback(async () => {
    if (!user || user.is_anonymous) return;
    const r = await db.rpc("maintenance_read");
    if (r.error) setError(r.error.message);
    else {
      setData(r.data as MaintenanceData);
      setError("");
    }
  }, [user]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Fetch private records when the signed-in account changes.
    void load();
  }, [load]);
  const write = async (action: string, payload: unknown) => {
    setBusy(true);
    setError("");
    try {
      const { data: result, error: e } = await db.rpc("maintenance_write", {
        action,
        payload,
      });
      if (e) throw e;
      await load();
      return result;
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : String((e as { message?: string }).message || e),
      );
      throw e;
    } finally {
      setBusy(false);
    }
  };
  if (!authReady) return <p className="page">Checking your account…</p>;
  if (!user || user.is_anonymous)
    return (
      <div className="page">
        <PageIntro
          eyebrow="MY GARAGE"
          title="Maintenance & service history"
          description="Keep each car’s service records, schedules and receipts together."
        />
        <DocumentLink
          href="/account?next=%2Fgarage%2Fmaintenance"
          className="button"
        >
          Sign in
        </DocumentLink>
      </div>
    );
  if (!data)
    return (
      <div className="page">
        {error ? (
          <Notice>
            {error}
            <button onClick={() => void load()}>Try again</button>
          </Notice>
        ) : (
          <p>Loading your maintenance records…</p>
        )}
      </div>
    );
  const car = data.vehicles.find((v) => v.id === vehicle) || null;
  const context = (v: Car) => ({
    vehicle: v,
    preferences: data.preferences,
    tasks: data.tasks.filter((t) => t.vehicle_id === v.id),
    services: data.services.filter((s) => s.vehicle_id === v.id),
    odometer:
      data.readings.find((r) => r.vehicle_id === v.id && !r.superseded_by) ||
      null,
  });
  const ctx = car ? context(car) : null,
    results = ctx
      ? (maintenanceSummary(ctx, new Date()).tasks as Evaluation[])
      : [],
    tasks = car ? data.tasks.filter((t) => t.vehicle_id === car.id) : [],
    services = data.services
      .filter(
        (s) =>
          (!car || s.vehicle_id === car.id) &&
          (!from || s.performed_on >= from) &&
          (!through || s.performed_on <= through),
      )
      .sort((a, b) => b.performed_on.localeCompare(a.performed_on)),
    expenses = data.expenses.filter(
      (s) =>
        (!car || s.vehicle_id === car.id) &&
        (!from || s.spent_on >= from) &&
        (!through || s.spent_on <= through),
    ),
    totals = expenseTotals(services, expenses),
    reading = ctx?.odometer;
  const open = (name: string, row: Task | Service | Expense | null = null) => {
    setEdit(row);
    setModal(name);
    setError("");
  };
  const done = () => {
    setModal("");
    setEdit(null);
    setMessage("Saved.");
  };
  const changeVehicle = (id: string) => {
    setVehicle(id);
    if (id) owned.selectCar(id);
    history.replaceState(
      null,
      "",
      id ? "/garage/maintenance?vehicle=" + id : "/garage/maintenance",
    );
    setExpanded("");
  };
  const download = async (id: string) => {
    try {
      const r = await media("documents/" + id);
      window.open(r.url!, "_blank", "noopener,noreferrer");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div className="page maintenance-page">
      <div className="maintenance-heading">
        <div>
          <DocumentLink href="/garage" className="text-link">
            My Garage
          </DocumentLink>
          <h1>Maintenance & service history</h1>
        </div>
        <label>
          Vehicle
          <select
            data-guide="maintenance-vehicle"
            value={vehicle}
            onChange={(e) => changeVehicle(e.target.value)}
          >
            <option value="">All my cars</option>
            {data.vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.nickname}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <Notice>{error}</Notice>}
      {message && <p role="status">{message}</p>}
      {!data.vehicles.length ? (
        <p>
          Add a car in <DocumentLink href="/garage">My Garage</DocumentLink> to
          start recording maintenance.
        </p>
      ) : (
        <>
          {car && (
            <section className="maintenance-vehicle">
              <div>
                <h2>{car.nickname}</h2>
                <p>
                  {car.configuration.year} {car.configuration.model} ·{" "}
                  {car.configuration.engine} · {car.configuration.transmission}
                </p>
                <p>
                  {reading
                    ? Number(reading.value).toLocaleString() +
                      " " +
                      reading.unit
                    : "No odometer recorded"}
                  {reading?.observed_on
                    ? " · " + reading.observed_on
                    : " · Reading date unknown"}
                  {car.maintenance_settings.state &&
                  car.maintenance_settings.state !== "active"
                    ? " · Reminders paused during " +
                      car.maintenance_settings.state
                    : ""}
                </p>
                <DocumentLink href={"/garage/configuration?vehicle=" + car.id}>
                  Vehicle configuration and evidence
                </DocumentLink>
              </div>
              <div className="maintenance-actions">
                <button
                  className="button outline"
                  onClick={() => open("mileage")}
                >
                  Update mileage
                </button>
                <button className="button" onClick={() => open("service")}>
                  Record service
                </button>
                <button
                  className="text-link"
                  onClick={() => {
                    owned.selectCar(car.id);
                    location.assign(
                      seriesHref(
                        "/workshop?vehicle=" + car.id,
                        seriesForModel(car.model_id),
                      ),
                    );
                  }}
                >
                  Open Workshop
                </button>
              </div>
            </section>
          )}
          <nav data-guide="maintenance-tabs" className="maintenance-tabs" aria-label="Maintenance">
            <>
              {[
                "Overview",
                "Schedule",
                "History",
                "Inspections",
                "Expenses",
                "Settings",
              ].map((t) => (
                <button
                  key={t}
                  aria-current={t === tab ? "page" : undefined}
                  className={tab === t ? "active" : ""}
                  onClick={() => {
                    setTab(t);
                    setMessage("");
                  }}
                >
                  {t}
                </button>
              ))}
            </>
          </nav>
          {!car && tab !== "Settings" && (
            <div className="maintenance-cars">
              {data.vehicles.map((v) => {
                const s = maintenanceSummary(context(v));
                return (
                  <button key={v.id} onClick={() => changeVehicle(v.id)}>
                    <strong>{v.nickname}</strong>
                    <span>
                      {s.counts.overdue + s.counts.due} due or overdue ·{" "}
                      {s.counts.unknown_history} with unknown history
                    </span>
                    <small>{v.maintenance_settings.state || "active"}</small>
                  </button>
                );
              })}
            </div>
          )}
          {tab === "Overview" && car && (
            <>
              {!tasks.length && (
                <section className="maintenance-empty">
                  <h2>Start with what you know</h2>
                  <p>
                    Add relevant tasks, then enter any known service dates or
                    mileage. An unknown history stays unknown until you record
                    it.
                  </p>
                  <button className="button" onClick={() => open("task")}>
                    Set up maintenance
                  </button>
                </section>
              )}
              <div className="maintenance-summary">
                {["overdue", "due", "approaching", "unknown_history"].map(
                  (s) => (
                    <button key={s} onClick={() => setTab("Schedule")}>
                      <strong>
                        {results.filter((r) => r.status === s).length}
                      </strong>
                      {statuses[s]}
                    </button>
                  ),
                )}
              </div>
              <section>
                <h2>Needs attention</h2>
                {results
                  .filter((r) =>
                    [
                      "overdue",
                      "due",
                      "inspection_required",
                      "approaching",
                    ].includes(r.status),
                  )
                  .slice(0, 8)
                  .map((r) => (
                    <div className="maintenance-row" key={r.id}>
                      <button
                        className="text-link"
                        onClick={() => {
                          setExpanded(r.id);
                          setTab("Schedule");
                        }}
                      >
                        {r.title}
                      </button>
                      <span>
                        {statuses[r.status]}
                        {r.due_on ? " · " + r.due_on : ""}
                      </span>
                    </div>
                  ))}
                {!results.some((r) =>
                  [
                    "overdue",
                    "due",
                    "approaching",
                    "inspection_required",
                  ].includes(r.status),
                ) && (
                  <p>
                    No dated or condition reminders need attention. Check tasks
                    with unknown history separately.
                  </p>
                )}
              </section>
              <section>
                <h2>Maintenance calendar</h2>
                {results
                  .filter((r) => r.due_on)
                  .sort((a, b) => a.due_on!.localeCompare(b.due_on!))
                  .map((r) => (
                    <div className="maintenance-row" key={r.id}>
                      <time>{r.due_on}</time>
                      <span>{r.title}</span>
                      <button
                        className="text-link"
                        onClick={() => {
                          const d = r.due_on!.replaceAll("-", ""),
                            safe = r.title.replace(/[\\;\n,]/g, " ");
                          downloadText(
                            "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//E34Lore//Maintenance//EN\r\nBEGIN:VEVENT\r\nUID:" +
                              r.id +
                              "@e34lore.com\r\nDTSTAMP:" +
                              date().replaceAll("-", "") +
                              "T120000Z\r\nDTSTART;VALUE=DATE:" +
                              d +
                              "\r\nSUMMARY:" +
                              safe +
                              "\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n",
                            "maintenance.ics",
                            "text/calendar",
                          );
                        }}
                      >
                        Add to calendar
                      </button>
                    </div>
                  ))}
                {!results.some((r) => r.due_on) && (
                  <p>
                    Dated tasks appear here once their service history or
                    deadline is known.
                  </p>
                )}
              </section>
              <section>
                <h2>Recent service</h2>
                {services
                  .filter((s) => !s.voided_at)
                  .slice(0, 4)
                  .map((s) => (
                    <div className="maintenance-row" key={s.id}>
                      <time>{s.performed_on}</time>
                      <button
                        className="text-link"
                        onClick={() => open("service", s)}
                      >
                        {s.title}
                      </button>
                    </div>
                  ))}
              </section>
            </>
          )}
          {tab === "Schedule" && car && (
            <section>
              <div className="maintenance-section-heading">
                <h2>Tasks & plans</h2>
                <button className="button" onClick={() => open("task")}>
                  Add a task
                </button>
              </div>
              {results.map((r) => {
                const t = tasks.find((t) => t.id === r.id)!;
                return (
                  <article
                    className={"maintenance-task " + r.status}
                    key={r.id}
                  >
                    <button
                      className="maintenance-task-heading"
                      aria-expanded={expanded === r.id}
                      onClick={() => setExpanded(expanded === r.id ? "" : r.id)}
                    >
                      <strong>{r.title}</strong>
                      <span>
                        {statuses[r.status]}
                        {r.paused ? " · Paused" : ""}
                        {r.snoozed ? " · Snoozed" : ""}
                      </span>
                      <small>
                        {r.due_on || ""}
                        {r.due_km != null
                          ? " · " +
                            Math.round(
                              inUnit(r.due_km, car.mileage_unit)!,
                            ).toLocaleString() +
                            " " +
                            car.mileage_unit
                          : ""}
                        {r.due_hours != null
                          ? " · " + r.due_hours + " hours"
                          : ""}
                      </small>
                    </button>
                    {expanded === r.id && (
                      <div className="maintenance-task-body">
                        <p>
                          {r.last_service
                            ? "Last completed " + r.last_service.performed_on
                            : "No completed service is recorded."}
                        </p>
                        {r.reasons.map((s, i) => (
                          <p key={i}>{s}</p>
                        ))}
                        <p>
                          <strong>Schedule source: </strong>
                          {t.source.label || "Owner-defined"}
                          {t.source.scope ? " · " + t.source.scope : ""}
                          {t.source.href &&
                            t.source.href.match(/^\/(?!\/)/) && (
                              <DocumentLink
                                series={seriesForModel(car.model_id)}
                                href={t.source.href}
                              >
                                {" "}
                                Read source
                              </DocumentLink>
                            )}
                        </p>
                        <div className="maintenance-links">
                          {maintenanceResourceLinks(car, t).map((l) => (
                            <a key={l.href} href={l.href}>
                              {l.label}
                            </a>
                          ))}
                        </div>
                        {t.plan.notes && <p>{t.plan.notes}</p>}
                        {t.plan.scheduled_on && (
                          <p>
                            Planned: {t.plan.scheduled_on} {t.plan.provider}
                          </p>
                        )}
                        {!!t.plan.tools?.length && (
                          <p>Tools: {t.plan.tools.join(", ")}</p>
                        )}
                        {t.plan.parts?.map((p, i) => (
                          <label className="maintenance-check" key={i}>
                            <input
                              type="checkbox"
                              checked={p.purchased}
                              disabled={busy}
                              onChange={async (e) => {
                                const plan = {
                                  ...t.plan,
                                  parts: t.plan.parts!.map((p, n) =>
                                    n === i
                                      ? { ...p, purchased: e.target.checked }
                                      : p,
                                  ),
                                };
                                try {
                                  await write("task", { ...t, plan });
                                } catch {}
                              }}
                            />
                            {p.name}
                            {p.number ? " · " + p.number : ""}
                          </label>
                        ))}
                        <div className="maintenance-actions">
                          <button
                            className="button"
                            onClick={() => open("service", null)}
                          >
                            Record work
                          </button>
                          <button
                            className="button outline"
                            onClick={() => open("task", t)}
                          >
                            Edit task or plan
                          </button>
                          <button
                            className="text-link"
                            disabled={busy}
                            onClick={async () => {
                              const d = new Date();
                              d.setDate(d.getDate() + 7);
                              try {
                                await write("task", {
                                  ...t,
                                  snoozed_until: localDay(
                                    d,
                                    data.preferences.time_zone,
                                  ),
                                });
                              } catch {}
                            }}
                          >
                            Snooze 7 days
                          </button>
                          <button
                            className="text-link"
                            disabled={busy}
                            onClick={async () => {
                              try {
                                await write("task", {
                                  ...t,
                                  dismissed_cycle: r.cycle,
                                });
                              } catch {}
                            }}
                          >
                            Dismiss this reminder
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
              {!tasks.length && (
                <p>
                  No tasks yet. Add a task from the library or create your own.
                </p>
              )}
            </section>
          )}
          {(tab === "History" || tab === "Expenses") && (
            <div className="maintenance-actions">
              <label>
                From
                <input
                  aria-label="Filter from date"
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
                className="text-link"
                onClick={() => {
                  setFrom("");
                  setThrough("");
                }}
              >
                All dates
              </button>
            </div>
          )}
          {tab === "History" && (
            <section>
              <div className="maintenance-section-heading">
                <h2>Service history</h2>
                <div className="maintenance-actions">
                  {car && (
                    <>
                      <button
                        className="button"
                        onClick={() => open("service")}
                      >
                        Record service
                      </button>
                      <button
                        className="button outline"
                        onClick={() => open("export")}
                      >
                        Export history
                      </button>
                    </>
                  )}
                </div>
              </div>
              {services.map((s) => (
                <article className="maintenance-task" key={s.id}>
                  <h3>
                    {s.title}
                    {s.voided_at ? " · Corrected / void" : ""}
                  </h3>
                  <p>
                    {s.performed_on} ·{" "}
                    {s.mileage != null
                      ? s.mileage.toLocaleString() + " " + s.mileage_unit
                      : "Mileage unknown"}
                    {!car
                      ? " · " +
                        data.vehicles.find((v) => v.id === s.vehicle_id)
                          ?.nickname
                      : ""}
                  </p>
                  <p>{s.notes}</p>
                  <p>{s.details.parts}</p>
                  <small>
                    {s.details.legacy_unit_assumed
                      ? "Legacy entry: units follow the car’s preference when this system was added."
                      : ""}
                  </small>
                  <p>
                    {s.tasks
                      .map(
                        (t) =>
                          (data.tasks.find((x) => x.id === t.task_id)?.title ||
                            "Task") +
                          " (" +
                          t.state +
                          ")",
                      )
                      .join(" · ")}
                  </p>
                  <div className="maintenance-actions">
                    {!s.voided_at && <ReportAction vehicle={s.vehicle_id} service={s.id} purpose="history" />}
                    {car && !s.voided_at && (
                      <button
                        className="text-link"
                        onClick={() => open("service", s)}
                      >
                        Edit or correct
                      </button>
                    )}
                    {s.details.guide?.match(/^\/(?!\/)/) && (
                      <DocumentLink href={s.details.guide}>
                        Repair reference
                      </DocumentLink>
                    )}
                    {s.details.journal?.match(/^\/(?!\/)/) && (
                      <DocumentLink href={s.details.journal}>
                        Owner journal
                      </DocumentLink>
                    )}
                  </div>
                  <Documents
                    data={data}
                    vehicleId={s.vehicle_id}
                    serviceId={s.id}
                    load={load}
                    onError={setError}
                    download={download}
                  />
                </article>
              ))}
              {!services.length && (
                <p>No service records in this date range.</p>
              )}
              {car && (
                <section>
                  <h3>Vehicle documents</h3>
                  <Documents
                    data={data}
                    vehicleId={car.id}
                    load={load}
                    onError={setError}
                    download={download}
                  />
                </section>
              )}
              {car && (
                <details>
                  <summary>Record corrections</summary>
                  {data.audit
                    .filter((a) => a.vehicle_id === car.id)
                    .map((a) => (
                      <p key={a.id}>
                        {a.created_at.slice(0, 10)} · {a.kind} · Prior version
                        retained{" "}
                        <button
                          className="text-link"
                          onClick={() =>
                            downloadText(
                              JSON.stringify(a.previous, null, 2),
                              "previous-record.json",
                              "application/json",
                            )
                          }
                        >
                          Download previous record
                        </button>
                      </p>
                    ))}
                </details>
              )}
            </section>
          )}
          {tab === "Inspections" && car && (
            <section>
              <div className="maintenance-section-heading">
                <h2>Inspections</h2>
                <button className="button" onClick={() => open("inspection")}>
                  Record inspection
                </button>
              </div>
              <p>
                These are owner observations. A checklist does not certify
                roadworthiness. Do not drive with fuel or brake leaks, loose
                steering, damaged belts or other unsafe findings.
              </p>
              {data.inspections
                .filter((i) => i.vehicle_id === car.id)
                .map((i) => (
                  <article key={i.id} className="maintenance-task">
                    <h3>
                      {i.title} · {i.performed_on}
                    </h3>
                    {i.items.map((p, n) => (
                      <p key={n}>
                        <strong>{p.label}: </strong>
                        {(
                          {
                            not_checked: "Not checked",
                            no_concern: "No concern observed",
                            attention: "Needs attention",
                            stop: "Potentially unsafe — stop use",
                          } as Record<string, string>
                        )[p.condition] || p.condition}{" "}
                        {p.notes}
                        {p.follow_up &&
                        ["attention", "stop"].includes(p.condition)
                          ? " · Follow-up task created"
                          : ""}
                      </p>
                    ))}
                    <Documents
                      data={data}
                      vehicleId={car.id}
                      inspectionId={i.id}
                      load={load}
                      onError={setError}
                      download={download}
                    />
                  </article>
                ))}
            </section>
          )}
          {tab === "Expenses" && (
            <section>
              <div className="maintenance-section-heading">
                <h2>Recorded costs</h2>
                {car && (
                  <button className="button" onClick={() => open("expense")}>
                    Add expense
                  </button>
                )}
              </div>
              <div className="maintenance-summary">
                {Object.entries(totals).map(([currency, value]) => (
                  <div key={currency}>
                    <strong>
                      <Money value={value as number} currency={currency} />
                    </strong>
                    {currency} · includes service costs
                  </div>
                ))}
              </div>
              <p>
                Each currency is totaled separately. Planned purchases are
                excluded.
              </p>
              {["parts", "labor", "other"].map((k) => {
                const value = services
                  .filter((s) => !s.voided_at)
                  .reduce(
                    (a, s) => {
                      const c = s.details.currency || "USD";
                      a[c] =
                        (a[c] || 0) +
                        Number(
                          s.details[
                            (k + "_cost") as keyof Service["details"]
                          ] || 0,
                        );
                      return a;
                    },
                    {} as Record<string, number>,
                  );
                return (
                  <p key={k}>
                    {k[0].toUpperCase() + k.slice(1)} service costs:{" "}
                    {Object.entries(value).map(([c, v]) => (
                      <span key={c}>
                        <Money currency={c} value={v} />{" "}
                      </span>
                    ))}
                  </p>
                );
              })}
              {expenses
                .filter((e) => !e.voided_at)
                .map((e) => (
                  <div key={e.id} className="maintenance-row">
                    <time>{e.spent_on}</time>
                    <div>
                      <strong>{e.title}</strong>
                      <small>{e.category}</small>
                    </div>
                    <Money value={e.amount} currency={e.currency} />
                    {car && (
                      <button
                        className="text-link"
                        onClick={() => open("expense", e)}
                      >
                        Edit
                      </button>
                    )}
                  </div>
                ))}
              {car && (
                <CostDistance
                  readings={data.readings.filter(
                    (r) =>
                      r.vehicle_id === car.id &&
                      (!from || !r.observed_on || r.observed_on >= from) &&
                      (!through || !r.observed_on || r.observed_on <= through),
                  )}
                  services={services}
                  expenses={expenses}
                  unit={car.mileage_unit}
                />
              )}
              <ExpenseSummary services={services} expenses={expenses} />
            </section>
          )}
          {tab === "Settings" && (
            <>
              <PushDevices data={data} load={load} onError={setError} />
              <PreferencesForm
                preferences={data.preferences}
                busy={busy}
                save={async (p) => {
                  await write("preferences", p);
                  setMessage("Notification settings saved.");
                }}
              />
              {car && (
                <ProfileForm
                  car={car}
                  busy={busy}
                  save={async (p) => {
                    await write("profile", p);
                    setMessage("Vehicle settings saved.");
                  }}
                />
              )}
              <section>
                <h2>Reminder activity</h2>
                <p>
                  In-app reminders appear in My Garage. Email and push need the
                  server delivery service to be enabled.
                </p>
                {backend.mode === "local" && (
                  <button
                    className="button outline"
                    onClick={async () => {
                      try {
                        const r = await media("preview/run", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            now: new Date().toISOString(),
                          }),
                        });
                        setMessage(r.message || "Reminder check finished.");
                        await load();
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    Run local reminder check
                  </button>
                )}
                {data.deliveries.map((d) => (
                  <p key={d.id}>
                    {d.created_at.slice(0, 16).replace("T", " ")} · {d.channel}{" "}
                    · {d.status}
                    {d.error ? " · " + d.error : ""}
                  </p>
                ))}
              </section>
            </>
          )}
        </>
      )}
      {modal && car && (
        <Modal
          title={
            modal === "mileage"
              ? "Record odometer"
              : modal === "task"
                ? "Maintenance task"
                : modal === "service"
                  ? "Service record"
                  : modal === "inspection"
                    ? "Inspection"
                    : modal === "export"
                      ? "Export service history"
                      : "Ownership expense"
          }
          onClose={() => setModal("")}
        >
          {error && <p role="alert">{error}</p>}
          {modal === "task" && (
            <TaskForm
              car={car}
              task={edit as Task | null}
              definitions={data.definitions}
              busy={busy}
              save={async (p) => {
                await write("task", p);
                done();
              }}
            />
          )}
          {modal === "service" && (
            <ServiceForm
              car={car}
              service={edit as Service | null}
              tasks={tasks}
              evaluations={results}
              reading={reading}
              busy={busy}
              save={async (p) => {
                await write("service", p);
                setTab("History");
                done();
              }}
            />
          )}
          {modal === "mileage" && (
            <MileageForm
              car={car}
              readings={data.readings.filter((r) => r.vehicle_id === car.id)}
              busy={busy}
              save={async (p) => {
                await write("odometer", p);
                done();
              }}
            />
          )}
          {modal === "expense" && (
            <ExpenseForm
              car={car}
              expense={edit as Expense | null}
              busy={busy}
              save={async (p) => {
                await write("expense", p);
                done();
              }}
            />
          )}
          {modal === "inspection" && (
            <InspectionForm
              car={car}
              busy={busy}
              save={async (p) => {
                await write("inspection", p);
                done();
              }}
            />
          )}
          {modal === "export" && (
            <ExportHistory car={car} services={services} tasks={tasks} />
          )}
        </Modal>
      )}
    </div>
  );
}

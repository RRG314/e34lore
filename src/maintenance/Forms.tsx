"use client";
import { useEffect, useRef, useState } from "react";
import { db } from "../components/context";
import { CatalogPartField } from "../components/CatalogPartField";
import { DocumentLink } from "../components/DocumentLink";
import { downloadText } from "../lib/download";
import {
  validateSchedule,
  distanceKm,
  inUnit,
  localDay,
  mileageProjection,
  expenseTotals,
  serviceCsv,
} from "../../supabase/functions/_shared/maintenance.mjs";
import {
  applicableDefinitions,
  inspectionLibrary,
} from "../../supabase/functions/_shared/maintenance-library.mjs";
import { deviceDeadline, media } from "./api";
import type {
  Car,
  Task,
  Service,
  Reading,
  Expense,
  MaintenanceData,
  Evaluation,
  Preferences,
} from "./types";
const date = () =>
  localDay(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
const num = (f: FormData, k: string) =>
  f.get(k) === "" || f.get(k) == null ? null : Number(f.get(k));
const str = (f: FormData, k: string) => String(f.get(k) || "").trim();
function Field({
  label,
  name,
  type = "text",
  value,
  required = false,
  min,
  max,
  step,
  help,
}: {
  label: string;
  name: string;
  type?: string;
  value?: string | number | null;
  required?: boolean;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  help?: string;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value ?? ""}
        required={required}
        min={min}
        max={max}
        step={step}
      />
      {help && <small>{help}</small>}
    </label>
  );
}
export function Money({
  value,
  currency,
}: {
  value: number;
  currency: string;
}) {
  let formatted: string;
  try {
    formatted = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    }).format(value);
  } catch {
    formatted = value.toFixed(2) + " " + currency;
  }
  return <>{formatted}</>;
}
type Definition = {
  id: string;
  version: number;
  title: string;
  schedule: Task["schedule"];
  source: Task["source"];
  notes: string;
};
export function TaskForm({
  car,
  task,
  definitions,
  busy,
  save,
}: {
  car: Car;
  task: Task | null;
  definitions: MaintenanceData["definitions"];
  busy: boolean;
  save: (p: unknown) => Promise<void>;
}) {
  const library = applicableDefinitions(
      car,
      definitions,
    ) as unknown as Definition[],
    [choice, setChoice] = useState(task?.definition_id || "custom");
  return (
    <>
      <label>
        Task library
        <select
          value={choice}
          disabled={!!task}
          onChange={(e) => setChoice(e.target.value)}
        >
          <option value="custom">My own task</option>
          {library.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
      </label>
      <TaskEditor
        key={choice}
        car={car}
        task={task}
        definition={library.find((d) => d.id === choice)}
        busy={busy}
        save={save}
      />
    </>
  );
}
function TaskEditor({
  car,
  task,
  definition,
  busy,
  save,
}: {
  car: Car;
  task: Task | null;
  definition?: Definition;
  busy: boolean;
  save: (p: unknown) => Promise<void>;
}) {
  const initial = task?.schedule ||
      definition?.schedule || { kind: "condition" },
    [kind, setKind] = useState(initial.kind),
    [localError, setLocalError] = useState("");
  return (
    <form
      className="maintenance-form"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          const schedule = validateSchedule({
            kind,
            recurring: kind !== "one_time" && f.get("recurring") === "on",
            ...(["interval", "component_age", "calendar"].includes(kind)
              ? {
                  months: num(f, "months"),
                  distance_km:
                    num(f, "distance") == null
                      ? null
                      : distanceKm(num(f, "distance"), car.mileage_unit),
                  hours: num(f, "hours"),
                }
              : {}),
            ...(["calendar", "one_time"].includes(kind)
              ? { due_on: str(f, "due_on") }
              : {}),
            ...(kind === "seasonal"
              ? {
                  season_month: num(f, "season_month"),
                  season_day: num(f, "season_day"),
                }
              : {}),
            baseline_on: str(f, "baseline_on") || null,
            baseline_km:
              num(f, "baseline") == null
                ? null
                : distanceKm(num(f, "baseline"), car.mileage_unit),
            baseline_hours: num(f, "baseline_hours"),
            lead_days: num(f, "lead_days") ?? 30,
            lead_km: distanceKm(
              num(f, "lead_distance") ?? 500,
              car.mileage_unit,
            ),
          });
          const original = task?.schedule || definition?.schedule,
            changed =
              original &&
              Object.entries(schedule).some(
                ([k, v]) =>
                  v != null &&
                  v !== (original as Record<string, unknown>)[k] &&
                  ![
                    "lead_days",
                    "lead_km",
                    "lead_hours",
                    "baseline_on",
                    "baseline_km",
                    "baseline_hours",
                    "recurring",
                  ].includes(k),
              );
          const source = changed
            ? {
                kind: "owner",
                label: "Owner-defined interval",
                ...(task?.source.href ? { href: task.source.href } : {}),
              }
            : task?.source ||
              definition?.source || { kind: "owner", label: "Owner-defined" };
          const parts = str(f, "parts")
            .split("\n")
            .filter(Boolean)
            .map((line) => {
              const [name, number, brand] = line
                .split("|")
                .map((s) => s.trim());
              return {
                name,
                number,
                brand,
                purchased:
                  task?.plan.parts?.find(
                    (p) => p.name === name && p.number === number,
                  )?.purchased || false,
              };
            });
          void save({
            ...task,
            vehicle_id: car.id,
            title: str(f, "title"),
            definition_id: task?.definition_id || definition?.id,
            definition_version: task?.definition_version || definition?.version,
            schedule,
            source,
            enabled: f.get("enabled") === "on",
            paused: f.get("paused") === "on",
            condition_state: str(f, "condition") || null,
            preferences: {
              in_app: f.get("in_app") === "on",
              email: f.get("email") === "on",
              push: f.get("push") === "on",
            },
            plan: {
              ...task?.plan,
              notes: str(f, "notes"),
              scheduled_on: str(f, "scheduled_on"),
              provider: str(f, "provider"),
              parts,
              tools: str(f, "tools").split("\n").filter(Boolean),
            },
          }).catch(() => {});
        } catch (err) {
          setLocalError((err as Error).message);
        }
      }}
    >
      {localError && <p role="alert">{localError}</p>}
      <Field
        label="Task name"
        name="title"
        value={task?.title || definition?.title}
        required
      />
      {definition?.notes && <p>{definition.notes}</p>}
      <p>
        Source:{" "}
        {task?.source.label || definition?.source.label || "Your own schedule"}
      </p>
      <label>
        Schedule
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          {[
            ["condition", "Recorded condition"],
            ["indicator", "BMW service indicator"],
            ["interval", "Time / distance / hours — first reached"],
            ["component_age", "Component or vehicle age"],
            ["calendar", "Calendar date with repeat interval"],
            ["one_time", "One-time deadline"],
            ["seasonal", "Annual seasonal date"],
          ].map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {["interval", "component_age", "calendar"].includes(kind) && (
        <div className="maintenance-grid">
          <Field
            label="Months"
            name="months"
            type="number"
            min={1}
            max={1200}
            value={initial.months}
          />
          <Field
            label={"Distance (" + car.mileage_unit + ")"}
            name="distance"
            type="number"
            min={1}
            step="any"
            value={inUnit(initial.distance_km, car.mileage_unit)}
          />
          <Field
            label="Operating hours"
            name="hours"
            type="number"
            min={1}
            value={initial.hours}
          />
        </div>
      )}
      {["calendar", "one_time"].includes(kind) && (
        <Field
          label="Due date"
          name="due_on"
          type="date"
          value={initial.due_on}
          required
        />
      )}
      {kind === "seasonal" && (
        <div className="maintenance-grid">
          <Field
            label="Month"
            name="season_month"
            type="number"
            min={1}
            max={12}
            value={initial.season_month ?? 10}
            required
          />
          <Field
            label="Day"
            name="season_day"
            type="number"
            min={1}
            max={31}
            value={initial.season_day ?? 1}
            required
          />
        </div>
      )}
      {["condition", "indicator"].includes(kind) && (
        <label>
          {kind === "indicator"
            ? "Current service indication"
            : "Current condition"}
          <select name="condition" defaultValue={task?.condition_state || ""}>
            <option value="">Not checked / unknown</option>
            <option value="clear">Checked — no service indication</option>
            <option value="inspection">Inspection needed</option>
            <option value="due">Service due</option>
          </select>
        </label>
      )}
      {["interval", "component_age"].includes(kind) && (
        <details>
          <summary>Known baseline, if there is no service record</summary>
          <p>
            Leave blank if unknown. This starts a schedule; it does not create a
            completed service. For age schedules, use the known manufacture or
            installation date.
          </p>
          <Field
            label="Known start date"
            name="baseline_on"
            type="date"
            value={initial.baseline_on}
          />
          <Field
            label={"Known total distance (" + car.mileage_unit + ")"}
            name="baseline"
            type="number"
            min={0}
            value={inUnit(initial.baseline_km, car.mileage_unit)}
          />
          <Field
            label="Known operating hours"
            name="baseline_hours"
            type="number"
            min={0}
            value={initial.baseline_hours}
          />
        </details>
      )}
      <div className="maintenance-grid">
        <Field
          label="Advance notice (days)"
          name="lead_days"
          type="number"
          min={0}
          max={365}
          value={initial.lead_days ?? 30}
        />
        <Field
          label={"Advance notice (" + car.mileage_unit + ")"}
          name="lead_distance"
          type="number"
          min={0}
          max={30000}
          value={
            initial.lead_km
              ? Math.round(inUnit(initial.lead_km, car.mileage_unit)!)
              : 500
          }
        />
      </div>
      <label className="maintenance-check">
        <input
          type="checkbox"
          name="recurring"
          defaultChecked={initial.recurring !== false}
          disabled={kind === "one_time"}
        />
        Repeat after completion
      </label>
      <label className="maintenance-check">
        <input
          type="checkbox"
          name="enabled"
          defaultChecked={task?.enabled !== false}
        />
        Applies to this car
      </label>
      <label className="maintenance-check">
        <input type="checkbox" name="paused" defaultChecked={task?.paused} />
        Pause reminders for this task
      </label>
      <details>
        <summary>Plan the work</summary>
        <Field
          label="Planned date"
          name="scheduled_on"
          type="date"
          value={task?.plan.scheduled_on}
        />
        <Field
          label="Planned shop or DIY"
          name="provider"
          value={task?.plan.provider}
        />
        <label>
          Parts — one per line; name | part number | brand
          <textarea
            name="parts"
            defaultValue={task?.plan.parts
              ?.map((p) => [p.name, p.number || "", p.brand || ""].join(" | "))
              .join("\n")}
          />
        </label>
        <label>
          Tools — one per line
          <textarea name="tools" defaultValue={task?.plan.tools?.join("\n")} />
        </label>
        <label>
          Plan and estimate notes
          <textarea
            name="notes"
            defaultValue={task?.plan.notes || definition?.notes}
          />
        </label>
        <p>
          Use the linked repair procedure to confirm tools and part
          applicability. Planning notes are not recorded expenses.
        </p>
      </details>
      <details>
        <summary>Channels allowed for this task</summary>
        {["in_app", "email", "push"].map((c) => (
          <label className="maintenance-check" key={c}>
            <input
              type="checkbox"
              name={c}
              defaultChecked={
                task?.preferences[c as keyof Task["preferences"]] !== false
              }
            />
            {c === "in_app" ? "In-app" : c === "email" ? "Email" : "Push"}
          </label>
        ))}
        <p>Your account and vehicle settings must also allow the channel.</p>
      </details>
      <button className="button" disabled={busy}>
        Save task
      </button>
    </form>
  );
}
export function ServiceForm({
  car,
  service,
  tasks,
  evaluations,
  reading,
  busy,
  save,
}: {
  car: Car;
  service: Service | null;
  tasks: Task[];
  evaluations: Evaluation[];
  reading: Reading | null | undefined;
  busy: boolean;
  save: (p: unknown) => Promise<void>;
}) {
  const [voided, setVoided] = useState(false),
    [partQuery, setPartQuery] = useState(""),
    [partText, setPartText] = useState(service?.details.parts || "");
  return (
    <form
      className="maintenance-form"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          unit = str(f, "mileage_unit"),
          value = num(f, "mileage"),
          normal =
            reading &&
            reading.distance_km != null &&
            Math.abs(
              distanceKm(reading.value, reading.unit)! - reading.distance_km,
            ) < 0.01,
          km =
            value == null
              ? null
              : f.get("known_distance") === "on"
                ? distanceKm(value, unit)
                : normal
                  ? distanceKm(value, unit)
                  : num(f, "total_distance") == null
                    ? null
                    : distanceKm(num(f, "total_distance"), unit);
        const performed = tasks
          .filter((t) => str(f, "task-" + t.id))
          .map((t) => ({
            task_id: t.id,
            state: str(f, "task-" + t.id),
            cycle_due_on:
              evaluations.find((r) => r.id === t.id)?.due_on || undefined,
          }));
        void save({
          ...service,
          vehicle_id: car.id,
          title: str(f, "title"),
          performed_on: str(f, "performed_on"),
          mileage: value,
          mileage_unit: unit,
          distance_km: km,
          notes: str(f, "notes"),
          void: voided,
          details: {
            ...service?.details,
            tasks: performed,
            kind: str(f, "kind"),
            currency: str(f, "currency").toUpperCase(),
            parts_cost: num(f, "parts_cost") || 0,
            labor_cost: num(f, "labor_cost") || 0,
            other_cost: num(f, "other_cost") || 0,
            provider: str(f, "provider"),
            diy: f.get("diy") === "on",
            parts: str(f, "parts"),
            warranty: str(f, "warranty"),
            warranty_until: str(f, "warranty_until"),
            guide: str(f, "guide"),
            journal: str(f, "journal"),
            project: str(f, "project"),
            operating_hours: num(f, "operating_hours"),
          },
        }).catch(() => {});
      }}
    >
      <Field
        label="Work performed"
        name="title"
        value={service?.title}
        required
      />
      <div className="maintenance-grid">
        <Field
          label="Service date"
          name="performed_on"
          type="date"
          max={date()}
          value={service?.performed_on || date()}
          required
        />
        <Field
          label="Odometer at service"
          name="mileage"
          type="number"
          min={0}
          max={20000000}
          step="any"
          value={service?.mileage}
        />
        <label>
          Units
          <select
            name="mileage_unit"
            defaultValue={service?.mileage_unit || car.mileage_unit}
          >
            <option value="mi">Miles</option>
            <option value="km">Kilometers</option>
          </select>
        </label>
      </div>
      {!normalReading(reading) && (
        <>
          <label className="maintenance-check">
            <input
              type="checkbox"
              name="known_distance"
              defaultChecked={
                service?.distance_km != null &&
                service.mileage != null &&
                Math.abs(
                  distanceKm(service.mileage, service.mileage_unit)! -
                    service.distance_km,
                ) < 0.01
              }
            />
            This reading is the car’s known total distance
          </label>
          <p>
            For a replaced or rolled-over odometer, leave unchecked unless the
            total distance is confirmed.
          </p>
          <Field
            label="Known cumulative distance, if different"
            name="total_distance"
            type="number"
            min={0}
            step="any"
            value={inUnit(
              service?.distance_km,
              service?.mileage_unit || car.mileage_unit,
            )}
          />
        </>
      )}
      <fieldset>
        <legend>Tasks performed</legend>
        {tasks.map((t) => (
          <label key={t.id}>
            {t.title}
            <select
              name={"task-" + t.id}
              defaultValue={
                service?.tasks.find((r) => r.task_id === t.id)?.state || ""
              }
            >
              <option value="">Not part of this service</option>
              <option value="complete">Completed</option>
              <option value="partial">Partly completed — keep schedule</option>
            </select>
          </label>
        ))}
      </fieldset>
      <label>
        Type of work
        <select
          name="kind"
          defaultValue={service?.details.kind || "maintenance"}
        >
          {["maintenance", "repair", "restoration", "modification"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label>
        Work and observations
        <textarea
          name="notes"
          defaultValue={service?.notes}
          maxLength={12000}
        />
      </label>
      <CatalogPartField
        label="Find a catalog part"
        value={partQuery}
        selected={null}
        onChange={setPartQuery}
        onSelect={(p) => {
          setPartText((old) =>
            [old, p.name + " | " + (p.number_normalized || p.id)]
              .filter(Boolean)
              .join("\n"),
          );
          setPartQuery("");
        }}
      />
      <label>
        Installed parts — description, number and brand
        <textarea
          name="parts"
          value={partText}
          onChange={(e) => setPartText(e.target.value)}
          maxLength={6000}
        />
      </label>
      <div className="maintenance-grid">
        <Field
          label="Parts cost"
          name="parts_cost"
          type="number"
          min={0}
          step="0.01"
          value={service?.details.parts_cost}
        />
        <Field
          label="Labor cost"
          name="labor_cost"
          type="number"
          min={0}
          step="0.01"
          value={service?.details.labor_cost}
        />
        <Field
          label="Other cost"
          name="other_cost"
          type="number"
          min={0}
          step="0.01"
          value={service?.details.other_cost}
        />
        <Field
          label="Currency"
          name="currency"
          value={service?.details.currency || "USD"}
          required
        />
      </div>
      <Field
        label="Service provider"
        name="provider"
        value={service?.details.provider}
      />
      <label className="maintenance-check">
        <input
          type="checkbox"
          name="diy"
          defaultChecked={service?.details.diy ?? true}
        />
        Work performed by owner
      </label>
      <Field
        label="Operating hours at service, if recorded"
        name="operating_hours"
        type="number"
        min={0}
        value={service?.details.operating_hours}
      />
      <details>
        <summary>Warranty and related records</summary>
        <Field
          label="Warranty terms"
          name="warranty"
          value={service?.details.warranty}
        />
        <Field
          label="Warranty expiry"
          name="warranty_until"
          type="date"
          value={service?.details.warranty_until}
        />
        <Field
          label="Repair guide link on this site"
          name="guide"
          value={service?.details.guide}
        />
        <Field
          label="Owner journal link on this site"
          name="journal"
          value={service?.details.journal}
        />
        <Field
          label="Build or restoration project link"
          name="project"
          value={service?.details.project}
        />
      </details>
      <p>Add receipts and photos to the saved record in History.</p>
      {service && (
        <label className="maintenance-check">
          <input
            type="checkbox"
            checked={voided}
            onChange={(e) => setVoided(e.target.checked)}
          />
          Void this entry and recalculate its tasks. The previous version is
          retained.
        </label>
      )}
      <button className="button" disabled={busy}>
        Save service record
      </button>
    </form>
  );
}
function normalReading(reading: Reading | null | undefined) {
  return (
    reading &&
    reading.distance_km != null &&
    Math.abs(distanceKm(reading.value, reading.unit)! - reading.distance_km) <
      0.01
  );
}
export function MileageForm({
  car,
  readings,
  busy,
  save,
}: {
  car: Car;
  readings: Reading[];
  busy: boolean;
  save: (p: unknown) => Promise<void>;
}) {
  const [kind, setKind] = useState("reading"),
    [ocr, setOcr] = useState(""),
    [recognized, setRecognized] = useState(""),
    [ocrBusy, setOcrBusy] = useState(false);
  const cancel = useRef<AbortController | null>(null);
  useEffect(() => () => cancel.current?.abort(), []);
  const projection = mileageProjection(readings, date());
  return (
    <form
      className="maintenance-form"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void save({
          vehicle_id: car.id,
          observed_on: str(f, "observed_on"),
          value: num(f, "value"),
          unit: str(f, "unit"),
          kind,
          reason: str(f, "reason"),
          distance_km:
            num(f, "distance") == null
              ? null
              : distanceKm(num(f, "distance"), str(f, "unit")),
          confirm_jump: f.get("confirm_jump") === "on",
        }).catch(() => {});
      }}
    >
      <Field
        label="Reading date"
        name="observed_on"
        type="date"
        max={date()}
        value={date()}
        required
      />
      <label>
        Odometer
        <input
          name="value"
          type="number"
          min={0}
          max={20000000}
          required
          step="any"
          value={recognized}
          onChange={(e) => setRecognized(e.target.value)}
        />
      </label>
      <label>
        Units
        <select name="unit" defaultValue={car.mileage_unit}>
          <option value="mi">Miles</option>
          <option value="km">Kilometers</option>
        </select>
      </label>
      <label>
        Read a photo
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          disabled={ocrBusy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 10 * 1024 * 1024) {
              setOcr("Choose a photo smaller than 10 MB.");
              return;
            }
            setOcrBusy(true);
            cancel.current?.abort();
            cancel.current = new AbortController();
            try {
              const { readMarkings } = await import("../scanner/inference");
              const result = await readMarkings(
                  file,
                  setOcr,
                  cancel.current.signal,
                ),
                candidates = result.text.match(/\b\d{4,7}(?:[.,]\d)?\b/g) || [];
              if (candidates.length === 1)
                setRecognized(candidates[0].replace(",", "."));
              setOcr(
                candidates.length === 1
                  ? "Check every digit and the units before saving."
                  : "Enter the reading manually; no single reading was found.",
              );
            } catch {
              setOcr("The photo could not be read. Enter the number manually.");
            } finally {
              setOcrBusy(false);
            }
          }}
        />
      </label>
      <p role="status">{ocr}</p>
      <label>
        Reading type
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="reading">Normal reading</option>
          <option value="replacement">Replacement odometer</option>
          <option value="rollover">Odometer rollover</option>
          <option value="correction">Correct the latest reading</option>
        </select>
      </label>
      {kind !== "reading" && (
        <>
          <Field label="Reason" name="reason" required />
          <Field
            label="Known total distance (leave blank if unknown)"
            name="distance"
            type="number"
            min={0}
            step="any"
          />
        </>
      )}
      <label className="maintenance-check">
        <input type="checkbox" name="confirm_jump" />I checked this unusually
        large distance change, if applicable
      </label>
      <button className="button" disabled={busy || ocrBusy}>
        Confirm and save reading
      </button>
      {projection && (
        <p>
          Recorded average:{" "}
          {(inUnit(projection.km_per_day, car.mileage_unit) ?? 0).toFixed(1)}{" "}
          {car.mileage_unit}/day. Estimated current mileage:{" "}
          {Math.round(
            inUnit(projection.estimated_km, car.mileage_unit)!,
          ).toLocaleString()}{" "}
          {car.mileage_unit}. Estimates do not replace confirmed readings.
        </p>
      )}
      <details>
        <summary>Odometer history</summary>
        {readings.map((r) => (
          <p key={r.id}>
            {r.observed_on || "Date unknown"} · {r.value} {r.unit} · {r.kind}
            {r.superseded_by ? " · Corrected" : ""} {r.reason}
          </p>
        ))}
      </details>
    </form>
  );
}
export function ExpenseForm({
  car,
  expense,
  busy,
  save,
}: {
  car: Car;
  expense: Expense | null;
  busy: boolean;
  save: (p: unknown) => Promise<void>;
}) {
  return (
    <form
      className="maintenance-form"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void save({
          ...expense,
          vehicle_id: car.id,
          title: str(f, "title"),
          spent_on: str(f, "spent_on"),
          amount: num(f, "amount"),
          currency: str(f, "currency").toUpperCase(),
          category: str(f, "category"),
          notes: str(f, "notes"),
          void: f.get("void") === "on",
        }).catch(() => {});
      }}
    >
      <Field label="Description" name="title" value={expense?.title} required />
      <Field
        label="Date"
        name="spent_on"
        type="date"
        max={date()}
        value={expense?.spent_on || date()}
        required
      />
      <label>
        Category
        <select name="category" defaultValue={expense?.category || "other"}>
          {[
            "fuel",
            "registration",
            "insurance",
            "inspection",
            "restoration",
            "modification",
            "parts",
            "repair",
            "other",
          ].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <Field
        label="Amount"
        name="amount"
        type="number"
        min={0}
        step="0.01"
        value={expense?.amount}
        required
      />
      <Field
        label="Currency"
        name="currency"
        value={expense?.currency || "USD"}
        required
      />
      <label>
        Notes
        <textarea
          name="notes"
          defaultValue={expense?.notes}
          maxLength={12000}
        />
      </label>
      <p>
        Service records already include their own costs. Add only expenses not
        recorded there.
      </p>
      {expense && (
        <label className="maintenance-check">
          <input type="checkbox" name="void" />
          Void this expense, retaining its prior version
        </label>
      )}
      <button className="button" disabled={busy}>
        Save expense
      </button>
    </form>
  );
}
export function InspectionForm({
  car,
  busy,
  save,
}: {
  car: Car;
  busy: boolean;
  save: (p: unknown) => Promise<void>;
}) {
  const [key, setKey] = useState("season"),
    checklist = (
      inspectionLibrary as {
        id: string;
        title: string;
        version: number;
        items: string[];
      }[]
    ).find((i) => i.id === key)!;
  return (
    <form
      className="maintenance-form"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void save({
          vehicle_id: car.id,
          title: checklist.title,
          checklist_id: checklist.id + "@" + checklist.version,
          performed_on: str(f, "performed_on"),
          items: checklist.items.map((label: string, n: number) => ({
            label,
            condition: str(f, "condition-" + n),
            notes: str(f, "notes-" + n),
            follow_up:
              f.get("follow-" + n) === "on" &&
              ["attention", "stop"].includes(str(f, "condition-" + n)),
          })),
        }).catch(() => {});
      }}
    >
      <label>
        Checklist
        <select value={key} onChange={(e) => setKey(e.target.value)}>
          {(inspectionLibrary as { id: string; title: string }[]).map((i) => (
            <option key={i.id} value={i.id}>
              {i.title}
            </option>
          ))}
        </select>
      </label>
      <Field
        label="Inspected on"
        name="performed_on"
        type="date"
        max={date()}
        value={date()}
        required
      />
      <div key={key}>
        {checklist.items.map((label: string, n: number) => (
          <fieldset key={label}>
            <legend>{label}</legend>
            <label>
              Observation
              <select name={"condition-" + n} defaultValue="not_checked">
                <option value="not_checked">Not checked</option>
                <option value="no_concern">No concern observed</option>
                <option value="attention">Needs attention</option>
                <option value="stop">Potentially unsafe — stop use</option>
              </select>
            </label>
            <Field label="Notes" name={"notes-" + n} />
            <label className="maintenance-check">
              <input type="checkbox" name={"follow-" + n} defaultChecked />
              Create a follow-up task if attention is needed
            </label>
          </fieldset>
        ))}
      </div>
      <p>
        Do not move or work beneath an unsafe vehicle. Seek qualified help for
        fuel leaks, brake defects, loose steering or damaged restraints.
      </p>
      <button className="button" disabled={busy}>
        Save inspection
      </button>
    </form>
  );
}
export function PreferencesForm({
  preferences: p,
  busy,
  save,
}: {
  preferences: Preferences;
  busy: boolean;
  save: (p: unknown) => Promise<void>;
}) {
  return (
    <form
      className="maintenance-form"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void save({
          in_app: f.get("in_app") === "on",
          email: f.get("email") === "on",
          push: f.get("push") === "on",
          time_zone: str(f, "time_zone"),
          frequency: str(f, "frequency"),
          quiet_start: num(f, "quiet_start"),
          quiet_end: num(f, "quiet_end"),
          weekday: num(f, "weekday"),
          mileage_days: num(f, "mileage_days"),
        }).catch(() => {});
      }}
    >
      <h2>Account notification settings</h2>
      {["in_app", "email", "push"].map((c) => (
        <label className="maintenance-check" key={c}>
          <input
            type="checkbox"
            name={c}
            defaultChecked={p[c as "in_app" | "email" | "push"]}
          />
          {c === "in_app"
            ? "In-app reminders"
            : c === "email"
              ? "Email reminders"
              : "Browser / installed app push"}
        </label>
      ))}
      <Field
        label="Time zone"
        name="time_zone"
        value={
          p.time_zone === "UTC"
            ? Intl.DateTimeFormat().resolvedOptions().timeZone
            : p.time_zone
        }
        required
      />
      <label>
        Summary frequency
        <select name="frequency" defaultValue={p.frequency}>
          <option value="daily">
            Daily, only when something needs attention
          </option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly — first day</option>
        </select>
      </label>
      <div className="maintenance-grid">
        <Field
          label="Quiet hours start (0–23)"
          name="quiet_start"
          type="number"
          min={0}
          max={23}
          value={p.quiet_start}
        />
        <Field
          label="Quiet hours end (0–23)"
          name="quiet_end"
          type="number"
          min={0}
          max={23}
          value={p.quiet_end}
        />
        <label>
          Weekly summary day
          <select name="weekday" defaultValue={p.weekday ?? 1}>
            {[
              "Sunday",
              "Monday",
              "Tuesday",
              "Wednesday",
              "Thursday",
              "Friday",
              "Saturday",
            ].map((d, i) => (
              <option value={i} key={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="Mileage update reminder (days; 0 turns it off)"
          name="mileage_days"
          type="number"
          min={0}
          max={365}
          value={p.mileage_days ?? 30}
        />
      </div>
      <button className="button" disabled={busy}>
        Save notification settings
      </button>
    </form>
  );
}
export function ProfileForm({
  car,
  busy,
  save,
}: {
  car: Car;
  busy: boolean;
  save: (p: unknown) => Promise<void>;
}) {
  const p = car.maintenance_settings;
  return (
    <form
      className="maintenance-form"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void save({
          vehicle_id: car.id,
          state: str(f, "state"),
          unit: str(f, "unit"),
          usage: str(f, "usage"),
          operating_hours: num(f, "operating_hours"),
          production_on: str(f, "production_on"),
          acquired_on: str(f, "acquired_on"),
          in_app: f.get("in_app") === "on",
          email: f.get("email") === "on",
          push: f.get("push") === "on",
        }).catch(() => {});
      }}
    >
      <h2>{car.nickname} settings</h2>
      <label>
        Vehicle use
        <select name="state" defaultValue={p.state || "active"}>
          {["active", "storage", "restoration", "inactive"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <p>
        Storage and restoration pause reminders. Dates and component age
        continue to advance.
      </p>
      <Field
        label="Use and operating conditions"
        name="usage"
        value={p.usage}
      />
      <label>
        Preferred units
        <select name="unit" defaultValue={car.mileage_unit}>
          <option value="mi">Miles</option>
          <option value="km">Kilometers</option>
        </select>
      </label>
      <div className="maintenance-grid">
        <Field
          label="Known production date"
          name="production_on"
          type="date"
          max={date()}
          value={p.production_on}
        />
        <Field
          label="Acquired on"
          name="acquired_on"
          type="date"
          max={date()}
          value={p.acquired_on}
        />
        <Field
          label="Current operating hours"
          name="operating_hours"
          type="number"
          min={0}
          value={p.operating_hours}
        />
      </div>
      <p>
        Factory equipment and observed modifications remain in{" "}
        <DocumentLink href={"/garage/configuration?vehicle=" + car.id}>
          vehicle configuration
        </DocumentLink>
        .
      </p>
      {["in_app", "email", "push"].map((c) => (
        <label className="maintenance-check" key={c}>
          <input
            name={c}
            type="checkbox"
            defaultChecked={p[c as "in_app" | "email" | "push"] !== false}
          />
          {c === "in_app" ? "In-app" : c === "email" ? "Email" : "Push"} allowed
          for this car
        </label>
      ))}
      <button className="button" disabled={busy}>
        Save vehicle settings
      </button>
    </form>
  );
}
export function Documents({
  data,
  vehicleId,
  serviceId,
  inspectionId,
  load,
  onError,
  download,
}: {
  data: MaintenanceData;
  vehicleId: string;
  serviceId?: string;
  inspectionId?: string;
  load: () => Promise<void>;
  onError: (e: string) => void;
  download: (id: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="maintenance-documents">
      {data.documents
        .filter(
          (d) =>
            d.vehicle_id === vehicleId &&
            (serviceId
              ? d.service_id === serviceId
              : inspectionId
                ? d.inspection_id === inspectionId
                : !d.service_id && !d.inspection_id),
        )
        .map((d) => (
          <span key={d.id}>
            <button className="text-link" onClick={() => void download(d.id)}>
              {d.name}
            </button>
            <button
              aria-label={"Remove " + d.name}
              disabled={busy}
              onClick={async () => {
                if (!confirm("Remove this attachment?")) return;
                setBusy(true);
                try {
                  await media("documents/" + d.id, { method: "DELETE" });
                  await load();
                } catch (e) {
                  onError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Remove
            </button>
          </span>
        ))}
      <label className="text-link">
        {busy ? "Uploading…" : "Attach receipt, document or photo"}
        <input
          type="file"
          disabled={busy}
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 5242880) {
              onError("Each attachment must be 5 MB or smaller.");
              return;
            }
            setBusy(true);
            try {
              const q = new URLSearchParams({
                vehicle_id: vehicleId,
                name: file.name,
                ...(serviceId ? { service_id: serviceId } : {}),
                ...(inspectionId ? { inspection_id: inspectionId } : {}),
              });
              await media("documents?" + q, {
                method: "POST",
                headers: { "Content-Type": file.type },
                body: file,
              });
              await load();
            } catch (e) {
              onError((e as Error).message);
            } finally {
              setBusy(false);
              e.target.value = "";
            }
          }}
        />
      </label>
      <small>
        Private to your account. JPG, PNG, WebP or PDF, up to 5 MB each.
      </small>
    </div>
  );
}
export function CostDistance({
  readings,
  services,
  expenses,
  unit,
}: {
  readings: Reading[];
  services: Service[];
  expenses: Expense[];
  unit: string;
}) {
  const actual = readings
      .filter((r) => r.observed_on && r.distance_km != null && !r.superseded_by)
      .sort((a, b) => a.observed_on!.localeCompare(b.observed_on!)),
    first = actual[0],
    last = actual.at(-1);
  if (
    !first ||
    !last ||
    last.distance_km! <= first.distance_km! ||
    first === last
  )
    return (
      <p>
        Cost per distance needs two dated, confirmed cumulative odometer
        readings.
      </p>
    );
  const totals = expenseTotals(
      services.filter(
        (s) =>
          s.performed_on >= first.observed_on! &&
          s.performed_on <= last.observed_on!,
      ),
      expenses.filter(
        (s) =>
          s.spent_on >= first.observed_on! && s.spent_on <= last.observed_on!,
      ),
    ),
    travel = inUnit(last.distance_km! - first.distance_km!, unit)!;
  return (
    <p>
      Between confirmed readings on {first.observed_on} and {last.observed_on}:{" "}
      {Object.entries(totals).map(([c, n]) => (
        <span key={c}>
          <Money value={(n as number) / travel} currency={c} />/{unit}{" "}
        </span>
      ))}{" "}
      based on {Math.round(travel).toLocaleString()} {unit} and costs recorded
      in that period.
    </p>
  );
}
export function ExportHistory({
  car,
  services,
  tasks,
}: {
  car: Car;
  services: Service[];
  tasks: Task[];
}) {
  const [provider, setProvider] = useState(false),
    [notes, setNotes] = useState(false);
  const rows = services
    .filter((s) => !s.voided_at)
    .map((s) => ({
      ...s,
      notes: notes ? s.notes : "",
      task_titles: s.tasks
        .map(
          (t) =>
            (tasks.find((x) => x.id === t.task_id)?.title || "Task") +
            " (" +
            t.state +
            ")",
        )
        .join("; "),
      details: { ...s.details, provider: provider ? s.details.provider : "" },
    }));
  return (
    <div className="maintenance-form">
      <p>
        Exports contain owner-entered records, not independently certified
        history. Private VINs and receipt files are excluded.
      </p>
      <label className="maintenance-check">
        <input
          type="checkbox"
          checked={provider}
          onChange={(e) => setProvider(e.target.checked)}
        />
        Include service provider
      </label>
      <label className="maintenance-check">
        <input
          type="checkbox"
          checked={notes}
          onChange={(e) => setNotes(e.target.checked)}
        />
        Include owner notes
      </label>
      <button
        className="button"
        onClick={() =>
          downloadText(
            serviceCsv(rows, car),
            "service-history.csv",
            "text/csv;charset=utf-8",
          )
        }
      >
        Download CSV
      </button>
      <button
        className="button outline"
        onClick={() => {
          const w = window.open("", "_blank");
          if (!w) return;
          const d = w.document;
          d.title = "Service history";
          const style = d.createElement("style");
          style.textContent =
            "body{font:12px system-ui;color:#17251c;margin:32px}h1{font-size:24px}article{break-inside:avoid;border-top:1px solid #bbb;padding:14px 0}p{white-space:pre-wrap}small{color:#555}@page{margin:18mm}";
          d.head.appendChild(style);
          const h = d.createElement("h1");
          h.textContent = "Service history · " + car.nickname;
          d.body.appendChild(h);
          for (const text of [
            [
              car.configuration.year,
              car.configuration.model,
              car.configuration.engine,
              car.configuration.transmission,
            ]
              .filter(Boolean)
              .join(" · "),
            "Owner-entered history · exported " + date(),
          ]) {
            const p = d.createElement("p");
            p.textContent = text;
            d.body.appendChild(p);
          }
          for (const s of rows) {
            const a = d.createElement("article");
            for (const text of [
              s.performed_on + " · " + s.title,
              s.mileage == null
                ? "Mileage not recorded"
                : s.mileage + " " + s.mileage_unit,
              s.tasks
                .map(
                  (t) =>
                    (tasks.find((x) => x.id === t.task_id)?.title || "Task") +
                    " — " +
                    t.state,
                )
                .join("; "),
              s.details.parts || "",
              provider ? s.details.provider || "" : "",
              notes ? s.notes : "",
            ]) {
              const p = d.createElement("p");
              p.textContent = text;
              a.appendChild(p);
            }
            d.body.appendChild(a);
          }
          w.focus();
          w.print();
        }}
      >
        Print / save PDF
      </button>
    </div>
  );
}
export function PushDevices({
  data,
  load,
  onError,
}: {
  data: MaintenanceData;
  load: () => Promise<void>;
  onError: (e: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  return (
    <section>
      <h2>Push devices</h2>
      <p>
        Enable notifications on each device you use. iPhone and iPad require a
        supported installed Home Screen app. Permission is requested only when
        you choose Enable.
      </p>
      <button
        className="button outline"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            if (
              !("serviceWorker" in navigator) ||
              !("PushManager" in window) ||
              !("Notification" in window)
            )
              throw Error(
                "Push is unavailable in this browser. Use email or in-app reminders.",
              );
            // Request permission during the button gesture; mobile browsers may
            // discard that gesture after waiting for a network request.
            const permissionRequest = Notification.requestPermission();
            const permission = await deviceDeadline(
              permissionRequest,
              "The notification prompt did not finish. Try again in your browser or installed app.",
              45000,
            );
            if (permission !== "granted")
              throw Error(
                "Notification permission was not granted. You can change it in browser settings.",
              );
            const config = await media("config");
            if (!config.publicKey)
              throw Error(
                "Push delivery is not activated yet. Your notification settings are saved.",
              );
            await navigator.serviceWorker.register("/sw.js", {
              scope: "/",
              updateViaCache: "none",
            });
            const registration = await deviceDeadline(
              navigator.serviceWorker.ready,
              "The app is still updating. Reload this page and try again.",
            );
            const bytes = Uint8Array.from(
              atob(
                config.publicKey
                  .replaceAll("-", "+")
                  .replaceAll("_", "/")
                  .padEnd(Math.ceil(config.publicKey.length / 4) * 4, "="),
              ),
              (c) => c.charCodeAt(0),
            );
            const subscription =
              (await registration.pushManager.getSubscription()) ||
              (await deviceDeadline(
                registration.pushManager.subscribe({
                  userVisibleOnly: true,
                  applicationServerKey: bytes,
                }),
                "The push service did not respond. Check your connection and try again.",
              ));
            await media("subscriptions", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                subscription: subscription.toJSON(),
                label: navigator.userAgent.includes("Mobile")
                  ? "Mobile browser"
                  : "Desktop browser",
              }),
            });
            await load();
          } catch (e) {
            onError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Enable on this device
      </button>
      <button
        className="button outline"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setFeedback("");
          try {
            const result = await media("reminders/check", { method: "POST" });
            setFeedback(result.message || "Reminder check complete.");
            await load();
          } catch (error) {
            onError((error as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Check my reminders now
      </button>
      {feedback && <p role="status">{feedback}</p>}
      {data.devices.map((d) => (
        <p key={d.id}>
          {d.label} · {d.enabled ? "Enabled" : "Disabled"}
          {d.enabled && (
            <button
              className="text-link"
              onClick={async () => {
                const r = await db.rpc("maintenance_write", {
                  action: "unsubscribe",
                  payload: { id: d.id },
                });
                if (r.error) onError(r.error.message);
                else await load();
              }}
            >
              Disable
            </button>
          )}
        </p>
      ))}
    </section>
  );
}
export function ExpenseSummary({
  services,
  expenses,
}: {
  services: Service[];
  expenses: Expense[];
}) {
  const [group, setGroup] = useState("year");
  const rows = [
    ...services
      .filter((s) => !s.voided_at)
      .map((s) => ({
        date: s.performed_on,
        category: s.details.kind || "maintenance",
        amount:
          Number(s.details.parts_cost || 0) +
          Number(s.details.labor_cost || 0) +
          Number(s.details.other_cost || 0),
        currency: s.details.currency || "USD",
      })),
    ...expenses
      .filter((e) => !e.voided_at)
      .map((e) => ({
        date: e.spent_on,
        category: e.category,
        amount: Number(e.amount),
        currency: e.currency,
      })),
  ];
  const grouped: Record<string, Record<string, number>> = {};
  for (const r of rows) {
    const key =
      group === "category"
        ? r.category
        : r.date.slice(0, group === "year" ? 4 : 7);
    grouped[key] ??= {};
    grouped[key][r.currency] =
      (grouped[key][r.currency] || 0) + Math.round(r.amount * 100);
  }
  return (
    <section>
      <h3>Cost summary</h3>
      <label>
        Group by{" "}
        <select value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="year">Year</option>
          <option value="month">Month</option>
          <option value="category">Category</option>
        </select>
      </label>
      {Object.entries(grouped)
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([key, currencies]) => (
          <div className="maintenance-row" key={key}>
            <strong>{key}</strong>
            {Object.entries(currencies).map(([currency, cents]) => (
              <span key={currency}>
                <Money value={cents / 100} currency={currency} />
              </span>
            ))}
          </div>
        ))}
    </section>
  );
}

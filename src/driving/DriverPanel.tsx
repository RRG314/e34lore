"use client";
import { useState } from "react";
import { useApp } from "../lib/app-state";
import { referencesForSeries } from "../digital-twin/public/load-reference";
import type { Series } from "../series/registry";
import { DocumentLink } from "../components/DocumentLink";
import {
  driverRequest,
  joinDriver,
  useDriver,
  type DriverVehicle,
} from "./progression";
import {
  eligibleTune,
  stockTune,
  tuningControls,
  tuningPresets,
  type DrivingTune,
} from "./tuning";
import { localWheelPackages } from "../build-studio/local-wheel-packages";
import { paintReferences } from "../build-studio/appearance";
import type { DrivingPreferences } from "./preferences";

export function DriverPanel({
  reference,
  apply,
  layout,
  restoreLayout,
  play,
}: {
  reference: string;
  play?: () => void;
  apply: (
    tune: DrivingTune,
    paint: string | null,
    finish: DriverVehicle["finish"],
    wheel: string | null,
  ) => void;
  layout: () => DrivingPreferences;
  restoreLayout: (value: DrivingPreferences["layout"]) => void;
}) {
  const { user, series } = useApp(),
    state = useDriver(user && !user.is_anonymous ? user.id : "");
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const owned = state.inventory || [],
    nextItem = state.items?.find((i) => !owned.includes(i.id));
  const vehicle = state.vehicles?.find((v) => v.reference_id === reference);
  return (
    <details className="driver-progress">
      <summary data-guide="drive-progress">
        Driver progress
        {state.enabled ? ` · Level ${state.level?.level || 1}` : ""}
      </summary>
      {!user || user.is_anonymous ? (
        <>
          <p>
            Drive now. Sign in to keep rewards and tuning with your account.
          </p>
          <DocumentLink href="/account?driving=1">Sign in</DocumentLink>
        </>
      ) : !state.enabled ? (
        <>
          <p>
            Earn paint, handling setups and workshop items by driving and
            exploring the site.
          </p>
          <button disabled={busy} onClick={() => void run(joinDriver)}>
            Enable driver progress
          </button>
        </>
      ) : (
        <>
          {!!state.gained && state.notices && (
            <p role="status">+{state.gained} XP</p>
          )}
          {state.notices &&
            state.unlocked?.map((title) => (
              <p role="status" key={title}>
                {title} unlocked.
              </p>
            ))}
          <p>
            <strong>{state.level?.rank}</strong> · {state.xp} XP
          </p>
          {state.next && (
            <>
              <progress
                aria-label="Next driving level"
                max={state.next.xp - (state.level?.xp || 0)}
                value={(state.xp || 0) - (state.level?.xp || 0)}
              />
              <p>
                {state.next.xp - (state.xp || 0)} XP to level {state.next.level}
              </p>
            </>
          )}
          {nextItem && (
            <p>
              Next reward: {nextItem.title} ·{" "}
              {Math.max(0, nextItem.xp - (state.xp || 0))} XP, or finish its
              activity.
            </p>
          )}
          {state.suggestions && (
            <details>
              <summary>Things to try</summary>
              <ul className="driver-missions">
                {state.missions
                  ?.filter(
                    (m) => m.progress < m.goal && m.id !== "contribution",
                  )
                  .map((m) => (
                    <li key={m.id}>
                      {m.kind === "drive" && play ? (
                        <button onClick={play}>{m.title}</button>
                      ) : (
                        <>
                          <DocumentLink
                            series={
                              (reference.split("-")[0] || series) as Series
                            }
                            href={
                              m.href.startsWith("/workshop") && reference
                                ? m.href +
                                  "&reference=" +
                                  encodeURIComponent(reference)
                                : m.href
                            }
                          >
                            {m.title}
                          </DocumentLink>
                        </>
                      )}
                      {m.kind === "discovery" && (
                        <small>
                          {m.activity_source === "generation"
                            ? "Inspect parts on E30, E34 and E36."
                            : [
                                  "engine",
                                  "suspension",
                                  "steering",
                                  "brakes",
                                  "differential",
                                ].includes(m.activity_source)
                              ? "Inspect parts and try the exploded view."
                              : m.activity_source === "diagnostics"
                                ? "Finish a diagnostic check."
                                : m.activity_source === "specialist"
                                  ? "Search an area and open a shop."
                                  : "Read the reference and explore its links."}
                        </small>
                      )}
                      <span>
                        {Math.min(m.goal, m.progress)}/{m.goal} · {m.xp} XP
                        {m.item
                          ? " · " +
                            state.items?.find((i) => i.id === m.item)?.title
                          : ""}
                      </span>
                    </li>
                  ))}
              </ul>
            </details>
          )}
          <details>
            <summary>Your rewards</summary>
            <ul>
              {state.items?.map((i) => (
                <li key={i.id}>
                  {owned.includes(i.id) ? "✓ " : ""}
                  {i.title}
                  {owned.includes(i.id) ? "" : ` · ${i.xp} XP`}
                </li>
              ))}
            </ul>
            <p>
              Cones, barriers, barrels, tires, parking gates and ramps are ready
              in Course &amp; collection.
            </p>
          </details>
          {!!reference && (
            <details>
              <summary>Tune this car</summary>
              <p>Miniature setup</p>
              <TuneEditor
                key={reference + ":" + (vehicle?.revision || 0)}
                reference={reference}
                vehicle={vehicle}
                apply={apply}
                run={run}
                busy={busy}
              />
            </details>
          )}
          <details>
            <summary>Saved courses</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void run(() =>
                  driverRequest("layout", {
                    slot: Number(f.get("slot")),
                    name: f.get("name"),
                    preferences: layout(),
                  }),
                );
              }}
            >
              <label>
                Course name
                <input name="name" maxLength={50} required />
              </label>
              <label>
                Slot
                <select name="slot">
                  {[1, 2, 3].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <button disabled={busy}>Save course</button>
            </form>
            {state.layouts?.map((l) => (
              <button
                key={l.slot}
                onClick={() =>
                  restoreLayout(l.layout as DrivingPreferences["layout"])
                }
              >
                Load {l.name}
              </button>
            ))}
          </details>
          <details>
            <summary>Driving records</summary>
            {state.vehicles?.map((v) => (
              <p key={v.reference_id}>
                {referencesForSeries(
                  v.reference_id.split("-")[0] as Series,
                ).find((r) => r.id === v.reference_id)?.label ||
                  "Reference car"}
                <br />
                {Math.round(v.stats.distance)} m ·{" "}
                {v.stats.seconds < 60
                  ? `${Math.round(v.stats.seconds)} sec`
                  : `${Math.round(v.stats.seconds / 60)} min`}{" "}
                · Best drift {Math.round(v.stats.bestDrift)} · Parked{" "}
                {v.stats.parking}
              </p>
            ))}
            <ul>
              {state.recent?.map((e) => (
                <li key={e.id}>
                  {state.missions?.find((m) => m.id === e.rule_id)?.title} ·{" "}
                  {e.xp} XP
                </li>
              ))}
            </ul>
          </details>
          <button
            disabled={busy}
            onClick={() => void run(() => driverRequest("refresh"))}
          >
            Refresh progress
          </button>
          <label>
            <input
              type="checkbox"
              checked={!!state.suggestions}
              onChange={(e) =>
                void run(() =>
                  driverRequest("preferences", {
                    suggestions: e.target.checked,
                  }),
                )
              }
            />
            Show activities
          </label>
          <label>
            <input
              type="checkbox"
              checked={!!state.notices}
              onChange={(e) =>
                void run(() =>
                  driverRequest("preferences", { notices: e.target.checked }),
                )
              }
            />
            Reward notifications in My Garage
          </label>
          <button
            disabled={busy}
            onClick={() =>
              void run(() => driverRequest("preferences", { enabled: false }))
            }
          >
            Pause driver progress
          </button>
          {state.can_review && (
            <DocumentLink href="/manage/driving">
              Manage driving rewards
            </DocumentLink>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
function TuneEditor({
  reference,
  vehicle,
  apply,
  run,
  busy,
}: {
  reference: string;
  vehicle?: DriverVehicle;
  apply: (
    tune: DrivingTune,
    paint: string | null,
    finish: DriverVehicle["finish"],
    wheel: string | null,
  ) => void;
  run: (action: () => Promise<unknown>) => Promise<void>;
  busy: boolean;
}) {
  const { user } = useApp();
  const state = useDriver(user && !user.is_anonymous ? user.id : ""),
    items = new Set(state.inventory);
  const [tune, setTune] = useState(() =>
      eligibleTune(vehicle?.tune || stockTune(), items),
    ),
    [wheel, setWheel] = useState(vehicle?.wheel || null),
    [paint, setPaint] = useState(vehicle?.paint || null),
    [finish, setFinish] = useState<DriverVehicle["finish"]>(
      vehicle?.finish || "gloss",
    );
  function change(
    next: DrivingTune,
    color = paint,
    coat = finish,
    wheels = wheel,
  ) {
    setTune(next);
    setPaint(color);
    setFinish(coat);
    setWheel(wheels);
    apply(next, color, coat, wheels);
  }
  return (
    <>
      <div className="driving-row">
        {Object.entries(tuningPresets).map(([name, value]) => (
          <button key={name} onClick={() => change(eligibleTune(value, items))}>
            {name === "stock" ? "Stock" : name === "drift" ? "Drift" : "Grip"}
          </button>
        ))}
      </div>
      {tuningControls
        .filter((c) => items.has(c.item))
        .map((c) => (
          <label key={c.key}>
            {c.name} · {tune[c.key].toFixed(2)}
            <input
              type="range"
              min={c.min}
              max={c.max}
              step={0.01}
              value={tune[c.key]}
              onChange={(e) =>
                change({ ...tune, [c.key]: Number(e.target.value) })
              }
            />
            <small>{c.help}</small>
          </label>
        ))}
      {items.has("tires") &&
        localWheelPackages.some(
          (w) => w.id.slice(0, 4) === reference.slice(0, 4),
        ) && (
          <label>
            Wheels
            <select
              value={wheel || ""}
              onChange={(e) =>
                change(tune, paint, finish, e.target.value || null)
              }
            >
              <option value="">Saved car wheels</option>
              <option value="reference">Reference wheels</option>
              {localWheelPackages
                .filter((w) => w.id.slice(0, 4) === reference.slice(0, 4))
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
            </select>
          </label>
        )}
      {items.has("paint") && (
        <>
          <label>
            Paint
            <select
              value={paint || ""}
              onChange={(e) => change(tune, e.target.value || null)}
            >
              <option value="">Saved car appearance</option>
              {paintReferences.map((p) => (
                <option value={p.color} key={p.code}>
                  {p.code} · {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Finish
            <select
              value={finish}
              disabled={!paint}
              onChange={(e) =>
                change(tune, paint, e.target.value as DriverVehicle["finish"])
              }
            >
              {["gloss", "metallic", "satin", "matte"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        </>
      )}
      <button
        disabled={busy}
        onClick={() =>
          void run(() =>
            driverRequest("tune", {
              reference,
              tune,
              wheel,
              paint,
              finish,
              revision: vehicle?.revision || 0,
            }),
          )
        }
      >
        Save setup
      </button>
    </>
  );
}

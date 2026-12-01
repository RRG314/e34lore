"use client";
import { useCallback, useEffect, useState } from "react";
import { db } from "../lib/supabase";
import { PageIntro, Notice } from "../components/common";
import { DocumentLink } from "../components/DocumentLink";
import type { DriverMission } from "./progression";
type Configuration = {
  rules: DriverMission[];
  levels: { level: number; rank: string; xp: number }[];
  items: { id: string; title: string; xp: number; enabled: boolean }[];
  summary: {
    members: number;
    enabled: number;
    returning: number;
    guest_imports: number;
    awards: number;
    driving_members: number;
    bytes: number;
  };
  activity: { rule_id: string; awards: number; members: number; xp: number }[];
  events?: {
    id: string;
    rule_id: string;
    xp: number;
    created_at: string;
    revoked_at: string | null;
    reason: string | null;
  }[];
};
export function DriverManagement() {
  const [data, setData] = useState<Configuration | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [searched, setSearched] = useState(false),
    [busy, setBusy] = useState(false);
  const request = useCallback(
    async (operation = "read", payload: object = {}) => {
      setBusy(true);
      setError("");
      setNotice("");
      const result = await db
        .rpc("driver_admin", { operation, payload })
        .abortSignal(AbortSignal.timeout(12000));
      if (result.error) setError(result.error.message);
      else {
        setData(result.data);
        if (operation === "member") setSearched(true);
        else if (operation !== "read") setNotice("Saved.");
      }
      setBusy(false);
    },
    [],
  );
  useEffect(() => {
    const controller = new AbortController();
    void db
      .rpc("driver_admin", { operation: "read", payload: {} })
      .abortSignal(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (result.error) setError(result.error.message);
        else setData(result.data);
      });
    return () => controller.abort();
  }, []);
  return (
    <div className="page">
      <PageIntro
        eyebrow="SITE MANAGEMENT"
        title="Driving rewards"
        description="Activities, unlocks and progression totals."
      />
      <DocumentLink href="/manage">Site management</DocumentLink>
      {error && <Notice>{error}</Notice>}
      {notice && <p role="status">{notice}</p>}
      {data && (
        <>
          <section>
            <h2>Participation</h2>
            <p>
              {data.summary.members} members · {data.summary.enabled} enabled ·{" "}
              {data.summary.members - data.summary.enabled} paused ·{" "}
              {data.summary.guest_imports} kept guest progress ·{" "}
              {data.summary.returning} returned on another day ·{" "}
              {data.summary.driving_members} saved driving records ·{" "}
              {(data.summary.bytes / 1048576).toFixed(2)} / 16 MiB
            </p>
            <table>
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Members</th>
                  <th>Awards</th>
                  <th>XP</th>
                </tr>
              </thead>
              <tbody>
                {data.activity?.map((a) => (
                  <tr key={a.rule_id}>
                    <td>{data.rules.find((r) => r.id === a.rule_id)?.title}</td>
                    <td>{a.members}</td>
                    <td>{a.awards}</td>
                    <td>{a.xp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button onClick={() => window.print()}>Print report</button>
          </section>
          <section>
            <h2>Activities</h2>
            <details>
              <summary>Add a discovery activity</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void request("new_mission", {
                    id: f.get("id"),
                    title: f.get("title"),
                    base: f.get("base"),
                  });
                }}
              >
                <label>
                  Activity key
                  <input
                    name="id"
                    required
                    pattern="[a-z-]{2,40}"
                    maxLength={40}
                  />
                </label>
                <label>
                  Title
                  <input name="title" required minLength={2} maxLength={90} />
                </label>
                <label>
                  Qualifying activity
                  <select name="base">
                    {data.rules
                      .filter((r) => r.kind === "discovery")
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title}
                        </option>
                      ))}
                  </select>
                </label>
                <button disabled={busy}>Add activity</button>
              </form>
            </details>
            {data.rules.map((r) => (
              <details key={r.id + r.revision}>
                <summary>
                  {r.title} · {r.xp} XP
                </summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void request("rule", {
                      id: r.id,
                      revision: r.revision,
                      title: f.get("title"),
                      xp: Number(f.get("xp")),
                      daily: Number(f.get("daily")),
                      goal: Number(f.get("goal")),
                      item: f.get("item"),
                      enabled: f.get("enabled") === "on",
                    });
                  }}
                >
                  <label>
                    Activity name
                    <input
                      name="title"
                      required
                      maxLength={90}
                      defaultValue={r.title}
                    />
                  </label>
                  <label>
                    XP
                    <input
                      type="number"
                      name="xp"
                      min={0}
                      max={150}
                      defaultValue={r.xp}
                      required
                    />
                  </label>
                  <label>
                    Daily limit
                    <input
                      type="number"
                      name="daily"
                      min={1}
                      max={Math.min(r.maximum, 12)}
                      defaultValue={r.daily}
                      required
                    />
                  </label>
                  <label>
                    Activity goal
                    <input
                      type="number"
                      name="goal"
                      min={1}
                      max={r.maximum}
                      defaultValue={r.goal}
                      required
                    />
                  </label>
                  <label>
                    Unlock
                    <select name="item" defaultValue={r.item || ""}>
                      <option value="">No item</option>
                      {data.items.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      name="enabled"
                      defaultChecked={r.enabled}
                    />
                    Enabled
                  </label>
                  <button disabled={busy}>Save activity</button>
                </form>
              </details>
            ))}
          </section>
          <section>
            <h2>Levels</h2>
            {data.levels.map((l) => (
              <form
                key={l.level + ":" + l.xp}
                className="driving-admin-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void request("level", {
                    level: l.level,
                    rank: f.get("rank"),
                    xp: Number(f.get("xp")),
                  });
                }}
              >
                <strong>Level {l.level}</strong>
                <label>
                  Rank
                  <input
                    name="rank"
                    required
                    minLength={2}
                    maxLength={40}
                    defaultValue={l.rank}
                  />
                </label>
                <label>
                  XP threshold
                  <input
                    name="xp"
                    required
                    type="number"
                    min={0}
                    max={1000000}
                    defaultValue={l.xp}
                    readOnly={l.level === 1}
                  />
                </label>
                <button disabled={busy}>Save level</button>
              </form>
            ))}
          </section>
          <section>
            <h2>Items</h2>
            {data.items.map((i) => (
              <form
                key={i.id + ":" + i.xp + i.enabled}
                className="driving-admin-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void request("item", {
                    id: i.id,
                    title: f.get("title"),
                    xp: Number(f.get("xp")),
                    enabled: f.get("enabled") === "on",
                  });
                }}
              >
                <label>
                  Name
                  <input
                    name="title"
                    required
                    maxLength={60}
                    defaultValue={i.title}
                  />
                </label>
                <label>
                  XP threshold
                  <input
                    name="xp"
                    type="number"
                    required
                    min={0}
                    max={1000000}
                    defaultValue={i.xp}
                  />
                </label>
                <label>
                  <input
                    name="enabled"
                    type="checkbox"
                    defaultChecked={i.enabled}
                  />
                  Available
                </label>
                <button disabled={busy}>Save item</button>
              </form>
            ))}
          </section>
          <section>
            <h2>Correct an award</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void request("member", { username: f.get("username") });
              }}
            >
              <label>
                Public username
                <input name="username" required maxLength={40} />
              </label>
              <button disabled={busy}>Find recent awards</button>
            </form>
            {searched && !data.events?.length && <p>No recent awards found.</p>}
            {data.events?.map((e) => (
              <details key={e.id}>
                <summary>
                  {e.rule_id} · {e.xp} XP ·{" "}
                  {e.revoked_at ? "Revoked" : "Active"}
                </summary>
                <p>
                  {new Date(e.created_at).toLocaleDateString()}
                  {e.reason ? " · " + e.reason : ""}
                </p>
                <form
                  onSubmit={(form) => {
                    form.preventDefault();
                    const f = new FormData(form.currentTarget);
                    void request(e.revoked_at ? "restore" : "revoke", {
                      event: e.id,
                      reason: f.get("reason"),
                    });
                  }}
                >
                  <label>
                    Reason
                    <input
                      name="reason"
                      required
                      minLength={5}
                      maxLength={300}
                    />
                  </label>
                  <button disabled={busy}>
                    {e.revoked_at ? "Restore award" : "Revoke award"}
                  </button>
                </form>
              </details>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

import { describe, it, expect } from "vitest";
import {
  addMonths,
  dateOnly,
  distanceKm,
  inUnit,
  localDay,
  quietNow,
  deliveryDay,
  validateSchedule,
  evaluateTask,
  mileageProjection,
  expenseTotals,
  csvCell,
  serviceCsv,
} from "../supabase/functions/_shared/maintenance.mjs";
import { applicableDefinitions } from "../supabase/functions/_shared/maintenance-library.mjs";
import {
  reminderItems,
  maintenanceEmail,
  runMaintenance,
} from "../supabase/functions/maintenance/worker.mjs";
import {
  maintenanceService,
  validSubscription,
} from "../supabase/functions/maintenance/core.mjs";
import { maintenanceCredentials } from "../supabase/functions/maintenance/runtime.mjs";
const task = (
  schedule: Record<string, unknown> = { kind: "interval", months: 12 },
) => ({
  id: "task-1",
  vehicle_id: "car-1",
  title: "Brake fluid",
  schedule,
  enabled: true,
  revision: 1,
  created_at: "2026-01-01T00:00:00Z",
});
const car = {
  id: "car-1",
  nickname: "525i",
  model_id: "525i",
  configuration: { engine: "M50TU", year: "1994", market: "USA" },
  maintenance_settings: {},
  mileage_unit: "mi",
  maintenance_revision: 1,
};
const completed = (extra = {}) => ({
  id: "service-1",
  vehicle_id: "car-1",
  performed_on: "2025-11-30",
  distance_km: 100000,
  revision: 1,
  tasks: [{ task_id: "task-1", state: "complete" }],
  ...extra,
});
const context = (services: Record<string, unknown>[] = [completed()]) => ({
  vehicle: car,
  preferences: { time_zone: "America/New_York" },
  services,
  odometer: { distance_km: 110000 },
});
const now = new Date("2026-11-30T15:00:00Z");
describe("maintenance schedule and record integrity", () => {
  it.each([
    ["2024-01-31", 1, "2024-02-29"],
    ["2023-01-31", 1, "2023-02-28"],
    ["2024-02-29", 12, "2025-02-28"],
    ["2026-12-31", 2, "2027-02-28"],
  ])("clamps calendar dates %s", (d, m, result) =>
    expect(addMonths(String(d), Number(m))).toBe(result),
  );
  it("rejects invalid calendar dates", () => {
    expect(dateOnly("2026-02-29")).toBeNull();
    expect(() => addMonths("2026-02-30", 1)).toThrow();
  });
  it("preserves miles and kilometers without rounding history", () =>
    expect(inUnit(distanceKm(123456.7, "mi"), "mi")).toBeCloseTo(123456.7, 6));
  it("uses local dates across UTC midnight", () =>
    expect(localDay("2026-12-01T01:00:00Z", "America/New_York")).toBe(
      "2026-11-30",
    ));
  it.each([
    "2026-03-08T06:30:00Z",
    "2026-03-08T07:30:00Z",
    "2026-11-01T05:30:00Z",
    "2026-11-01T06:30:00Z",
  ])("keeps DST transitions within quiet hours %s", (n) =>
    expect(
      quietNow(n, {
        time_zone: "America/New_York",
        quiet_start: 21,
        quiet_end: 8,
      }),
    ).toBe(true),
  );
  it("supports non-wrapping and disabled quiet hours", () => {
    expect(quietNow(now, { quiet_start: 9, quiet_end: 17 })).toBe(true);
    expect(quietNow(now, { quiet_start: 0, quiet_end: 0 })).toBe(false);
  });
  it("sends weekly only on the selected local day", () => {
    expect(
      deliveryDay(now, {
        frequency: "weekly",
        weekday: 1,
        time_zone: "America/New_York",
      }),
    ).toBe(true);
    expect(
      deliveryDay(now, {
        frequency: "weekly",
        weekday: 2,
        time_zone: "America/New_York",
      }),
    ).toBe(false);
  });
  it("sends monthly on the first only", () =>
    expect(deliveryDay(now, { frequency: "monthly" })).toBe(false));
  it("keeps unknown history unknown", () =>
    expect(evaluateTask(task(), context([]), now).status).toBe(
      "unknown_history",
    ));
  it("does not reset a task for unrelated service", () =>
    expect(
      evaluateTask(
        task(),
        context([
          completed({ tasks: [{ task_id: "other", state: "complete" }] }),
        ]),
        now,
      ).status,
    ).toBe("unknown_history"));
  it("does not reset partial work", () =>
    expect(
      evaluateTask(
        task(),
        context([
          completed({ tasks: [{ task_id: "task-1", state: "partial" }] }),
        ]),
        now,
      ).status,
    ).toBe("unknown_history"));
  it("ignores voided and future service", () =>
    expect(
      evaluateTask(
        task(),
        context([
          completed({ voided_at: "2026-01-01" }),
          completed({ performed_on: "2027-01-01" }),
        ]),
        now,
      ).status,
    ).toBe("unknown_history"));
  it("is due on the exact anniversary", () =>
    expect(evaluateTask(task(), context(), now).status).toBe("due"));
  it("becomes overdue after the due date", () =>
    expect(
      evaluateTask(task(), context(), new Date("2026-12-01T15:00Z")).status,
    ).toBe("overdue"));
  it("uses distance or time, whichever is reached first", () =>
    expect(
      evaluateTask(
        task({ kind: "interval", months: 24, distance_km: 1000 }),
        context(),
        now,
      ).status,
    ).toBe("overdue"));
  it("keeps time reminders when mileage is missing", () =>
    expect(
      evaluateTask(
        task({ kind: "interval", months: 12, distance_km: 1000 }),
        { ...context(), odometer: null },
        now,
      ).status,
    ).toBe("due"));
  it("reports missing cumulative mileage", () =>
    expect(
      evaluateTask(
        task({ kind: "interval", distance_km: 1000 }),
        { ...context(), odometer: null },
        now,
      ).status,
    ).toBe("insufficient_mileage"));
  it("evaluates operating hours", () =>
    expect(
      evaluateTask(
        task({ kind: "interval", hours: 50, baseline_hours: 0 }),
        {
          ...context([]),
          vehicle: { ...car, maintenance_settings: { operating_hours: 60 } },
        },
        now,
      ).status,
    ).toBe("overdue"));
  it("does not invent indicator intervals", () => {
    const t = evaluateTask(
      { ...task({ kind: "indicator" }), condition_state: "inspection" },
      context(),
      now,
    );
    expect(t.due_on).toBeNull();
    expect(t.status).toBe("inspection_required");
  });
  it("does not erase aging during storage", () => {
    const t = evaluateTask(
      task(),
      {
        ...context(),
        vehicle: { ...car, maintenance_settings: { state: "storage" } },
      },
      now,
    );
    expect(t.paused).toBe(true);
    expect(t.status).toBe("due");
  });
  it("supports disabled and completed one-time tasks", () => {
    expect(
      evaluateTask({ ...task(), enabled: false }, context(), now).status,
    ).toBe("not_applicable");
    expect(
      evaluateTask(
        task({ kind: "one_time", due_on: "2026-01-01", recurring: false }),
        context(),
        now,
      ).status,
    ).toBe("up_to_date");
  });
  it("advances completed seasonal cycles without skipping overdue years", () => {
    const r = evaluateTask(
      task({ kind: "seasonal", season_month: 2, season_day: 29 }),
      context([
        completed({
          performed_on: "2024-03-01",
          tasks: [
            {
              task_id: "task-1",
              state: "complete",
              cycle_due_on: "2024-02-29",
            },
          ],
        }),
      ]),
      now,
    );
    expect(r.due_on).toBe("2025-02-28");
    expect(r.status).toBe("overdue");
  });
  it("changes the cycle when a completed record is corrected", () => {
    expect(evaluateTask(task(), context(), now).cycle).not.toBe(
      evaluateTask(task(), context([completed({ revision: 2 })]), now).cycle,
    );
  });
  it.each([
    { kind: "interval" },
    { kind: "calendar", due_on: "2026-12-01" },
    { kind: "interval", months: -1 },
    { kind: "seasonal", season_month: 2, season_day: 30 },
    { kind: "interval", months: 2.5 },
  ])("rejects incomplete or invalid schedules", (s) =>
    expect(() => validateSchedule(s)).toThrow(),
  );
  it("keeps independent E34 intervals scoped to the source", () => {
    const us = applicableDefinitions(car);
    expect(us.find((d) => d?.id === "brake-fluid")?.source.kind).toBe(
      "independent",
    );
    const e30 = applicableDefinitions({
      ...car,
      model_id: "e30-325i",
      series: "e30",
    });
    expect(e30.find((d) => d?.id === "brake-fluid")?.schedule.kind).toBe(
      "condition",
    );
  });
  it("does not offer timing belts on an M50", () =>
    expect(
      applicableDefinitions(car).some((d) => d?.id === "timing-belt"),
    ).toBe(false));
  it("requires enough measured history before estimating", () =>
    expect(
      mileageProjection(
        [{ observed_on: "2026-11-01", distance_km: 100 }],
        dateOnly("2026-11-30"),
      ),
    ).toBeNull());
  it("labels estimates separately and ignores corrected readings", () => {
    const r = mileageProjection(
      [
        { observed_on: "2026-11-01", distance_km: 100 },
        { observed_on: "2026-11-11", distance_km: 200 },
        { observed_on: "2026-11-20", distance_km: 10000, superseded_by: "new" },
      ],
      "2026-11-21",
    );
    expect(r?.estimated_km).toBe(300);
  });
  it("separates currencies and excludes voided expenses", () =>
    expect(
      expenseTotals(
        [{ details: { currency: "USD", parts_cost: 10, labor_cost: 20 } }],
        [
          { currency: "EUR", amount: 5 },
          { currency: "USD", amount: 200, voided_at: "today" },
        ],
      ),
    ).toEqual({ USD: 30, EUR: 5 }));
  it("escapes CSV formulas, newlines and quotes", () => {
    expect(csvCell("=SUM(A1)")).toBe('"\'=SUM(A1)"');
    expect(csvCell('a"b')).toBe('"a""b"');
    expect(serviceCsv([], { nickname: "Car" })).not.toContain("VIN");
  });
});
describe("maintenance reminders and push safety", () => {
  const data = () => ({
    user_id: "user",
    email: "test@example.invalid",
    preferences: {
      in_app: true,
      email: true,
      push: true,
      time_zone: "America/New_York",
      frequency: "daily",
    },
    vehicles: [car],
    tasks: [task()],
    services: [completed()],
    readings: [{ vehicle_id: "car-1", distance_km: 110000 }],
    receipts: [],
  });
  it("finds the due task in the right vehicle", () =>
    expect(reminderItems(data(), now, "email")[0].vehicle_id).toBe("car-1"));
  it("honors independent channels and owner settings", () =>
    expect(
      reminderItems(
        { ...data(), preferences: { ...data().preferences, email: false } },
        now,
        "email",
      ),
    ).toHaveLength(0));
  it("honors task pauses, snoozes and cycle dismissals", () => {
    for (const extra of [
      { paused: true },
      { snoozed_until: "2027-01-01" },
      { dismissed_cycle: evaluateTask(task(), context(), now).cycle },
    ])
      expect(
        reminderItems(
          { ...data(), tasks: [{ ...task(), ...extra }] },
          now,
          "in_app",
        ),
      ).toHaveLength(0);
  });
  it("deduplicates accepted cycles", () => {
    const items = reminderItems(data(), now, "email");
    expect(
      reminderItems(
        { ...data(), receipts: [{ channel: "email", items }] },
        now,
        "email",
      ),
    ).toHaveLength(0);
  });
  it("escapes untrusted values in mail and never adds promotions", () => {
    const r = maintenanceEmail([
      {
        vehicle: "<script>",
        title: "Bad <img>",
        stage: "due",
        href: "/garage/maintenance",
      },
    ]);
    expect(r.html).not.toContain("<script>");
    expect(r.html).toContain("&lt;script&gt;");
    expect(r.text).not.toContain("sponsor");
  });
  it.each([
    "https://127.0.0.1/push",
    "http://fcm.googleapis.com/1",
    "https://fcm.googleapis.com.evil.test/1",
    "https://user@fcm.googleapis.com/1",
    "https://fcm.googleapis.com:8443/1",
  ])("rejects push SSRF %s", (endpoint) =>
    expect(
      validSubscription({
        endpoint,
        keys: { p256dh: "a".repeat(87), auth: "a".repeat(22) },
      }),
    ).toBe(false),
  );
  it("accepts a supported push endpoint and bounded keys", () =>
    expect(
      validSubscription({
        endpoint: "https://fcm.googleapis.com/fcm/send/token",
        keys: { p256dh: "a".repeat(87), auth: "a".repeat(22) },
      }),
    ).toBe(true));
  it("records provider failures for retry rather than acceptance", async () => {
    const calls: { op: string; p: Record<string, unknown> }[] = [];
    let claimed = false;
    const row = {
      id: "delivery",
      user_id: "user",
      attempts: 1,
      channel: "email",
      context: data(),
      items: reminderItems(data(), now, "email"),
    };
    await runMaintenance({
      now,
      onlyUser: "user",
      push: null,
      email: {
        send: async () => {
          throw Error("network");
        },
      },
      store: {
        rpc: async (op: string, p: Record<string, unknown> = {}) => {
          calls.push({ op, p });
          if (op === "context") return data();
          if (op === "claim") {
            if (claimed) return null;
            claimed = true;
            return row;
          }
          if (op === "email_budget") return { allowed: true };
          return {};
        },
      },
    });
    expect(calls.find((c) => c.op === "finish")?.p.status).toBe("error");
  });
});

import { maintenanceResourceLinks } from "../src/maintenance/resources";
describe("maintenance reference applicability", () => {
  const car = {
    id: "car",
    model_id: "e36-325i",
    configuration: {
      model: "325i",
      engine: "M50TU",
      year: "1995",
      transmission: "Manual",
    },
  };
  it("links the documented E36 gearbox guide for its source configuration", () =>
    expect(
      maintenanceResourceLinks(car, {
        definition_id: "gearbox",
        title: "Transmission oil",
      })[0].href,
    ).toContain("/guides/e36-gearbox-oil"));
  it.each([['oil','e36-engine-oil'],['coolant','e36-coolant-service'],['differential','e36-differential-oil']])('connects %s to its E36 procedure', (definition,guide)=>{
    expect(maintenanceResourceLinks(car,{definition_id:definition,title:definition})[0].href).toBe('/e36/guides/'+guide);
    expect(maintenanceResourceLinks({...car,configuration:{...car.configuration,engine:'M52B28',model:'328i',year:'1997'}},{definition_id:definition,title:definition})[0].href).toContain('/e36/repairs?q=');
  });
  it("does not send an automatic gearbox to the manual gearbox procedure", () =>
    expect(
      maintenanceResourceLinks(
        {
          ...car,
          configuration: { ...car.configuration, transmission: "Automatic" },
        },
        { definition_id: "gearbox", title: "Transmission oil" },
      )[0].href,
    ).toContain("/repairs?q="));
  it("does not treat other E36 engines as the M50TU reference", () =>
    expect(
      maintenanceResourceLinks(
        {
          ...car,
          configuration: {
            ...car.configuration,
            engine: "M52B28",
            model: "328i",
            year: "1997",
          },
        },
        { definition_id: "air-filter", title: "Air filter" },
      )[0].href,
    ).toContain("/repairs?q="));
  it("keeps Workshop and manual links in the correct chassis", () => {
    const links = maintenanceResourceLinks(car, {
      definition_id: "air-filter",
      title: "Air filter",
    });
    expect(links.find((l) => l.label === "Inspect the car")?.href).toContain(
      "/e36/workshop?",
    );
    expect(links.find((l) => l.label === "Manual library")?.href).toBe(
      "/e36/manual",
    );
  });
});

describe("maintenance delivery activation", () => {
  const user = {
    id: "11111111-1111-4111-8111-111111111111",
    email_confirmed_at: "2026-01-01",
    is_anonymous: false,
  };
  const token =
    "e." +
    btoa(
      JSON.stringify({
        sub: user.id,
        session_id: "11111111-1111-4111-9111-111111111111",
      }),
    ) +
    ".s";
  function harness(
    scope = "test",
    selected: string | null = user.id,
    claimed = true,
  ) {
    const calls: {
      name: string;
      p: { op?: string; p?: { user_id?: string }; account?: string };
    }[] = [];
    const admin = {
      auth: { getUser: async () => ({ data: { user } }) },
      rpc: async (
        name: string,
        p: { op?: string; p?: { user_id?: string }; account?: string },
      ) => {
        calls.push({ name, p });
        if (name === "security_session_active") return { data: true };
        if (name === "maintenance_check_claim") return { data: claimed };
        if (p.op === "enabled")
          return {
            data: {
              enabled: true,
              delivery_scope: scope,
              test_user_id: selected,
            },
          };
        if (p.op === "context")
          return {
            data: {
              preferences: {},
              vehicles: [],
              readings: [],
              services: [],
              tasks: [],
            },
          };
        if (p.op === "claim") return { data: null };
        return { data: [] };
      },
    };
    const request = (path: string, auth = token) =>
      maintenanceService(
        new Request(
          "https://example.invalid/functions/v1/maintenance/" + path,
          {
            method: "POST",
            headers: { authorization: "Bearer " + auth },
            body: JSON.stringify({ user_id: "another-owner" }),
          },
        ),
        {
          admin,
          origins: [],
          enabled: true,
          workerKey: "worker",
          publicKey: null,
          email: null,
          push: null,
        },
      );
    return { calls, request };
  }
  it("scopes worker evaluation and delivery claims to the test account", async () => {
    const h = harness();
    expect((await h.request("dispatch", "worker")).status).toBe(200);
    expect(h.calls.some((c) => c.p?.op === "owners")).toBe(false);
    expect(
      h.calls
        .filter((c) => ["context", "claim"].includes(c.p.op || ""))
        .every((c) => c.p.p?.user_id === user.id),
    ).toBe(true);
  });
  it("fails closed before a test recipient is selected", async () => {
    const h = harness("test", null);
    expect(await (await h.request("dispatch", "worker")).json()).toEqual({
      disabled: true,
    });
    expect(h.calls.some((c) => c.p?.op === "claim")).toBe(false);
  });
  it("ignores a supplied owner and checks only the signed-in member", async () => {
    const h = harness("live");
    expect((await h.request("reminders/check")).status).toBe(200);
    expect(
      h.calls.find((c) => c.name === "maintenance_check_claim")?.p,
    ).toEqual({ account: user.id });
    expect(
      h.calls
        .filter((c) => ["context", "claim"].includes(c.p.op || ""))
        .every((c) => c.p.p?.user_id === user.id),
    ).toBe(true);
  });
  it("does not allow another member through the test-only gate", async () => {
    const h = harness("test", "someone-else");
    expect((await h.request("reminders/check")).status).toBe(503);
    expect(h.calls.some((c) => c.name === "maintenance_check_claim")).toBe(
      false,
    );
  });
  it("rate limits member checks before evaluating reminders", async () => {
    const h = harness("live", null, false);
    expect((await h.request("reminders/check")).status).toBe(429);
    expect(h.calls.some((c) => c.p?.op === "context")).toBe(false);
  });
  it("retains an existing push key pair across deployments", async () => {
    let count = 0;
    const stored = {
      workerKey: "worker",
      publicKey: "existing-public",
      privateKey: "existing-private",
    };
    const admin = {
      rpc: () => ({
        abortSignal: async () => {
          count++;
          return { data: stored };
        },
      }),
    };
    expect(await maintenanceCredentials(admin, "https://example.invalid")).toBe(
      stored,
    );
    expect(count).toBe(1);
  });
  it("uses the stored winner when two servers provision keys together", async () => {
    let stored: {
      workerKey: string;
      publicKey: string;
      privateKey: string;
    } | null = null;
    const admin = {
      rpc: (
        _name: string,
        {
          candidate,
        }: { candidate: { publicKey?: string; privateKey?: string } },
      ) => ({
        abortSignal: async () => {
          if (candidate.publicKey && candidate.privateKey && !stored)
            stored = {
              workerKey: "worker",
              publicKey: candidate.publicKey,
              privateKey: candidate.privateKey,
            };
          return { data: stored || { workerKey: "worker" } };
        },
      }),
    };
    const [a, b] = await Promise.all([
      maintenanceCredentials(admin, "https://example.invalid"),
      maintenanceCredentials(admin, "https://example.invalid"),
    ]);
    expect(a).toEqual(b);
    expect(a.publicKey).toHaveLength(87);
    expect(a.privateKey).toHaveLength(43);
  });
});

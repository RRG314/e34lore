// Pure schedule calculations shared by the Garage and background worker.
export const KM_PER_MILE = 1.609344;
export const distanceKm = (value, unit) =>
  value == null ? null : Number(value) * (unit === "mi" ? KM_PER_MILE : 1);
export const inUnit = (km, unit) =>
  km == null ? null : Number(km) / (unit === "mi" ? KM_PER_MILE : 1);
export function dateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return null;
  const date = new Date(value + "T12:00:00Z");
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value
    ? value
    : null;
}
export function addMonths(value, months) {
  if (
    !dateOnly(value) ||
    !Number.isInteger(months) ||
    months < 0 ||
    months > 1200
  )
    throw Error("Use a valid date and month interval.");
  const [year, month, day] = value.split("-").map(Number),
    first = new Date(Date.UTC(year, month - 1 + months, 1, 12)),
    last = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0, 12),
    ).getUTCDate();
  first.setUTCDate(Math.min(day, last));
  return first.toISOString().slice(0, 10);
}
export function daysBetween(first, last) {
  return Math.round(
    (Date.parse(last + "T12:00:00Z") - Date.parse(first + "T12:00:00Z")) /
      86400000,
  );
}
export function localDay(now, timeZone = "UTC") {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(now));
}
export function localClock(now, timeZone = "UTC") {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(now))
      .map((v) => [v.type, v.value]),
  );
  return Number(p.hour) * 60 + Number(p.minute);
}
export function quietNow(now, prefs) {
  const hour = localClock(now, prefs.time_zone || "UTC"),
    start = Number(prefs.quiet_start ?? 21) * 60,
    end = Number(prefs.quiet_end ?? 8) * 60;
  return start === end
    ? false
    : start < end
      ? hour >= start && hour < end
      : hour >= start || hour < end;
}
export function deliveryDay(now, prefs) {
  const date = localDay(now, prefs.time_zone || "UTC");
  if (prefs.frequency === "monthly" && !date.endsWith("-01")) return false;
  if (
    prefs.frequency === "weekly" &&
    new Date(date + "T12:00:00Z").getUTCDay() !== Number(prefs.weekday ?? 1)
  )
    return false;
  return !quietNow(now, prefs);
}
export function validateSchedule(raw = {}) {
  const rule = {
    kind: raw.kind || "interval",
    recurring: raw.recurring !== false,
    months: null,
    distance_km: null,
    hours: null,
    due_on: null,
    season_month: null,
    season_day: null,
    baseline_on: null,
    baseline_km: null,
    baseline_hours: null,
    lead_days: 30,
    lead_km: 500,
    lead_hours: 5,
    ...raw,
  };
  if (
    typeof rule.recurring !== "boolean" ||
    Object.keys(raw).some(
      (k) =>
        ![
          "kind",
          "recurring",
          "months",
          "distance_km",
          "hours",
          "due_on",
          "season_month",
          "season_day",
          "baseline_on",
          "baseline_km",
          "baseline_hours",
          "lead_days",
          "lead_km",
          "lead_hours",
        ].includes(k),
    )
  )
    throw Error("Check the schedule fields.");
  if (
    ![
      "interval",
      "calendar",
      "seasonal",
      "indicator",
      "condition",
      "one_time",
      "component_age",
    ].includes(rule.kind)
  )
    throw Error("Choose a supported schedule.");
  for (const [key, max] of [
    ["months", 1200],
    ["distance_km", 2000000],
    ["hours", 100000],
    ["lead_days", 365],
    ["lead_km", 50000],
    ["lead_hours", 1000],
    ["baseline_km", 20000000],
    ["baseline_hours", 1000000],
  ])
    if (
      rule[key] != null &&
      (typeof rule[key] !== "number" ||
        !Number.isFinite(rule[key]) ||
        rule[key] < 0 ||
        rule[key] > max ||
        (["distance_km", "hours"].includes(key) && rule[key] === 0) ||
        (key === "months" && (!Number.isInteger(rule[key]) || !rule[key])))
    )
      throw Error("Check the " + key.replaceAll("_", " ") + ".");
  for (const key of ["due_on", "baseline_on"])
    if (rule[key] && !dateOnly(rule[key]))
      throw Error("Use a valid calendar date.");
  if (
    rule.kind === "seasonal" &&
    (!Number.isInteger(rule.season_month) ||
      rule.season_month < 1 ||
      rule.season_month > 12 ||
      !Number.isInteger(rule.season_day) ||
      rule.season_day < 1 ||
      rule.season_day > 31 ||
      !dateOnly(
        "2024-" +
          String(rule.season_month).padStart(2, "0") +
          "-" +
          String(rule.season_day).padStart(2, "0"),
      ))
  )
    throw Error("Choose a valid seasonal date.");
  if (
    ["interval", "component_age"].includes(rule.kind) &&
    !rule.months &&
    !rule.distance_km &&
    !rule.hours
  )
    throw Error("Add a time, distance or operating-hours interval.");
  if (["calendar", "one_time"].includes(rule.kind) && !rule.due_on)
    throw Error("Choose the due date.");
  if (rule.kind === "calendar" && rule.recurring && !rule.months)
    throw Error("Recurring calendar tasks need a month interval.");
  return rule;
}
function lastCompletion(task, services, today) {
  return (
    services
      .filter(
        (s) =>
          !s.voided_at &&
          s.performed_on &&
          s.performed_on <= today &&
          s.tasks?.some((t) => t.task_id === task.id && t.state === "complete"),
      )
      .sort(
        (a, b) =>
          b.performed_on.localeCompare(a.performed_on) ||
          String(b.updated_at || b.created_at || "").localeCompare(
            String(a.updated_at || a.created_at || ""),
          ) ||
          b.id.localeCompare(a.id),
      )[0] || null
  );
}
function seasonalDate(year, month, day) {
  const first = String(year) + "-" + String(month).padStart(2, "0") + "-01";
  return (
    addMonths(first, 0).slice(0, 8) +
    String(
      Math.min(day, new Date(Date.UTC(year, month, 0)).getUTCDate()),
    ).padStart(2, "0")
  );
}
export function evaluateTask(task, context, now = new Date()) {
  const rule = validateSchedule(task.schedule),
    today = localDay(now, context.preferences?.time_zone || "UTC"),
    last = lastCompletion(task, context.services || [], today),
    reading = context.odometer || null;
  const result = {
    id: task.id,
    title: task.title,
    status: "up_to_date",
    due_on: null,
    due_km: null,
    due_hours: null,
    last_service: last,
    remaining_days: null,
    remaining_km: null,
    reasons: [],
    paused:
      context.vehicle?.ownership_status === "previous" ||
      !!task.paused ||
      ["storage", "restoration", "inactive"].includes(
        context.vehicle?.maintenance_settings?.state,
      ),
    snoozed: !!task.snoozed_until && task.snoozed_until > today,
    cycle: "",
  };
  const anchorDate = last?.performed_on || rule.baseline_on,
    anchorKm = last?.distance_km ?? rule.baseline_km,
    anchorHours = last?.details?.operating_hours ?? rule.baseline_hours;
  if (!task.enabled) {
    result.status = "not_applicable";
    result.reasons.push("Disabled for this vehicle.");
    return result;
  }
  if (!rule.recurring && last) {
    result.status = "up_to_date";
    result.reasons.push("One-time task completed.");
    return result;
  }
  if (rule.kind === "indicator" || rule.kind === "condition") {
    result.status =
      task.condition_state === "due"
        ? "due"
        : task.condition_state === "inspection"
          ? "inspection_required"
          : task.condition_state === "clear"
            ? "up_to_date"
            : last
              ? "up_to_date"
              : "unknown_history";
    result.reasons.push(
      rule.kind === "indicator"
        ? "Uses the service indication recorded by the owner."
        : "Uses the condition recorded by the owner.",
    );
  } else {
    if (rule.months && anchorDate)
      result.due_on = addMonths(anchorDate, rule.months);
    if (rule.distance_km && anchorKm != null)
      result.due_km = Number(anchorKm) + rule.distance_km;
    if (rule.hours && anchorHours != null)
      result.due_hours = Number(anchorHours) + rule.hours;
    if (rule.kind === "calendar" || rule.kind === "one_time")
      result.due_on =
        last && rule.recurring && rule.months
          ? addMonths(last.performed_on, rule.months)
          : rule.due_on;
    if (rule.kind === "seasonal") {
      const completedCycle = last?.tasks?.find(
        (t) => t.task_id === task.id,
      )?.cycle_due_on;
      const start =
        completedCycle ||
        last?.performed_on ||
        rule.baseline_on ||
        task.created_at?.slice(0, 10) ||
        today;
      let year = Number(start.slice(0, 4));
      let due = seasonalDate(year, rule.season_month, rule.season_day);
      if (last && (completedCycle || due <= last.performed_on))
        due = seasonalDate(year + 1, rule.season_month, rule.season_day);
      result.due_on = due;
    }
    const states = [];
    if (result.due_on) {
      result.remaining_days = daysBetween(today, result.due_on);
      states.push(
        result.remaining_days < 0
          ? "overdue"
          : result.remaining_days === 0
            ? "due"
            : result.remaining_days <= rule.lead_days
              ? "approaching"
              : "up_to_date",
      );
    }
    if (result.due_km != null && reading?.distance_km != null) {
      result.remaining_km = result.due_km - Number(reading.distance_km);
      states.push(
        result.remaining_km < 0
          ? "overdue"
          : result.remaining_km === 0
            ? "due"
            : result.remaining_km <= rule.lead_km
              ? "approaching"
              : "up_to_date",
      );
    }
    if (
      result.due_hours != null &&
      context.vehicle?.maintenance_settings?.operating_hours != null
    ) {
      const left =
        result.due_hours -
        Number(context.vehicle.maintenance_settings.operating_hours);
      states.push(
        left < 0
          ? "overdue"
          : left === 0
            ? "due"
            : left <= Number(rule.lead_hours || 5)
              ? "approaching"
              : "up_to_date",
      );
    }
    if (states.includes("overdue")) result.status = "overdue";
    else if (states.includes("due")) result.status = "due";
    else if (states.includes("approaching")) result.status = "approaching";
    else if (
      !last &&
      !rule.baseline_on &&
      rule.baseline_km == null &&
      rule.baseline_hours == null &&
      !["calendar", "one_time", "seasonal"].includes(rule.kind)
    )
      result.status = "unknown_history";
    else if (
      (rule.distance_km &&
        (result.due_km == null || reading?.distance_km == null)) ||
      (rule.hours &&
        (result.due_hours == null ||
          context.vehicle?.maintenance_settings?.operating_hours == null))
    )
      result.status = "insufficient_mileage";
    else if (rule.months && !anchorDate) result.status = "unknown_history";
    if (rule.distance_km && reading?.distance_km == null)
      result.reasons.push(
        "Total distance is not confirmed. Date reminders still apply.",
      );
    if (rule.months && !anchorDate)
      result.reasons.push("The last completed service date is unknown.");
  }
  result.cycle = JSON.stringify([
    task.id,
    task.revision || 1,
    last?.id || null,
    last?.revision || 0,
    result.due_on,
    result.due_km,
    result.due_hours,
    task.condition_revision || 0,
  ]);
  return result;
}
export function maintenanceSummary(context, now = new Date()) {
  const tasks = (context.tasks || []).map((task) =>
    evaluateTask(task, context, now),
  );
  const order = [
    "overdue",
    "due",
    "inspection_required",
    "approaching",
    "unknown_history",
    "insufficient_mileage",
    "up_to_date",
    "not_applicable",
  ];
  tasks.sort(
    (a, b) =>
      order.indexOf(a.status) - order.indexOf(b.status) ||
      (a.due_on || "9999").localeCompare(b.due_on || "9999") ||
      a.title.localeCompare(b.title),
  );
  return {
    tasks,
    counts: Object.fromEntries(
      order.map((s) => [s, tasks.filter((t) => t.status === s).length]),
    ),
  };
}
export function mileageProjection(readings, today) {
  const actual = readings
    .filter(
      (r) =>
        r.observed_on &&
        r.distance_km != null &&
        !r.superseded_by &&
        r.confirmed !== false,
    )
    .sort((a, b) => a.observed_on.localeCompare(b.observed_on));
  if (actual.length < 2) return null;
  const first = actual[0],
    last = actual.at(-1),
    days = daysBetween(first.observed_on, last.observed_on),
    travel = last.distance_km - first.distance_km;
  if (days < 7 || travel < 0) return null;
  const km_per_day = travel / days;
  return {
    km_per_day,
    estimated_km:
      last.distance_km +
      Math.max(0, daysBetween(last.observed_on, today)) * km_per_day,
    through: last.observed_on,
    samples: actual.length,
  };
}
export function expenseTotals(services, expenses) {
  const totals = {};
  for (const row of [
    ...services
      .filter((s) => !s.voided_at)
      .map((s) => ({
        currency: s.details?.currency,
        amount:
          Number(s.details?.parts_cost || 0) +
          Number(s.details?.labor_cost || 0) +
          Number(s.details?.other_cost || 0),
      })),
    ...expenses.filter((e) => !e.voided_at),
  ]) {
    if (!row.currency || !Number.isFinite(Number(row.amount))) continue;
    totals[row.currency] =
      (totals[row.currency] || 0) + Math.round(Number(row.amount) * 100);
  }
  return Object.fromEntries(
    Object.entries(totals).map(([currency, cents]) => [
      currency,
      Number(cents) / 100,
    ]),
  );
}
export function csvCell(value) {
  let text = String(value ?? "");
  if (/^[\s]*[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function serviceCsv(services, vehicle) {
  const rows = [
    [
      "Vehicle",
      "Date",
      "Odometer",
      "Unit",
      "Work",
      "Parts",
      "Labor",
      "Other",
      "Currency",
      "Provider",
      "Notes",
      "Parts installed",
      "Tasks",
      "Record source",
    ],
  ];
  for (const s of services.filter((s) => !s.voided_at))
    rows.push([
      vehicle.nickname,
      s.performed_on,
      s.mileage,
      s.mileage_unit || "",
      s.title,
      s.details?.parts_cost ?? "",
      s.details?.labor_cost ?? "",
      s.details?.other_cost ?? "",
      s.details?.currency || "",
      s.details?.provider || "",
      s.notes,
      s.details?.parts || "",
      s.task_titles || "",
      "Owner-entered service record",
    ]);
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}

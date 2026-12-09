import {
  evaluateTask,
  localDay,
  daysBetween,
  deliveryDay,
  quietNow,
  inUnit,
} from "../_shared/maintenance.mjs";
const attention = ["overdue", "due", "approaching", "inspection_required"];
const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function reminderItems(data, now, channel) {
  const prefs = data.preferences || {},
    today = localDay(now, prefs.time_zone || "UTC"),
    items = [];
  if (
    (channel === "in_app"
      ? prefs[channel] === false
      : prefs[channel] !== true) ||
    (channel !== "in_app" && !deliveryDay(now, prefs))
  )
    return items;
  const sent = new Set(
    (data.receipts || [])
      .filter((r) => r.channel === channel)
      .flatMap((r) => r.items.map((i) => i.cycle + ":" + i.stage)),
  );
  for (const vehicle of data.vehicles || []) {
    if (
      ["storage", "restoration", "inactive"].includes(
        vehicle.maintenance_settings?.state,
      ) ||
      vehicle.maintenance_settings?.[channel] === false ||
      vehicle.ownership_status === "previous"
    )
      continue;
    const reading = data.readings.find(
        (r) => r.vehicle_id === vehicle.id && !r.superseded_by,
      ),
      context = {
        vehicle,
        preferences: prefs,
        odometer: reading,
        services: data.services.filter((s) => s.vehicle_id === vehicle.id),
      };
    for (const task of data.tasks.filter((t) => t.vehicle_id === vehicle.id)) {
      const result = evaluateTask(task, context, now);
      if (
        task.preferences?.[channel] === false ||
        !attention.includes(result.status) ||
        result.paused ||
        result.snoozed ||
        task.dismissed_cycle === result.cycle ||
        task.notified?.[channel + ":" + result.status] === result.cycle ||
        sent.has(result.cycle + ":" + result.status)
      )
        continue;
      items.push({
        task_id: task.id,
        vehicle_id: vehicle.id,
        vehicle: vehicle.nickname,
        title: task.title,
        stage: result.status,
        cycle: result.cycle,
        due_on: result.due_on,
        due_distance:
          result.due_km == null
            ? null
            : Math.round(inUnit(result.due_km, vehicle.mileage_unit)),
        unit: vehicle.mileage_unit,
        href: "/garage/maintenance?vehicle=" + vehicle.id + "&task=" + task.id,
      });
    }
    const mileageDays = Number(prefs.mileage_days || 0),
      last = reading?.observed_on || vehicle.created_at?.slice(0, 10);
    if (mileageDays && last && daysBetween(last, today) >= mileageDays) {
      const cycle =
        "mileage:" +
        vehicle.id +
        ":" +
        (reading?.id || "none") +
        ":" +
        Math.floor(daysBetween(last, today) / mileageDays);
      if (!sent.has(cycle + ":mileage"))
        items.push({
          vehicle_id: vehicle.id,
          vehicle: vehicle.nickname,
          title: "Update the odometer reading",
          stage: "mileage",
          cycle,
          href: "/garage/maintenance?vehicle=" + vehicle.id,
        });
    }
    for (const s of context.services.filter(
      (s) => !s.voided_at && s.details?.warranty_until,
    )) {
      const remaining = daysBetween(today, s.details.warranty_until),
        stage =
          remaining < 0
            ? "warranty_expired"
            : remaining <= 30
              ? "warranty_ending"
              : null,
        cycle =
          "warranty:" +
          s.id +
          ":" +
          s.revision +
          ":" +
          s.details.warranty_until;
      if (stage && remaining >= -7 && !sent.has(cycle + ":" + stage))
        items.push({
          vehicle_id: vehicle.id,
          vehicle: vehicle.nickname,
          title: "Warranty: " + s.title,
          stage,
          cycle,
          due_on: s.details.warranty_until,
          href: "/garage/maintenance?vehicle=" + vehicle.id,
        });
    }
  }
  return items.slice(0, 25);
}
export function maintenanceEmail(
  items,
  site = "https://e34lore.com",
  template = {},
) {
  const reason = {
    overdue: "Overdue",
    due: "Due",
    approaching: "Coming up",
    inspection_required: "Inspection needed",
    mileage: "Mileage update",
    warranty_expired: "Warranty ended",
    warranty_ending: "Warranty ending",
  };
  const text = items
    .map(
      (i) =>
        `${i.vehicle} — ${i.title}\n${reason[i.stage] || i.stage}${i.due_on ? " · " + i.due_on : ""}${i.due_distance != null ? " · " + i.due_distance + " " + i.unit : ""}\n${site + i.href}`,
    )
    .join("\n\n");
  return {
    subject: "Your BMW maintenance reminders",
    text:
      String(template.intro || "") +
      "\n\n" +
      text +
      "\n\nManage reminders: " +
      site +
      "/garage/maintenance\nNotification settings: " +
      site +
      "/garage/maintenance?tab=settings",
    html:
      '<div style="font-family:Arial,sans-serif;max-width:640px;color:#20352a"><h1 style="font-size:24px">' +
      escape(template.heading || "Maintenance reminders") +
      "</h1><p>" +
      escape(template.intro || "Work coming up for the cars in your Garage.") +
      "</p>" +
      items
        .map(
          (i) =>
            '<section style="border-top:1px solid #ddd;padding:16px 0"><strong>' +
            escape(i.vehicle) +
            '</strong><h2 style="font-size:18px">' +
            escape(i.title) +
            "</h2><p>" +
            escape(reason[i.stage] || i.stage) +
            (i.due_on ? " · " + escape(i.due_on) : "") +
            (i.due_distance != null
              ? " · " + escape(i.due_distance) + " " + escape(i.unit)
              : "") +
            '</p><a href="' +
            escape(site + i.href) +
            '">Open maintenance record</a></section>',
        )
        .join("") +
      '<p><a href="' +
      site +
      '/garage/maintenance?tab=settings">Notification settings</a></p></div>',
  };
}
export function runtimeStore(admin) {
  return {
    async reportCleanup(){
      const r=await admin.rpc('vehicle_report_runtime',{op:'cleanup',p:{}});
      if(r.error||!r.data?.length)return;
      const removed=await admin.storage.from('vehicle-report-evidence').remove(r.data);
      if(!removed.error)await admin.rpc('vehicle_report_runtime',{op:'cleaned',p:{paths:r.data}});
    },
    async rpc(op, p = {}) {
      const r = await admin.rpc("maintenance_runtime", { op, p });
      if (r.error) throw Error(r.error.message);
      return r.data;
    },
  };
}
export async function runMaintenance({
  store,
  email,
  push,
  now = new Date(),
  onlyUser = /** @type {string|null} */ (null),
  testing = false,
  budgetMs = 35000,
}) {
  const clock = new Date(now).toISOString(),
    start = Date.now();
  let processed = 0,
    cursor = null;
  if (!onlyUser)
    cursor = (await store.rpc("enabled")).evaluation_cursor || null;
  await store.rpc("job", { stage: "start", now: clock });
  try {
    if(!onlyUser&&store.reportCleanup)await store.reportCleanup().catch(()=>{});
    const evaluationDeadline =
      start + Math.min(15000, Math.floor(budgetMs * 0.4));
    do {
      const owners = onlyUser
        ? [onlyUser]
        : await store.rpc("owners", cursor ? { after: cursor } : {});
      if (!owners.length) {
        if (!onlyUser) await store.rpc("progress", { after: null });
        break;
      }
      let complete = true;
      for (const user_id of owners) {
        if (Date.now() > evaluationDeadline) {
          complete = false;
          break;
        }
        const data = await store.rpc("context", { user_id });
        for (const channel of ["in_app", "email", "push"]) {
          if (
            (channel === "email" && (!email || !data.email)) ||
            (channel === "push" && !push)
          )
            continue;
          const items = reminderItems(data, now, channel);
          if (!items.length) continue;
          const revisions = Object.fromEntries(
            data.vehicles
              .filter((v) => items.some((i) => i.vehicle_id === v.id))
              .map((v) => [v.id, v.maintenance_revision]),
          );
          await store.rpc("queue", {
            user_id,
            channel,
            slot: localDay(now, data.preferences.time_zone || "UTC"),
            items,
            revisions,
            now: clock,
          });
        }
        if (!onlyUser) await store.rpc("progress", { after: user_id });
      }
      cursor = owners.at(-1);
      if (onlyUser || (owners.length < 25 && complete)) {
        if (!onlyUser) await store.rpc("progress", { after: null });
        break;
      }
    } while (Date.now() < evaluationDeadline);
    while (Date.now() - start < budgetMs) {
      const row = await store.rpc("claim", {
        now: clock,
        ...(onlyUser ? { user_id: onlyUser } : {}),
      });
      if (!row) break;
      if (row.stale) continue;
      const finish = (status, extra = {}) =>
        store.rpc("finish", {
          id: row.id,
          attempt: row.attempts,
          status,
          now: clock,
          ...extra,
        });
      try {
        if (
          row.channel !== "in_app" &&
          quietNow(now, row.context.preferences)
        ) {
          await store.rpc("defer", {
            id: row.id,
            attempt: row.attempts,
            now: clock,
          });
          continue;
        }
        const eligible = reminderItems(row.context, now, row.channel),
          items = row.items.filter((i) =>
            eligible.some((e) => e.cycle === i.cycle && e.stage === i.stage),
          );
        if (!items.length) {
          await finish("cancelled");
          continue;
        }
        let provider_id = null;
        if (row.channel === "email") {
          if (!email || !row.context.email) {
            await finish("cancelled");
            continue;
          }
          if (!(await store.rpc("email_budget", { now: clock })).allowed) {
            await finish("error", { error: "Daily email allowance reached." });
            continue;
          }
          const content = maintenanceEmail(
            items,
            "https://e34lore.com",
            row.context.mail_template || {},
          );
          const result = await email.send(
            {
              ...content,
              subject: (testing ? "[Test] " : "") + content.subject,
              to: [row.context.email],
            },
            "maintenance-" + row.id,
          );
          provider_id = result.id;
        } else if (row.channel === "push") {
          if (!push || !row.subscriptions.length) {
            await finish("cancelled");
            continue;
          }
          let sent = 0;
          for (const sub of row.subscriptions) {
            if ((row.sent_devices || []).includes(sub.id)) {
              sent++;
              continue;
            }
            try {
              await push.send(sub.subscription, {
                title: "BMW maintenance",
                body:
                  (testing ? "Test · " : "") +
                  items.length +
                  " maintenance " +
                  (items.length === 1 ? "reminder" : "reminders") +
                  " in My Garage",
                url: "/garage/maintenance",
                tag: "maintenance-" + row.id,
              });
              await store.rpc("device_sent", {
                delivery_id: row.id,
                subscription_id: sub.id,
              });
              sent++;
            } catch (error) {
              if ([404, 410].includes(error.statusCode))
                await store.rpc("expire_device", { id: sub.id });
              else throw error;
            }
          }
          if (!sent) {
            await finish("cancelled");
            continue;
          }
        }
        await finish("accepted", {
          provider_id,
          message:
            items.length +
            " maintenance " +
            (items.length === 1 ? "reminder" : "reminders") +
            " in My Garage.",
        });
        processed++;
      } catch (error) {
        await finish("error", {
          error:
            row.channel === "email"
              ? "Email provider could not accept the reminder."
              : "Push delivery needs another attempt.",
          permanent: [400, 401, 403].includes(error.status || error.statusCode),
        });
      }
    }
    await store.rpc("job", { stage: "finish", processed, now: clock });
    return { processed };
  } catch (error) {
    await store.rpc("job", {
      stage: "finish",
      processed,
      error: "Maintenance processing failed.",
      now: clock,
    });
    throw error;
  }
}

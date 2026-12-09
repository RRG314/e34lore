import { boundedJSON, boundedBytes, digest } from "../support/security.mjs";
import { vehicleReportPdf } from "../_shared/vehicle-report-pdf.mjs";
import { reportReadiness } from "../_shared/vehicle-report-format.mjs";

const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const tokenPattern = /^[a-f0-9]{64}$/;
const safeName = (value) =>
  String(value || "vehicle-report")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .slice(0, 90) + ".pdf";
const escape = (value) =>
  String(value || "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const token = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
function base64(bytes) {
  let raw = "";
  for (let i = 0; i < bytes.length; i += 16384)
    raw += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(raw);
}
async function rpc(client, name, p) {
  const r = await client.rpc(name, p);
  if (r.error) {
    const error = Error(r.error.message || "The report request failed.");
    error.code = r.error.code;
    throw error;
  }
  return r.data;
}

export function reportStore(admin) {
  return {
    runtime: (op, p = {}) => rpc(admin, "vehicle_report_runtime", { op, p }),
    async bytes(path, bucket = "vehicle-report-evidence") {
      if (
        !["vehicle-report-evidence", "e34-car-photos"].includes(bucket) ||
        !/^[-a-f0-9]{36}\/(?:[a-f0-9]{64}|[-a-f0-9]{36})\.jpg$/.test(path)
      )
        throw Error("Photograph unavailable.");
      const r = await admin.storage.from(bucket).download(path);
      if (r.error || !r.data) throw Error("Photograph unavailable.");
      if (r.data.size > 2097152) throw Error("The photograph exceeds 2 MB.");
      const bytes = new Uint8Array(await r.data.arrayBuffer());
      if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255)
        throw Error("The photograph is not a supported JPEG.");
      if (
        bucket === "vehicle-report-evidence" &&
        (await digest(bytes)) !== path.split("/")[1].slice(0, -4)
      )
        throw Error("The saved photograph could not be verified.");
      return bytes;
    },
    async put(path, bytes) {
      const r = await admin.storage
        .from("vehicle-report-evidence")
        .upload(path, bytes, {
          contentType: "image/jpeg",
          upsert: false,
          cacheControl: "0",
        });
      if (
        r.error &&
        !["409", "Duplicate"].includes(
          String(r.error.statusCode || r.error.error),
        )
      )
        throw Error("The report photograph could not save.");
    },
    async cleanup() {
      const paths = await rpc(admin, "vehicle_report_runtime", {
        op: "cleanup",
        p: {},
      });
      if (!paths.length) return;
      const r = await admin.storage
        .from("vehicle-report-evidence")
        .remove(paths);
      if (!r.error)
        await rpc(admin, "vehicle_report_runtime", {
          op: "cleaned",
          p: { paths },
        });
    },
  };
}

/** Private owner requests and capability links share the same frozen document. */
export async function vehicleReportService(
  request,
  {
    authorize,
    store,
    origins,
    font,
    email,
    verifyWebhook,
    siteOrigin = "https://e34lore.com",
  },
) {
  const origin = request.headers.get("origin"),
    allowed = !origin || origins.includes(origin);
  const headers = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "Referrer-Policy": "no-referrer",
    ...(allowed && origin
      ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" }
      : {}),
  };
  const reply = (status, data) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  const file = (bytes, name, type = "application/pdf") =>
    new Response(bytes, {
      headers: {
        ...headers,
        "Content-Type": type,
        "Content-Disposition":
          (type === "application/pdf" ? "attachment" : "inline") +
          '; filename="' +
          name +
          '"',
      },
    });
  const path =
    new URL(request.url).pathname
      .split("/vehicle-reports/")[1]
      ?.split("/")
      .filter(Boolean) || [];
  try {
    if (request.method === "OPTIONS")
      return new Response(null, {
        status: allowed ? 204 : 403,
        headers: {
          ...headers,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "authorization, apikey, content-type",
        },
      });
    if (path[0] === "webhook") {
      if (request.method !== "POST" || !verifyWebhook)
        return reply(503, { error: "Delivery confirmation is unavailable." });
      const size = Number(request.headers.get("content-length") || 0);
      if (size > 131072) return reply(413, { error: "Message too large." });
      const raw = new TextDecoder("utf-8", { fatal: true }).decode(
        await boundedBytes(request, 131072),
      );
      let event;
      try {
        event = await verifyWebhook(raw, request.headers);
      } catch {
        return reply(401, { error: "Invalid webhook signature." });
      }
      const statuses = {
        "email.delivered": "delivered",
        "email.bounced": "bounced",
        "email.failed": "failed",
      };
      if (statuses[event.type] && event.data?.email_id) {
        const at = new Date(event.created_at);
        if (!Number.isFinite(at.getTime()))
          return reply(400, { error: "Invalid event date." });
        await store.runtime("event", {
          event_id: request.headers.get("svix-id"),
          provider_id: event.data.email_id,
          status: statuses[event.type],
          at: at.toISOString(),
        });
      }
      return reply(200, { received: true });
    }
    if (!allowed) return reply(403, { error: "This origin is not allowed." });
    async function pdf(bundle) {
      const media = new Map(bundle.media.map((m) => [m.id, m.path]));
      return vehicleReportPdf(bundle.document, {
        fontBytes: await font(),
        photo: (id) => {
          const p = media.get(id);
          if (!p) throw Error("Photograph unavailable.");
          return store.bytes(p);
        },
      });
    }
    if (path[0] === "shared") {
      if (request.method !== "GET" || !tokenPattern.test(path[1] || ""))
        return reply(404, { error: "This report link is unavailable." });
      const bundle = await store.runtime("shared", {
        hash: await digest(path[1]),
        view: path.length === 2,
        kind: path[2] || "json",
      });
      if (!bundle)
        return reply(404, {
          error: "This report link has expired or was revoked.",
        });
      if (path[2] === "pdf" && path.length === 3)
        return file(await pdf(bundle), safeName(bundle.document.title));
      if (path[2] === "photo" && path.length === 4) {
        const m = bundle.media.find((m) => m.id === path[3]);
        if (!m) return reply(404, { error: "Photograph unavailable." });
        return file(
          await store.bytes(m.path),
          "report-photo.jpg",
          "image/jpeg",
        );
      }
      if (path.length !== 2)
        return reply(404, { error: "Report unavailable." });
      return reply(200, { document: bundle.document });
    }
    const owner = await authorize(request);
    if (!owner) return reply(401, { error: "Sign in to a confirmed account." });
    const action = (op, p = {}) =>
      rpc(owner.client, "vehicle_reports", { op, p });
    await action("session");
    if (
      path[0] === "source" &&
      path.length === 4 &&
      request.method === "GET" &&
      uuid.test(path[1] || "") &&
      ["garage", "scanner"].includes(path[2]) &&
      uuid.test(path[3] || "")
    ) {
      const image = await action("photo", {
        vehicle_id: path[1],
        kind: path[2],
        photo_id: path[3],
      });
      return file(
        await store.bytes(image.path, image.bucket),
        "owner-photo.jpg",
        "image/jpeg",
      );
    }
    if (
      path[0] === "revision" &&
      request.method === "GET" &&
      uuid.test(path[1] || "")
    ) {
      const bundle = await store.runtime("revision", {
        owner: owner.id,
        revision_id: path[1],
      });
      if (path[2] === "pdf" && path.length === 3)
        return file(await pdf(bundle), safeName(bundle.document.title));
      if (
        path[2] === "photo" &&
        path.length === 4 &&
        uuid.test(path[3] || "")
      ) {
        const m = bundle.media.find((m) => m.id === path[3]);
        if (!m) return reply(404, { error: "Photograph unavailable." });
        return file(
          await store.bytes(m.path),
          "report-photo.jpg",
          "image/jpeg",
        );
      }
      if (path.length !== 2)
        return reply(404, { error: "Report unavailable." });
      return reply(200, { document: bundle.document });
    }
    if (request.method !== "POST")
      return reply(405, { error: "Use a report action." });
    const p = await boundedJSON(request, 150000);
    if (!p || typeof p !== "object" || Array.isArray(p))
      return reply(400, { error: "Check the report fields." });
    const op = path[0];
    if (
      path.length === 1 &&
      [
        "list",
        "read",
        "sources",
        "source_page",
        "save",
        "duplicate",
        "archive",
        "delete",
        "revoke",
        "prepare_delivery",
      ].includes(op)
    )
      return reply(200, await action(op, p));
    if (op === "freeze") {
      if (!uuid.test(p.id || ""))
        return reply(400, { error: "Save the draft first." });
      const context = await action("context", { id: p.id }),
        photos = [];
      const incomplete = reportReadiness(context.document);
      if (incomplete) return reply(400, {error: incomplete});
      for (const image of context.photos) {
        const bytes = await store.bytes(image.path, image.bucket),
          hash = await digest(bytes);
        if (image.sha256 && hash !== image.sha256)
          throw Error("A photograph changed. Reopen the draft before sharing.");
        const m = await store.runtime("media", {
          owner: owner.id,
          hash,
          bytes: bytes.length,
        });
        await store.put(m.path, bytes);
        photos.push({
          id: m.id,
          caption: image.caption || "Owner-supplied photograph",
          role: image.role || "supporting",
        });
      }
      const revision = await store.runtime("freeze", {
        owner: owner.id,
        id: p.id,
        revision: context.revision,
        photos,
      });
      return reply(200, revision);
    }
    if (op === "share") {
      if (
        !uuid.test(p.revision_id || "") ||
        !Number.isInteger(p.days) ||
        p.days < 1 ||
        p.days > 30
      )
        return reply(400, {
          error: "Choose a report version and expiry of 1–30 days.",
        });
      const value = token(),
        share = await store.runtime("share", {
          owner: owner.id,
          revision_id: p.revision_id,
          days: p.days,
          hash: await digest(value),
        });
      return reply(200, {
        ...share,
        url: siteOrigin + "/reports/share/" + value,
      });
    }
    if (op === "send") {
      if (!uuid.test(p.id || "") || p.confirm !== true)
        return reply(400, {
          error: "Review and confirm the recipient before sending.",
        });
      if (!email)
        return reply(503, {
          error:
            "Report email is not configured. Download the PDF or create a private link instead.",
        });
      const existing = await store.runtime("delivery", {
        owner: owner.id,
        id: p.id,
      });
      if (existing.status !== "prepared") return reply(200, existing);
      const bundle = await store.runtime("revision", {
          owner: owner.id,
          revision_id: existing.revision_id,
        }),
        bytes = await pdf(bundle);
      if (bytes.length > 6291456)
        return reply(413, {
          error:
            "The PDF exceeds the 6 MB email limit. Remove a few photos or share a private link.",
        });
      const claim = await store.runtime("claim", { owner: owner.id, id: p.id });
      if (!claim.claimed) return reply(200, claim.delivery);
      const d = claim.delivery,
        c = bundle.document.contact,
        contact = c
          ? [c.name, c.email, c.phone, c.preferred].filter(Boolean).join("\n")
          : "";
      const text = [
        d.message,
        bundle.document.vehicle.label,
        bundle.document.concern.primary,
        bundle.document.concern.requested,
        contact,
        "The attached report was prepared by the vehicle owner. This inquiry does not book an appointment or authorize repairs.",
        "Reply to the owner using the contact details in the report, when supplied.",
      ]
        .filter(Boolean)
        .join("\n\n");
      try {
        const result = await email.send(
          {
            to: [d.recipient],
            subject: d.subject,
            text,
            html:
              '<div style="font:16px/1.6 Arial,sans-serif;max-width:620px">' +
              text
                .split("\n\n")
                .map((s) => "<p>" + escape(s).replace(/\n/g, "<br>") + "</p>")
                .join("") +
              "</div>",
            ...(c?.email ? { reply_to: c.email } : {}),
            attachments: [
              {
                filename: safeName(bundle.document.title),
                content: base64(bytes),
              },
            ],
          },
          "vehicle-report/" + d.id,
        );
        return reply(
          200,
          await store.runtime("delivery_status", {
            owner: owner.id,
            id: d.id,
            status: "submitted",
            provider_id: result.id,
          }),
        );
      } catch (error) {
        const definitive =
          Number(error.status) >= 400 && Number(error.status) < 500;
        return reply(
          200,
          await store.runtime("delivery_status", {
            owner: owner.id,
            id: d.id,
            status: definitive ? "failed" : "unknown",
            error: definitive
              ? "The email provider rejected this request. Review the recipient and sender configuration."
              : "Delivery could not be confirmed. Do not resend until its status has been checked.",
          }),
        );
      }
    }
    return reply(404, { error: "Report action unavailable." });
  } catch (error) {
    const denied = ["42501", "PGRST301"].includes(error.code);
    return reply(
      denied
        ? 403
        : error.code === "40001"
          ? 409
          : error.code === "54000"
            ? 429
            : 400,
      {
        error: denied
          ? "This report or selected record is unavailable."
          : String(error.message || "The report could not be prepared.").slice(
              0,
              300,
            ),
      },
    );
  }
}

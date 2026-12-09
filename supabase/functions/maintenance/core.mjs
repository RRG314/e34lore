import { boundedBody, activeVerifiedSession } from "../_shared/request.mjs";
import {
  attachmentPolicy,
  attachmentMatches,
  uuid,
} from "../_shared/support-contract.mjs";
import { runtimeStore, runMaintenance } from "./worker.mjs";
export function validSubscription(value) {
  try {
    const url = new URL(value.endpoint);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      url.href.length < 3000 &&
      (url.hostname === "fcm.googleapis.com" ||
        url.hostname === "updates.push.services.mozilla.com" ||
        url.hostname === "web.push.apple.com" ||
        url.hostname.endsWith(".notify.windows.com")) &&
      /^[A-Za-z0-9_-]{86,88}$/.test(value.keys?.p256dh || "") &&
      /^[A-Za-z0-9_-]{20,24}$/.test(value.keys?.auth || "")
    );
  } catch {
    return false;
  }
}
export async function maintenanceService(
  request,
  {
    admin,
    origins,
    workerKey,
    publicKey,
    email,
    push,
    enabled = false,
    previewRun = undefined,
  },
) {
  const origin = request.headers.get("origin"),
    headers = {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Headers":
        "authorization,apikey,content-type,x-client-info",
      "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
      ...(origin && origins.includes(origin)
        ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" }
        : {}),
    };
  const reply = (status, value) =>
      new Response(JSON.stringify(value), { status, headers }),
    url = new URL(request.url),
    path = url.pathname.split("/maintenance/")[1] || "",
    token = request.headers
      .get("authorization")
      ?.match(/^Bearer\s+(.+)$/i)?.[1],
    store = runtimeStore(admin);
  if (origin && !origins.includes(origin))
    return reply(403, { error: "Origin is not permitted." });
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers });
  try {
    if (path === "dispatch") {
      if (request.method !== "POST" || !workerKey || token !== workerKey)
        return reply(403, { error: "Worker authorization required." });
      await cleanup(admin, store);
      await store.reportCleanup().catch(()=>{});
      const job = await store.rpc("enabled");
      if (!enabled || !job.enabled) return reply(200, { disabled: true });
      if (job.delivery_scope === "test" && !job.test_user_id)
        return reply(200, { disabled: true });
      const result = await runMaintenance({
        store,
        email,
        push,
        onlyUser: job.delivery_scope === "test" ? job.test_user_id : null,
        testing: job.delivery_scope === "test",
      });
      await cleanup(admin, store);
      return reply(200, result);
    }
    if (!token) return reply(401, { error: "Sign in again." });
    const identity = await admin.auth.getUser(token),
      user = identity.data?.user;
    if (
      identity.error ||
      !user ||
      user.is_anonymous ||
      !user.email_confirmed_at ||
      !(await activeVerifiedSession(admin, token, user.id))
    )
      return reply(401, { error: "Sign in to a confirmed account." });
    if (path === "cleanup" && request.method === "POST") {
      await cleanup(admin, store);
      return reply(200, { cleaned: true });
    }
    if (path === "config" && request.method === "GET")
      return reply(200, {
        publicKey: enabled ? publicKey : null,
        emailAvailable: enabled && !!email,
        pushAvailable: enabled && !!push,
      });
    if (path === "reminders/check" && request.method === "POST") {
      const job = await store.rpc("enabled");
      if (
        !enabled ||
        !job.enabled ||
        (job.delivery_scope === "test" && job.test_user_id !== user.id)
      )
        return reply(503, {
          error: "Reminder delivery is being set up. Your settings are saved.",
        });
      const claimed = await admin.rpc("maintenance_check_claim", {
        account: user.id,
      });
      if (claimed.error) throw Error("Reminder check unavailable.");
      if (!claimed.data)
        return reply(429, {
          error: "Please wait a minute before checking again.",
        });
      const result = await runMaintenance({
        store,
        email,
        push,
        onlyUser: user.id,
        testing: job.delivery_scope === "test",
      });
      return reply(200, {
        ...result,
        message:
          "Reminder check complete. Delivery results appear in your reminder history.",
      });
    }
    if (path === "preview/run" && previewRun && request.method === "POST") {
      const p = JSON.parse(
        new TextDecoder().decode(await boundedBody(request, 1024)),
      );
      return reply(200, await previewRun(user.id, p));
    }
    if (path === "subscriptions" && request.method === "POST") {
      const input = JSON.parse(
        new TextDecoder().decode(await boundedBody(request, 5000)),
      );
      if (!validSubscription(input.subscription))
        return reply(400, {
          error: "This push subscription is not supported.",
        });
      await store.rpc("subscribe", {
        user_id: user.id,
        subscription: input.subscription,
        label: String(input.label || "Browser").slice(0, 80),
      });
      return reply(200, { saved: true });
    }
    if (path === "documents" && request.method === "POST") {
      const bytes = await boundedBody(request, 5242880),
        mime = request.headers.get("content-type")?.split(";")[0],
        file = attachmentPolicy({
          id: crypto.randomUUID(),
          filename: url.searchParams.get("name"),
          content_type: mime,
          size: bytes.length,
        });
      if (file.state !== "pending" || !attachmentMatches(mime, bytes))
        return reply(400, {
          error: "Choose a valid JPG, PNG, WebP or PDF, up to 5 MB.",
        });
      if (!uuid(url.searchParams.get("vehicle_id")))
        return reply(400, { error: "Choose your vehicle." });
      const row = await store.rpc("document_reserve", {
        user_id: user.id,
        vehicle_id: url.searchParams.get("vehicle_id"),
        service_id: url.searchParams.get("service_id"),
        inspection_id: url.searchParams.get("inspection_id"),
        name: file.filename,
        mime,
        bytes: bytes.length,
      });
      try {
        const upload = await admin.storage
          .from("maintenance-documents")
          .upload(row.path, bytes, { contentType: mime, upsert: false });
        if (upload.error) throw Error("Upload failed");
        await store.rpc("document_stored", { id: row.id, user_id: user.id });
      } catch {
        await store.rpc("document_remove", { id: row.id, user_id: user.id });
        await cleanup(admin, store);
        return reply(503, {
          error: "Attachment could not be saved. Try again.",
        });
      }
      return reply(201, { id: row.id, name: row.name });
    }
    if (path.startsWith("documents/") && uuid(path.slice(10))) {
      const id = path.slice(10),
        row = await store.rpc("document_get", { id, user_id: user.id });
      if (!row) return reply(404, { error: "Attachment not found." });
      if (request.method === "DELETE") {
        await store.rpc("document_remove", { id, user_id: user.id });
        await cleanup(admin, store);
        return reply(200, { deleted: true });
      }
      if (request.method === "GET") {
        const r = await admin.storage
          .from("maintenance-documents")
          .createSignedUrl(row.path, 60, { download: row.name });
        if (r.error) throw Error("Download failed");
        return reply(200, { url: r.data.signedUrl });
      }
    }
    return reply(404, { error: "Not found." });
  } catch (error) {
    const status =
      error.status ||
      (/limit|full|Check|Choose|not found|already/.test(error.message)
        ? 400
        : 503);
    return reply(status, {
      error:
        status === 413
          ? "Each attachment must be 5 MB or smaller."
          : status === 400
            ? error.message
            : "The maintenance service is unavailable. Try again.",
    });
  }
}
export async function cleanup(admin, store) {
  const paths = await store.rpc("cleanup");
  if (!paths.length) return;
  const r = await admin.storage.from("maintenance-documents").remove(paths);
  if (!r.error) await store.rpc("cleanup_done", { paths });
}

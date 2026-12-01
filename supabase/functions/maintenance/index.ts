import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import webpush from "npm:web-push@3.6.7";
import { resendProvider } from "../support/provider.mjs";
import { maintenanceService } from "./core.mjs";
import { maintenanceCredentials } from "./runtime.mjs";
const url = Deno.env.get("SUPABASE_URL") || "",
  key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
let credentials: ReturnType<typeof maintenanceCredentials> | null = null;
function runtimeCredentials() {
  if (!credentials)
    credentials = maintenanceCredentials(
      admin,
      url + "/functions/v1/maintenance/dispatch",
    ).catch((error) => {
      credentials = null;
      throw error;
    });
  return credentials;
}
const environmentPublic = Deno.env.get("MAINTENANCE_VAPID_PUBLIC"),
  environmentPrivate = Deno.env.get("MAINTENANCE_VAPID_PRIVATE"),
  subject = Deno.env.get("MAINTENANCE_VAPID_SUBJECT");
const resendKey = Deno.env.get("RESEND_SUPPORT_API_KEY"),
  from =
    Deno.env.get("MAINTENANCE_EMAIL_FROM") ||
    Deno.env.get("SUPPORT_FROM") ||
    "E34 Lore <support@mail.e34lore.com>";
const email =
  resendKey && from
    ? {
        send: (payload: Record<string, unknown>, id: string) =>
          resendProvider(resendKey).send({ ...payload, from }, id),
      }
    : null;
Deno.serve(async (request) => {
  try {
    const stored = await runtimeCredentials();
    const publicKey = environmentPublic || stored.publicKey,
      privateKey = environmentPrivate || stored.privateKey;
    const contact = subject || "mailto:support@e34lore.com";
    const push =
      publicKey && privateKey
        ? {
            send: (subscription: unknown, payload: unknown) =>
              webpush.sendNotification(subscription, JSON.stringify(payload), {
                vapidDetails: { subject: contact, publicKey, privateKey },
                TTL: 3600,
                timeout: 10000,
              }),
          }
        : null;
    return await maintenanceService(request, {
      admin,
      origins: ["https://e34lore.com", "https://www.e34lore.com"],
      workerKey: Deno.env.get("MAINTENANCE_WORKER_KEY") || stored.workerKey,
      enabled: Deno.env.get("MAINTENANCE_ENABLED") !== "false",
      publicKey,
      email,
      push,
    });
  } catch {
    const origin = request.headers.get("origin");
    return new Response(
      JSON.stringify({
        error: "Maintenance delivery is temporarily unavailable.",
      }),
      {
        status: 503,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          ...(["https://e34lore.com", "https://www.e34lore.com"].includes(
            origin || "",
          )
            ? { "Access-Control-Allow-Origin": origin!, Vary: "Origin" }
            : {}),
        },
      },
    );
  }
});

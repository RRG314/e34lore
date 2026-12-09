import { createClient } from "@supabase/supabase-js";
import { Webhook } from "svix";
import { digest } from "../support/security.mjs";
import { resendProvider } from "../support/provider.mjs";
import { vehicleReportService, reportStore } from "./core.mjs";
const url = Deno.env.get("SUPABASE_URL")!,
  serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  }),
  store = reportStore(admin);
const resendKey = Deno.env.get("RESEND_SUPPORT_API_KEY"),
  webhookSecret = Deno.env.get("REPORT_EMAIL_WEBHOOK_SECRET");
const from =
  Deno.env.get("REPORT_EMAIL_FROM") ||
  Deno.env.get("SUPPORT_FROM") ||
  "E34 Lore <support@mail.e34lore.com>";
let fontPromise: Promise<Uint8Array> | undefined;
async function font() {
  if (!fontPromise)
    fontPromise = (async () => {
      const response = await fetch(
        "https://e34lore.com/fonts/noto-sans-regular.ttf",
        { redirect: "error", signal: AbortSignal.timeout(10000) },
      );
      if (
        !response.ok ||
        Number(response.headers.get("content-length")) > 1048576
      )
        throw Error("The report font is unavailable.");
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (
        bytes.length > 1048576 ||
        (await digest(bytes)) !==
          "b85c38ecea8a7cfb39c24e395a4007474fa5a4fc864f6ee33309eb4948d232d5"
      )
        throw Error("The report font is unavailable.");
      return bytes;
    })().catch((error) => {
      fontPromise = undefined;
      throw error;
    });
  return fontPromise;
}
Deno.serve((request) =>
  vehicleReportService(request, {
    store,
    font,
    origins: ["https://e34lore.com", "https://www.e34lore.com"],
    async authorize(request: Request) {
      const authorization = request.headers.get("authorization");
      if (!authorization?.startsWith("Bearer ")) return null;
      const client = createClient(url, anon, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: authorization } },
      });
      const { data, error } = await client.auth.getUser();
      if (
        error ||
        !data.user ||
        data.user.is_anonymous ||
        !data.user.email_confirmed_at
      )
        return null;
      return { id: data.user.id, client };
    },
    email: resendKey
      ? {
          send: (p: Record<string, unknown>, key: string) =>
            resendProvider(resendKey).send({ ...p, from }, key),
        }
      : null,
    verifyWebhook: webhookSecret
      ? async (raw: string, headers: Headers) => {
          await new Webhook(webhookSecret).verify(raw, {
            "svix-id": headers.get("svix-id")!,
            "svix-timestamp": headers.get("svix-timestamp")!,
            "svix-signature": headers.get("svix-signature")!,
          });
          return JSON.parse(raw);
        }
      : null,
  }),
);

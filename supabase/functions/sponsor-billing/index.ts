import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { billingService, stripeClient } from "./core.mjs";
Deno.serve((request) => {
  const url = Deno.env.get("SUPABASE_URL")!,
    service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  const key = Deno.env.get("SPONSOR_STRIPE_TEST_KEY") || "";
  const enabled =
    Deno.env.get("SPONSOR_BILLING_SANDBOX") === "enabled" &&
    /^(?:sk|rk)_test_/.test(key);
  return billingService(request, {
    enabled,
    webhookSecret: Deno.env.get("SPONSOR_STRIPE_WEBHOOK_SECRET"),
    prices: JSON.parse(Deno.env.get("SPONSOR_STRIPE_TEST_PRICES") || "{}"),
    stripe: enabled
      ? stripeClient(key)
      : async () => {
          throw Error("Billing is disabled.");
        },
    authorize: async (token: string) => {
      const { data, error } = await service.auth.getUser(token);
      return (
        !error && !!data.user?.email_confirmed_at && !data.user?.is_anonymous
      );
    },
    rpc: async (
      name: string,
      args: Record<string, unknown>,
      token?: string,
    ) => {
      const client = token
        ? createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
            auth: { persistSession: false, autoRefreshToken: false },
            global: { headers: { Authorization: "Bearer " + token } },
          })
        : service;
      const { data, error } = await client.rpc(name, args);
      if (error) throw error;
      return data;
    },
  });
});

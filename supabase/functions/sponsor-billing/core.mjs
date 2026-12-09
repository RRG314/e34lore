import { boundedBody } from "../_shared/request.mjs";
const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function verifySignature(raw, header, secret, now = Date.now()) {
  const parts = (header || "").split(","),
    timestamp = parts.find((s) => s.startsWith("t="))?.slice(2),
    signatures = parts
      .filter((s) => s.startsWith("v1="))
      .map((s) => s.slice(3));
  if (
    !secret ||
    !/^\d+$/.test(timestamp || "") ||
    Math.abs(now / 1000 - Number(timestamp)) > 300
  )
    return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(timestamp + "." + raw),
  );
  const expected = [...new Uint8Array(signed)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return signatures.some((value) => {
    if (!/^[a-f0-9]{64}$/.test(value)) return false;
    let difference = 0;
    for (let i = 0; i < 64; i++)
      difference |= value.charCodeAt(i) ^ expected.charCodeAt(i);
    return difference === 0;
  });
}
export function stripeClient(key, fetcher = fetch) {
  if (!/^(?:sk|rk)_test_/.test(key || ""))
    throw Error("Sandbox billing is not configured.");
  return async (method, path, fields = {}, idempotency) => {
    const encoded = new URLSearchParams(
      Object.entries(fields)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([k, v]) => [k, String(v)]),
    );
    const response = await fetcher(
      "https://api.stripe.com/v1/" +
        path +
        (method === "GET" && encoded.size ? "?" + encoded : ""),
      {
        method,
        headers: {
          Authorization: "Bearer " + key,
          "Stripe-Version": "2026-11-18.endive",
          ...(method === "POST"
            ? { "Content-Type": "application/x-www-form-urlencoded" }
            : {}),
          ...(idempotency ? { "Idempotency-Key": idempotency } : {}),
        },
        ...(method === "POST" ? { body: encoded.toString() } : {}),
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!response.ok)
      throw Error("The billing provider could not complete this request.");
    const data = await response.json();
    if (data.livemode === true) throw Error("Live billing is disabled.");
    return data;
  };
}
export async function billingService(
  request,
  {
    enabled,
    origins = ["https://e34lore.com", "https://www.e34lore.com"],
    returnOrigin = "https://e34lore.com",
    webhookSecret,
    authorize,
    rpc,
    stripe,
    prices = {},
  },
) {
  const origin = request.headers.get("origin") || "",
    path = new URL(request.url).pathname,
    webhook = path.endsWith("/webhook");
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    Vary: "Origin",
    ...(origins.includes(origin)
      ? { "Access-Control-Allow-Origin": origin }
      : {}),
  };
  const reply = (body, status = 200) =>
    new Response(JSON.stringify(body), { status, headers });
  if (!webhook && !origins.includes(origin))
    return reply({ error: "Origin not allowed." }, 403);
  if (request.method === "OPTIONS" && !webhook)
    return new Response(null, {
      status: 204,
      headers: {
        ...headers,
        "Access-Control-Allow-Headers":
          "authorization,apikey,content-type,x-client-info",
        "Access-Control-Allow-Methods": "POST,OPTIONS",
      },
    });
  if (request.method !== "POST")
    return reply({ error: "Method not allowed." }, 405);
  if (!enabled)
    return reply({ error: "Sponsorship billing is not enabled." }, 409);
  try {
    const raw = new TextDecoder().decode(
      await boundedBody(request, webhook ? 262144 : 2048, 4000),
    );
    if (webhook) {
      if (
        !(await verifySignature(
          raw,
          request.headers.get("stripe-signature"),
          webhookSecret,
        ))
      )
        return reply({ error: "Invalid event signature." }, 400);
      const event = JSON.parse(raw);
      if (event.livemode !== false)
        return reply({ error: "Live billing is disabled." }, 400);
      if (
        ![
          "checkout.session.completed",
          "customer.subscription.created",
          "customer.subscription.updated",
          "customer.subscription.deleted",
          "invoice.paid",
          "invoice.payment_failed",
        ].includes(event.type)
      )
        return reply({ received: true, ignored: true });
      const object = event.data?.object;
      if (!/^evt_[A-Za-z0-9]+$/.test(event.id || ""))
        return reply({ error: "Invalid event." }, 400);
      const subscriptionId = event.type.startsWith("customer.subscription.")
        ? object?.id
        : object?.subscription ||
          object?.parent?.subscription_details?.subscription;
      if (!/^sub_[A-Za-z0-9]+$/.test(subscriptionId || ""))
        return reply({ received: true, ignored: true });
      const observed_at = new Date().toISOString(),
        subscription = await stripe("GET", "subscriptions/" + subscriptionId, {
          "expand[]": "latest_invoice",
        });
      if (!uuid.test(subscription.metadata?.sponsorship_id || ""))
        return reply({ received: true, ignored: true });
      await rpc("sponsor_billing_sync", {
        payload: {
          event_id: event.id,
          event_type: event.type,
          test_mode: true,
          sponsorship_id: subscription.metadata.sponsorship_id,
          customer_id: subscription.customer,
          subscription_id: subscription.id,
          status: subscription.status,
          observed_at,
        },
      });
      return reply({ received: true });
    }
    if (
      !(request.headers.get("content-type") || "").startsWith(
        "application/json",
      )
    )
      return reply({ error: "JSON required." }, 415);
    const body = JSON.parse(raw);
    if (
      !body ||
      Object.keys(body).some(
        (k) => !["sponsor_id", "request_id"].includes(k),
      ) ||
      !uuid.test(body.sponsor_id || "") ||
      !uuid.test(body.request_id || "")
    )
      return reply({ error: "Invalid billing request." }, 400);
    const token = (request.headers.get("authorization") || "").replace(
      /^Bearer /i,
      "",
    );
    if (!(await authorize(token)))
      return reply({ error: "Sign in to your confirmed account." }, 401);
    const portal = path.endsWith("/portal");
    if (!portal && !path.endsWith("/checkout"))
      return reply({ error: "Not found." }, 404);
    const agreement = await rpc(
      "sponsor_billing_access",
      { target_sponsor: body.sponsor_id, request_id: body.request_id, portal },
      token,
    );
    const customer =
      agreement.customer_id ||
      (
        await stripe(
          "POST",
          "customers",
          { "metadata[sponsorship_id]": agreement.id, name: agreement.name },
          "sponsor-customer-" + agreement.id,
        )
      ).id;
    if (!agreement.customer_id)
      await rpc("sponsor_billing_customer", {
        target_sponsor: agreement.id,
        customer,
      });
    const return_url = returnOrigin + "/sponsors/account";
    if (portal) {
      const session = await stripe(
        "POST",
        "billing_portal/sessions",
        { customer, return_url },
        "sponsor-portal-" + body.request_id,
      );
      if (!/^https:\/\/billing\.stripe\.com\//.test(session.url || ""))
        throw Error("Invalid billing destination.");
      return reply({ url: session.url, test_mode: true });
    }
    const price = prices[agreement.currency + ":" + agreement.amount];
    if (!/^price_[A-Za-z0-9]+$/.test(price || ""))
      return reply(
        { error: "The agreed package is not configured for test checkout." },
        409,
      );
    const verifiedPrice = await stripe("GET", "prices/" + price);
    if (
      verifiedPrice.livemode !== false ||
      !verifiedPrice.active ||
      verifiedPrice.currency !== agreement.currency ||
      verifiedPrice.unit_amount !== Number(agreement.amount) ||
      verifiedPrice.recurring?.interval !== "month" ||
      verifiedPrice.recurring?.interval_count !== 1
    )
      return reply(
        { error: "The package price does not match the approved agreement." },
        409,
      );
    const session = await stripe(
      "POST",
      "checkout/sessions",
      {
        mode: "subscription",
        customer,
        "line_items[0][price]": price,
        "line_items[0][quantity]": 1,
        "subscription_data[metadata][sponsorship_id]": agreement.id,
        "subscription_data[billing_mode][type]": "flexible",
        "metadata[sponsorship_id]": agreement.id,
        "metadata[integration_identifier]": "e34lore-sponsors-htqvzjpa",
        client_reference_id: agreement.id,
        expires_at: Math.floor(Date.parse(agreement.checkout_expires_at) / 1000),
        success_url: return_url + "?billing=returned",
        cancel_url: return_url,
      },
      "sponsor-checkout-" + agreement.checkout_request,
    );
    if (!/^https:\/\/checkout\.stripe\.com\//.test(session.url || ""))
      throw Error("Invalid checkout destination.");
    return reply({ url: session.url, test_mode: true });
  } catch (error) {
    if (error?.name === "RequestBodyError")
      return reply(
        { error: "The billing request is too large or incomplete." },
        error.status,
      );
    if (error instanceof SyntaxError)
      return reply({ error: "Invalid billing request." }, 400);
    if (error?.code === "42501")
      return reply(
        { error: "This sponsorship is not available to your account." },
        403,
      );
    return reply(
      { error: "Billing could not complete. Try again or contact E34 Lore." },
      503,
    );
  }
}

import { describe, it, expect, vi } from "vitest";
import {
  billingService,
  verifySignature,
  stripeClient,
} from "../supabase/functions/sponsor-billing/core.mjs";
import {
  recognitionContext,
  recognitionSchema,
  recognitionBuildPhotos,
  recognitionMatchesBuild,
  recognitionMatchesHero,
  recognitionRows,
  recognitionCsv,
} from "../src/sponsorship/recognition";
const id = "fee00000-0000-4000-8000-000000000001",
  rid = "fee00000-0000-4000-8000-000000000002";
const request = (
  path = "checkout",
  body: unknown = { sponsor_id: id, request_id: rid },
) =>
  new Request("https://backend.example/sponsor-billing/" + path, {
    method: "POST",
    headers: {
      Origin: "https://e34lore.com",
      "Content-Type": "application/json",
      Authorization: "Bearer fixture",
    },
    body: JSON.stringify(body),
  });
function fixture() {
  return {
    enabled: true,
    webhookSecret: "whsec_fixture",
    authorize: vi.fn(async () => true),
    rpc: vi.fn(async (name: string) =>
      name === "sponsor_billing_access"
        ? {
            id,
            name: "Fixture sponsor",
            amount: 2500,
            currency: "usd",
            customer_id: "cus_fixture",
            checkout_request: rid,
            checkout_expires_at: new Date(
              Date.now() + 31 * 60000,
            ).toISOString(),
          }
        : true,
    ),
    stripe: vi.fn(
      async (...args: [string, string, Record<string, unknown>?, string?]) =>
        args[1].startsWith("prices/")
          ? {
              active: true,
              livemode: false,
              unit_amount: 2500,
              currency: "usd",
              recurring: { interval: "month", interval_count: 1 },
            }
          : {
              url: args[1].startsWith("billing_portal")
                ? "https://billing.stripe.com/p/session/test_fixture"
                : "https://checkout.stripe.com/c/pay/cs_test_fixture",
              livemode: false,
            },
    ),
    prices: { "usd:2500": "price_fixture" },
  };
}
describe("sponsor recognition and sandbox billing", () => {
  it("allows the public car directory without accepting private account paths", () => {
    expect(recognitionContext("/community/cars", "e30")).not.toBeNull();
    expect(recognitionContext("/community/specialists", "e34")).not.toBeNull();
    for (const page of [
      "/garage",
      "/account",
      "/manage/sponsors",
      "/sponsors/account",
      "/community/specialists/submissions",
      "/scanner",
    ])
      expect(recognitionContext(page, "e34")).toBeNull();
  });
  it("uses only approved photos from the documented build and deduplicates placements", () => {
    const base = {
      id,
      sponsor_id: rid,
      name: "Fixture",
      website_url: "https://shop.example",
      logo_url: null,
      public_description: "",
      business_slug: "shop",
      designation: "founding",
      founding_since: "2026-12-09",
      title: "Fixture",
      body: "",
      ends_at: "2027-01-01",
      public_links: {
        featured: ["custom-e92-335i"],
        hero_references: ["e34-525i-sedan-automatic", "e34-reconstruction-reference"],
      },
      photos: [
        {
          url: "https://shop.example/car.jpg",
          credit: "Fixture",
          source: "https://shop.example/build",
        },
        {
          url: "https://shop.example/other.jpg",
          credit: "Fixture",
          source: "https://shop.example/other",
        },
      ],
    };
    const cards = [
      recognitionSchema.parse({ ...base, slot: "home" }),
      recognitionSchema.parse({ ...base, slot: "footer" }),
    ];
    expect(recognitionMatchesBuild(cards[0], "custom-e92-335i")).toBe(true);
    expect(recognitionMatchesBuild(cards[0], "2002-turbo")).toBe(false);
    expect(recognitionMatchesBuild(cards[0], null)).toBe(false);
    expect(
      recognitionMatchesHero(cards[0], {
        kind: "reference",
        id: "e34-525i-sedan-automatic",
      }),
    ).toBe(true);
    expect(
      recognitionMatchesHero(cards[0], {
        kind: "reference",
        id: "e34-reconstruction-reference",
      }),
    ).toBe(true);
    expect(
      recognitionMatchesHero(cards[0], {
        kind: "reference",
        id: "e30-325i-coupe-manual",
      }),
    ).toBe(false);
    expect(recognitionMatchesHero(cards[0], null)).toBe(false);
    expect(
      recognitionMatchesHero(cards[0], {
        kind: "featured",
        id: "custom-e92-335i",
      }),
    ).toBe(true);
    expect(recognitionMatchesBuild(cards[0], "e34-525i-sedan-automatic")).toBe(
      false,
    );
    expect(
      recognitionBuildPhotos(
        cards,
        "e34-525i-sedan-automatic",
        "https://shop.example/build",
      ),
    ).toEqual([]);
    expect(
      recognitionBuildPhotos(
        cards,
        "custom-e92-335i",
        "https://shop.example/build",
      ),
    ).toHaveLength(1);
    expect(
      recognitionBuildPhotos(cards, "2002-turbo", "https://shop.example/build"),
    ).toEqual([]);
    const mixedGallery=recognitionSchema.parse({...base,slot:'home',photos:[
      ...Array.from({length:9},(_,index)=>({url:`https://shop.example/other-${index}.jpg`,credit:'Fixture',source:'https://shop.example/other'})),
      ...Array.from({length:3},(_,index)=>({url:`https://shop.example/build-${index}.jpg`,credit:'Fixture',source:'https://shop.example/build'})),
    ]});
    expect(recognitionBuildPhotos([mixedGallery], 'custom-e92-335i', 'https://shop.example/build')).toHaveLength(3);
    expect(recognitionSchema.safeParse({...mixedGallery,photos:[...mixedGallery.photos,mixedGallery.photos[0]]}).success).toBe(false);
    const linkedPhotos=recognitionSchema.parse({...base,slot:'home',public_links:{featured:['2002-turbo']},photos:[
      {url:'https://shop.example/r8.jpg',credit:'Fixture',source:'https://shop.example/'},
      {url:'https://shop.example/2002.jpg',credit:'Fixture',source:'https://shop.example/',model_reference:'2002-turbo'},
    ]});
    expect(recognitionBuildPhotos([linkedPhotos],'2002-turbo','https://shop.example/').map(photo=>photo.src)).toEqual(['https://shop.example/2002.jpg']);
    expect(
      recognitionSchema.safeParse({
        ...base,
        slot: "home",
        photos: [
          {
            url: "https://shop.example/car.jpg?token=private",
            credit: "Fixture",
            source: "https://shop.example/build",
          },
        ],
      }).success,
    ).toBe(false);
  });
  it("requires an explicit sandbox key and rejects live keys", () => {
    expect(() => stripeClient("sk_live_fixture")).toThrow();
    expect(() => stripeClient("rk_test_fixture")).not.toThrow();
  });
  it("defaults billing off before any provider or account action", async () => {
    const f = fixture(),
      r = await billingService(request(), { ...f, enabled: false });
    expect(r.status).toBe(409);
    expect(f.stripe).not.toHaveBeenCalled();
    expect(f.rpc).not.toHaveBeenCalled();
  });
  it("requires confirmed authentication before ownership is checked", async () => {
    const f = fixture();
    f.authorize.mockResolvedValue(false);
    expect((await billingService(request(), f)).status).toBe(401);
    expect(f.rpc).not.toHaveBeenCalled();
  });
  it("rejects client pricing and redirect destinations", async () => {
    const f = fixture();
    expect(
      (
        await billingService(
          request("checkout", {
            sponsor_id: id,
            request_id: rid,
            amount: 1,
            return_url: "https://evil.example",
          }),
          f,
        )
      ).status,
    ).toBe(400);
    expect(f.rpc).not.toHaveBeenCalled();
  });
  it("uses the approved server agreement, hosted subscription Checkout and a stable retry key", async () => {
    const f = fixture(),
      r = await billingService(request(), f);
    expect(r.status).toBe(200);
    expect(f.rpc).toHaveBeenCalledWith(
      "sponsor_billing_access",
      { target_sponsor: id, request_id: rid, portal: false },
      "fixture",
    );
    const args = f.stripe.mock.calls.at(-1)!;
    expect(args[1]).toBe("checkout/sessions");
    expect(args[2]).toMatchObject({
      mode: "subscription",
      "line_items[0][price]": "price_fixture",
      "subscription_data[billing_mode][type]": "flexible",
    });
    expect(args[2]).not.toHaveProperty("payment_method_types");
    expect(args[3]).toBe("sponsor-checkout-" + rid);
  });
  it("does not send a mismatched price to Checkout", async () => {
    const f = fixture();
    f.stripe.mockResolvedValue({
      active: true,
      livemode: false,
      unit_amount: 1,
      currency: "usd",
      recurring: { interval: "month", interval_count: 1 },
    });
    expect((await billingService(request(), f)).status).toBe(409);
    expect(f.stripe).not.toHaveBeenCalledWith(
      "POST",
      "checkout/sessions",
      expect.anything(),
      expect.anything(),
    );
  });
  it("reuses the server reservation when another tab sends a new request ID", async () => {
    const f = fixture();
    const r = await billingService(
      request("checkout", { sponsor_id: id, request_id: id }),
      f,
    );
    expect(r.status).toBe(200);
    expect(f.stripe.mock.calls.at(-1)?.[3]).toBe("sponsor-checkout-" + rid);
  });
  it("requires a signed, recent callback and never trusts a success URL", async () => {
    const f = fixture(),
      r = await billingService(request("webhook", { livemode: false }), {
        ...f,
        webhookSecret: "whsec_fixture",
      });
    expect(r.status).toBe(400);
    expect(f.rpc).not.toHaveBeenCalled();
    expect(
      await verifySignature("{}", "t=1,v1=" + "0".repeat(64), "whsec_fixture"),
    ).toBe(false);
  });
  it("rejects tampering with a correctly signed callback", async () => {
    const raw = '{"livemode":false}',
      now = Date.now(),
      t = Math.floor(now / 1000);
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode("whsec_fixture"),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const bytes = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(t + "." + raw),
    );
    const hash = [...new Uint8Array(bytes)]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("");
    expect(
      await verifySignature(raw, `t=${t},v1=${hash}`, "whsec_fixture", now),
    ).toBe(true);
    expect(
      await verifySignature(
        raw + " ",
        `t=${t},v1=${hash}`,
        "whsec_fixture",
        now,
      ),
    ).toBe(false);
  });
  it("keeps private paths and queries out of sponsor context", () => {
    for (const path of [
      "/garage",
      "/account",
      "/scanner",
      "/manage/sponsors",
      "/reports/private",
      "/?vin=private",
    ])
      expect(recognitionContext(path, "e34")).toBeNull();
    expect(
      recognitionContext("/community/cars/demo/custom-e92-335i", "e30"),
    ).not.toBeNull();
    expect(
      recognitionContext("/e36/repairs/e36-water-pump", "e36")?.systems,
    ).toContain("cooling");
  });
  it("limits report exports to selected campaigns and dates, with safe CSV cells", () => {
    const rows = recognitionRows(
      [{ id: "a", title: "=untrusted" }],
      [
        {
          campaign_id: "a",
          day: "2026-12-01",
          recognition_metrics: {
            "home:impression": 4,
            "profile:phone_click": 1,
          },
        },
        {
          campaign_id: "b",
          day: "2026-12-01",
          recognition_metrics: { "home:impression": 999 },
        },
      ],
      "2026-12-01",
      "2026-12-31",
    );
    expect(rows).toHaveLength(2);
    expect(recognitionCsv(rows)).toContain("'=untrusted");
    expect(recognitionCsv(rows)).not.toContain("999");
  });
});

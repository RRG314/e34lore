import { describe, it, expect, vi } from "vitest";
import {commercialFeaturesEnabled,noncommercialResponse} from '../src/site/site-use';
import {
  catalogSponsorSystem,
  campaignTotals,
  campaignCsv,
  newSponsorToken,
  sponsorCardSchema,
  sponsorshipReferencePath,
  sponsorshipError,
  sponsorshipUtc,
} from "../src/sponsorship/domain";
describe("sponsorship reference context and reports", () => {
  it('disables monetized entry points without blocking reference or private records',async()=>{
    expect(commercialFeaturesEnabled).toBe(false);
    for(const prefix of ['', '/e30', '/e34', '/e36']){
      const response=noncommercialResponse(new Request('https://example.invalid'+prefix+'/sponsors/account'))!;
      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toBe('https://example.invalid/partnerships');
      expect(noncommercialResponse(new Request('https://example.invalid'+prefix+'/go/offer'))!.status).toBe(410);
    }
    expect(noncommercialResponse(new Request('https://example.invalid/sponsors',{method:'POST'}))!.status).toBe(410);
    const sellers=noncommercialResponse(new Request('https://example.invalid/ads.txt'))!;
    expect(await sellers.text()).toBe('# This site does not serve advertising.\n');
    for(const path of ['/garage','/account','/scanner','/e36/workshop','/e30/parts/catalog','/community/specialists','/manage/sponsors','/resources'])
      expect(noncommercialResponse(new Request('https://example.invalid'+path))).toBeNull();
  });
  it("normalizes campaign dates and editor values to UTC across offsets", () => {
    expect(sponsorshipUtc("2026-12-01T04:30:00-05:00").slice(0, 16)).toBe(
      "2026-12-01T09:30",
    );
    expect(sponsorshipUtc("2026-11-30T20:30:00-05:00").slice(0, 10)).toBe(
      "2026-12-01",
    );
  });
  it("keeps sponsorship out of private and interactive workflows", () => {
    for (const path of [
      "/garage",
      "/garage/maintenance",
      "/scanner",
      "/e30/scanner",
      "/workshop/repair",
      "/sponsors/account",
      "/manage/sponsors",
    ])
      expect(sponsorshipReferencePath(path)).toBe(false);
    for (const path of [
      "/parts/catalog",
      "/e30/parts/reference",
      "/e36/repairs/e36-water-pump",
      "/guides/cooling-system-visual-check",
    ])
      expect(sponsorshipReferencePath(path)).toBe(true);
  });
  it("explains an expired session without exposing backend key errors", () =>
    expect(sponsorshipError("No suitable key or wrong key type")).toBe(
      "Your session has expired. Sign out and sign in again.",
    ));
  it("recognizes a cooling assembly inside the catalog engine group", () => {
    expect(
      catalogSponsorSystem("Engine", "Cooling System - Water Pump"),
    ).toContain("cooling");
    expect(catalogSponsorSystem("Engine", "Fuel pump")).not.toContain(
      "cooling",
    );
  });
  it.each([
    ["Radiator", "cooling"],
    ["Manual Transmission", "drivetrain"],
    ["Brakes", "brakes"],
    ["31 front axle", "suspension"],
    ["Vehicle Trim", "body"],
    ["Heater and Air Conditioning", "climate"],
  ])("maps catalog category %s to its reference system", (category, system) => {
    expect(catalogSponsorSystem(category)).toContain(system);
  });
  it("does not assign an unknown catalog category", () =>
    expect(catalogSponsorSystem("Unclassified")).toEqual([]));
  const rows = [
    { campaign_id: "a", day: "2026-11-01", impressions: 10, clicks: 1 },
    { campaign_id: "a", day: "2026-11-30", impressions: 20, clicks: 3 },
    { campaign_id: "b", day: "2026-11-30", impressions: 90, clicks: 9 },
  ];
  it("filters campaign totals by identity and selected dates", () =>
    expect(campaignTotals(rows, "a", "2026-11-02", "2026-11-30")).toEqual({
      impressions: 20,
      clicks: 3,
    }));
  it("exports only the permitted campaigns and escapes spreadsheet formulas", () => {
    const csv = campaignCsv(
      [{ id: "a", title: "=UNTRUSTED()" }],
      rows,
      "2026-11-02",
      "2026-11-30",
    );
    expect(csv).toContain("'=UNTRUSTED()");
    expect(csv).toContain('"20","3"');
    expect(csv).not.toContain('"90"');
    expect(csv).not.toContain("2026-11-01");
  });
  it("rejects credential-bearing advertisement destinations", () => {
    const ad = {
      id: "e34a0000-0000-4000-8000-000000000001",
      title: "Tools",
      body: "Service tools",
      destination_url: "https://example.org/?access_token=private",
      ends_at: "2026-12-15T00:00:00Z",
      sponsor: "Supply",
      business_slug: "",
    };
    expect(sponsorCardSchema.safeParse(ad).success).toBe(false);
  });
  it("creates UUIDs on phone LAN previews without randomUUID support", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: (values: Uint8Array) => values.fill(31),
    });
    try {
      expect(newSponsorToken()).toMatch(
        /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

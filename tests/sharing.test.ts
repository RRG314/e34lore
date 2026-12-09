import { describe, it, expect, vi } from "vitest";
import {
  sharedPublicUrl,
  sharedArrival,
  sharingDestination,
  sharingBreakdown,
  shareChannels,
} from "../src/domain/sharing";
import { publicContentMetadata } from "../src/lib/public-content-metadata";
import { socialImageFor } from "../src/lib/site-metadata";
describe("public content sharing", () => {
  it("keeps exact public component and repair state with anonymous channel tags", () => {
    const url = sharedPublicUrl(
      "/e36/workshop?reference=e36-325i-coupe-manual&node=part:water-pump&vehicle=private&mode=repair&service=e36-cooling#step-remove",
      "telegram",
    )!;
    expect(url).not.toContain("private");
    expect(url).toContain("node=part%3Awater-pump");
    expect(url).toContain("mode=repair");
    expect(url).toContain("#step-remove");
    expect(sharedArrival(url)).toBe("telegram");
    for (const key of Object.keys(shareChannels))
      expect(
        sharedArrival(
          sharedPublicUrl("/e30", key as keyof typeof shareChannels)!,
        ),
      ).toBe(key);
  });
  it("rejects forged, duplicate and private campaign identities", () => {
    for (const href of [
      "/garage?utm_campaign=e34lore-share&utM_source=email",
      "/e30?utm_campaign=other&utM_source=email",
      "https://elsewhere.test/?utm_source=email&utM_medium=share&utM_campaign=e34lore-share",
      "/e30?utm_source=email&utm_source=x&utm_medium=share&utm_campaign=e34lore-share",
    ])
      expect(
        sharedArrival(new URL(href, "https://e34lore.com").href),
      ).toBeNull();
  });
  it("encodes platform composers without third-party scripts or credentials", () => {
    const url = sharedPublicUrl("/parts/catalog?part=bmw-11517527799", "x")!,
      title = "Water pump & thermostat";
    for (const channel of [
      "facebook",
      "reddit",
      "x",
      "whatsapp",
      "telegram",
      "email",
    ] as const) {
      const target = sharingDestination(
        channel,
        url,
        title,
        "Compare the part",
      );
      expect(target).toContain(encodeURIComponent(url));
      expect(target).not.toMatch(/app_id|access_token/);
    }
    expect(sharingDestination("email", url, title)).toContain(
      "subject=Water%20pump%20%26%20thermostat",
    );
    expect(sharingDestination("copy", url, title)).toBeNull();
  });
  it("separates composer actions from tagged arrivals and device cancellations", () => {
    const rows = sharingBreakdown([
      { action: "share_copy", events: 3 },
      { action: "share_native_cancel", events: 9 },
      { action: "share_arrival_copy", events: 2 },
    ]);
    expect(rows.find((r) => r.channel === "Copied link")).toMatchObject({
      actions: 3,
      arrivals: 2,
    });
    expect(rows.find((r) => r.channel === "Device sharing")?.actions).toBe(0);
  });
  it("uses the correct chassis model in social previews", () => {
    for (const series of ["e30", "e34", "e36"] as const)
      expect(socialImageFor(series).url).toContain(series);
  });
  it("reads published projections anonymously and never loads private garage photos", async () => {
    const request = vi.fn(
      async () =>
        new Response(
          JSON.stringify([
            { title: "Owner touring", story: "A public restoration." },
          ]),
        ),
    );
    const id = "12345678-1234-1234-1234-123456789abc";
    expect(
      await publicContentMetadata(["garages", id, id], request),
    ).toMatchObject({ title: "Owner touring" });
    const [url, options] = request.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toContain("published=eq.true");
    expect(url).toContain("hidden=eq.false");
    expect(url).not.toMatch(/photos|vehicles/);
    expect(options).toMatchObject({ credentials: "omit", cache: "no-store" });
    expect(options.headers).not.toHaveProperty("Authorization");
    expect(
      await publicContentMetadata(["garage", "reports"], request),
    ).toBeUndefined();
    expect(request).toHaveBeenCalledTimes(1);
    request.mockImplementation(async () => new Response("[]"));
    expect(await publicContentMetadata(["builds", id], request)).toBeNull();
  });
});

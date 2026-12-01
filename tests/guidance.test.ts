import { afterEach, describe, expect, it, vi } from "vitest";
import {
  guideFits,
  guideHref,
  guides,
  isGuideId,
  stepMatches,
} from "../src/guidance/tasks";
import {
  emptyGuidance,
  guideComplete,
  guidanceSchema,
  markStep,
  mergeGuidance,
  normalizeGuidance,
  readActive,
  readMenu,
  saveMenu,
  readGuidance,
  saveActive,
  saveGuidance,
} from "../src/guidance/state";
import { drivingInstructions } from "../src/driving/instructions";
import {
  emptyPhotoDraft,
  restorePhotoDraft,
} from "../src/scanner/photo-session";
import { validEvent } from "../supabase/functions/_shared/analytics-contract.mjs";

afterEach(() => vi.unstubAllGlobals());
describe("optional task guides", () => {
  it("does not require unrelated steps and preserves available chassis references", () => {
    for (const series of ["e30", "e34", "e36"] as const)
      for (const guide of guides) {
        const href = guideHref(guide.id, series);
        expect(guideFits(guide.id, href)).toBe(true);
        expect(new URL(href, "https://e34lore.com").origin).toBe(
          "https://e34lore.com",
        );
        expect(href).not.toContain("configuration");
        expect(guide.steps.length).toBeLessThanOrEqual(6);
        expect(guide.steps.every((s) => s.read || !!s.events?.length)).toBe(
          true,
        );
      }
    expect(
      guideFits("build", "/workshop?mode=build&project=owned-project"),
    ).toBe(false);
    expect(guideFits("build", "/workshop?mode=build")).toBe(false);
    expect(guideFits("catalog", "/parts/interchange")).toBe(false);
    expect(guideFits("community", "/community/specialists")).toBe(false);
    expect(guideFits("maintenance", "/garage/vins")).toBe(false);
    expect(guideFits("first-drive", "/scanner")).toBe(false);
    expect(isGuideId("https://other.example/")).toBe(false);
  });
  it("requires the actual action, nonzero separation and correct result type", () => {
    const explode = guides[0].steps[1],
      catalog = guides[1].steps[1];
    expect(
      stepMatches(explode, { name: "explode", target: "/workshop", value: 0 }),
    ).toBe(false);
    expect(
      stepMatches(explode, {
        name: "explode",
        target: "/workshop",
        value: 0.4,
      }),
    ).toBe(true);
    expect(
      stepMatches(catalog, {
        name: "component_select",
        target: "node:water-pump",
      }),
    ).toBe(false);
    expect(
      stepMatches(catalog, {
        name: "component_select",
        target: "part:bmw-11517527799",
      }),
    ).toBe(true);
    expect(
      stepMatches(catalog, {
        name: "assembly_view",
        target: "part:bmw-11517527799",
      }),
    ).toBe(false);
  });
  it("uses an existing scanner photo without counting another upload", () => {
    const step = guides.find((g) => g.id === "scanner")!.steps[0];
    expect(stepMatches(step, { name: "scanner_use_photo", target: "" })).toBe(
      true,
    );
    expect(stepMatches(step, { name: "scanner_open", target: "" })).toBe(false);
  });
  it("keeps skipped steps separate from successful completion", () => {
    let state = emptyGuidance();
    state = markStep(state, "catalog", 0);
    state = markStep(state, "catalog", 1, true);
    state = markStep(state, "catalog", 2);
    expect(guideComplete(state, "catalog")).toBe(false);
    expect(state.progress.catalog).toMatchObject({ done: 5, skipped: 2 });
    state = markStep(state, "catalog", 1);
    expect(guideComplete(state, "catalog")).toBe(true);
    expect(state.progress.catalog?.skipped).toBe(0);
    expect(markStep(state, "catalog", 12)).toBe(state);
  });
  it("merges device progress without losing actions already completed elsewhere", () => {
    const left = markStep(emptyGuidance(), "workshop", 1);
    const right = markStep(
      markStep(emptyGuidance(), "workshop", 0),
      "workshop",
      1,
      true,
    );
    const merged = mergeGuidance(left, right);
    expect(merged.progress.workshop).toEqual({
      version: 1,
      done: 3,
      skipped: 0,
    });
    expect(left.progress.workshop?.done).toBe(2);
    expect(
      guidanceSchema.safeParse({ ...left, vin: "not allowed" }).success,
    ).toBe(false);
    expect(
      guidanceSchema.safeParse({
        ...left,
        progress: { arbitrary: { version: 1, done: 1, skipped: 0 } },
      }).success,
    ).toBe(false);
    expect(
      normalizeGuidance({
        ...left,
        progress: {
          workshop: { version: 99, done: 3, skipped: 0 },
          catalog: { version: 1, done: 1, skipped: 0 },
        },
      }).progress,
    ).toEqual({ catalog: { version: 1, done: 1, skipped: 0 } });
  });
  it("isolates guest and account state and tolerates storage denial", () => {
    const local = new Map<string, string>(),
      session = new Map<string, string>();
    const storage = (map: Map<string, string>) => ({
      getItem: (k: string) => map.get(k) || null,
      setItem: (k: string, v: string) => map.set(k, v),
      removeItem: (k: string) => map.delete(k),
    });
    vi.stubGlobal("localStorage", storage(local));
    vi.stubGlobal("sessionStorage", storage(session));
    saveGuidance("owner", markStep(emptyGuidance(), "catalog", 0));
    expect(readGuidance("").progress).toEqual({});
    expect(readGuidance("other").progress).toEqual({});
    expect(readGuidance("owner").progress.catalog?.done).toBe(1);
    saveActive("owner", {
      id: "catalog",
      series: "e30",
      step: 1,
      done: 1,
      skipped: 0,
    });
    expect(readActive("other")).toBeNull();
    expect(readActive("owner")?.step).toBe(1);
    saveMenu("owner", true);
    expect(readMenu("owner")).toBe(true);
    expect(readMenu("other")).toBe(false);
    saveMenu("owner", false);
    expect(readMenu("owner")).toBe(false);
    saveActive("owner", null);
    expect(readActive("owner")).toBeNull();
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw Error();
      },
      setItem: () => {
        throw Error();
      },
    });
    expect(readGuidance("owner")).toEqual(emptyGuidance());
    expect(saveGuidance("owner", emptyGuidance())).toBe(false);
  });
  it("uses actual bindings and never advertises keyboard steering in touch or tilt mode", () => {
    expect(
      drivingInstructions({ input: "keys", controls: "wasd" }),
    ).not.toContain("↑");
    expect(
      drivingInstructions({ input: "keys", controls: "arrows" }),
    ).not.toContain("W");
    expect(drivingInstructions({ input: "keys", controls: "both" })).toContain(
      "W/↑",
    );
    expect(drivingInstructions({ input: "touch", controls: "both" })).toContain(
      "Handbrake",
    );
    expect(drivingInstructions({ input: "tilt", controls: "both" })).toContain(
      "Tilt",
    );
    expect(
      drivingInstructions({ input: "gamepad", controls: "both" }),
    ).toContain("trigger");
  });
  it("retains sample status across a restored scan without changing older owner drafts", () => {
    const draft = emptyPhotoDraft();
    expect(restorePhotoDraft({ ...draft, sample: true })?.sample).toBe(true);
    const { sample, ...older } = draft;
    expect(sample).toBe(false);
    expect(restorePhotoDraft(older)?.sample).toBe(false);
  });
  it("permits only fixed guide identities in analytics and rejects private fields", () => {
    const event = {
      v: 1,
      id: "e34f0000-0000-4000-8100-000000000001",
      page: "e34f0000-0000-4000-8100-000000000002",
      name: "guidance_action",
      resource: "/help",
      at: Date.now(),
      seq: 1,
      target: "guide:workshop",
      results: 1,
      value: 1234,
    };
    expect(validEvent(event)).toBe(true);
    expect(validEvent({ ...event, target: "guide:a-user-vin" })).toBe(false);
    expect(validEvent({ ...event, topic: "water pump" })).toBe(false);
    expect(validEvent({ ...event, results: 999 })).toBe(false);
    expect(validEvent({ ...event, resource: "/garage" })).toBe(false);
  });
});

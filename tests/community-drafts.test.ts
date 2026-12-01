import { describe, it, expect } from "vitest";
import { communityDraftStorageKey, restoreCommunityDraft } from "../src/community/drafts";
describe("discussion draft recovery", () => {
  it('isolates member drafts from other members and the guest editor',()=>{
    const base='e36.question.draft.v1';
    expect(new Set([communityDraftStorageKey(base),communityDraftStorageKey(base,'first'),communityDraftStorageKey(base,'second')]).size).toBe(3);
  });
  it('retains an E36 model and guide while rejecting another generation’s repair',()=>{
    expect(restoreCommunityDraft({model:'e36-325i',guide:'e36-clutch',body:'Keep my E36 question'},'e36')).toMatchObject({model:'e36-325i',guide:'e36-clutch',body:'Keep my E36 question'});
    expect(restoreCommunityDraft({model:'525i',guide:'e30-m20-clutch'},'e36')).toMatchObject({model:'',guide:''});
  });
  it("preserves the member's work from the previous four-category release", () => {
    const result = restoreCommunityDraft({
      title: "My observation",
      body: "A detailed observation that must survive sign-in.",
      category: "Parts & fitment",
      part: "bmw-11511315559",
      model: "525i",
      observations: [{ question: "Does it crank?", answer: "Yes" }],
    });
    expect(result.body).toBe(
      "A detailed observation that must survive sign-in.",
    );
    expect(result.category).toBe("Parts, Compatibility & Sourcing");
    expect(result.part).toBe("bmw-11511315559");
    expect(result.observations).toHaveLength(1);
  });
  it("recovers content without allowing corrupted metadata to crash the editor", () => {
    expect(restoreCommunityDraft(null)).toEqual({});
    expect(restoreCommunityDraft([])).toEqual({});
    const result = restoreCommunityDraft({
      body: "Keep this text",
      template: "__proto__",
      tags: { bad: true },
      model: "unknown",
      starter: "forged",
      article: "made-up",
      observations: [{}, null, { question: "A", answer: [] }],
    });
    expect(result.body).toBe("Keep this text");
    expect(result.template).toBeUndefined();
    expect(result.tags).toBeUndefined();
    expect(result.model).toBe("");
    expect(result.starter).toBe("");
    expect(result.article).toBe("");
    expect(result.observations).toEqual([]);
  });
  it("bounds multibyte diagnostic transcripts and controlled tags before replay", () => {
    const result = restoreCommunityDraft({
      tags: ["engine:m50", "engine:m50", "status:reviewed", "forged"],
      observations: Array.from({ length: 50 }, () => ({
        question: "🔧".repeat(1000),
        answer: "🔧".repeat(1000),
      })),
    });
    expect(result.tags).toEqual(["engine:m50"]);
    expect(result.observations!.length).toBeGreaterThan(0);
    expect(
      new TextEncoder().encode(JSON.stringify(result.observations)).length,
    ).toBeLessThanOrEqual(15000);
  });
});

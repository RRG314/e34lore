import { describe, it, expect } from "vitest";
import { communityDraftStorageKey, restoreCommunityDraft } from "../src/community/drafts";
import { diagnosticDiscussionHref, diagnosticHandoff, readDiagnosticHandoff } from '../src/community/diagnostic-handoff';
import {diagnosticFlowsFor} from '../src/domain/diagnostic-flows';
import {quickSymptoms} from '../src/data/catalog';
import {repairTopic} from '../src/repair/library';
import {isTechnicalSection,seriesHref} from '../src/series/registry';
describe("discussion draft recovery", () => {
  it('gives every chassis a complete diagnostic path for each offered symptom',()=>{
    for(const series of ['e30','e34','e36'] as const)for(const symptom of quickSymptoms){
      const flow=diagnosticFlowsFor(series)[symptom.id],nodes=new Map(flow.map(node=>[node.id,node]));
      expect(nodes.size).toBe(flow.length);
      const visit=(id:string,path:string[]=[]):void=>{
        expect(path).not.toContain(id);const node=nodes.get(id);expect(node).toBeDefined();
        if(!node!.choices.length){expect(node!.outcome?.length).toBeGreaterThan(10);return;}
        for(const choice of node!.choices)visit(choice.next,[...path,id]);
      };
      visit(flow[0].id);
    }
  });
  it('keeps E36 diagnostic sources, repairs and private observation handoffs together',()=>{
    for(const [symptom,flow]of Object.entries(diagnosticFlowsFor('e36'))){
      for(const node of flow){
        expect(node.source).toContain('325is');expect(node.sourceHref).toMatch(/325is|3_series_e36/);
        for(const link of node.links??[]){
          expect(isTechnicalSection(link.href.split(/[/?#]/)[1])).toBe(true);
          expect(seriesHref(link.href,'e36')).toMatch(/^\/e36\//);
          if(link.href.startsWith('/repairs/'))expect(repairTopic(link.href.split('/').at(-1)!,'e36')).toBeDefined();
        }
      }
      const note='Private '+symptom+' observation';
      expect(readDiagnosticHandoff(diagnosticHandoff('e36',symptom,note,[{question:flow[0].question,answer:flow[0].choices[0].label}]),'e36',symptom)?.body).toBe(note);
      expect(diagnosticDiscussionHref('e36',symptom,'cooling')).not.toContain(note);
    }
  });
  it('carries diagnostic notes into the E36 editor without putting them in the address',()=>{
    const note='Temperature rises at idle, then settles while moving.';
    const href=diagnosticDiscussionHref('e36','overheating','cooling');
    expect(href).not.toContain('body=');expect(href).not.toContain('observations=');
    const query=new URL(href,'https://example.invalid').searchParams;
    const recovered=readDiagnosticHandoff(diagnosticHandoff('e36','overheating',note),query.get('series') as 'e36',query.get('symptom')!);
    expect(recovered?.body).toBe(note);
    expect(restoreCommunityDraft({...recovered,diagnostic:'overheating'},'e36')).toMatchObject({body:note,diagnostic:'overheating'});
  });
  it('rejects another chassis, symptom and malformed diagnostic transcript',()=>{
    const draft=diagnosticHandoff('e30','overheating','E30 notes');
    expect(readDiagnosticHandoff(draft,'e36','overheating')).toBeNull();
    expect(readDiagnosticHandoff(draft,'e30','no-start')).toBeNull();
    expect(readDiagnosticHandoff({symptom:'overheating',summary:'Legacy E34 notes'},'e36','overheating')).toBeNull();
    expect(readDiagnosticHandoff({series:'e36',symptom:'overheating',summary:'Keep notes',observations:[{},null,{question:'Heat?',answer:'Yes'}]},'e36','overheating')).toEqual({body:'Keep notes',observations:[{question:'Heat?',answer:'Yes'}]});
  });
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

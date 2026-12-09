import { reportReferenceLabel,reportRecordSections,reportReadiness,reportPhotoSections } from "../supabase/functions/_shared/vehicle-report-format.mjs";
import {
  diagnosticDraftKey,
  restoreDiagnosticDraft,
} from "../src/domain/diagnostic-draft";
import { describe, it, expect } from "vitest";
import { emptyReport } from "../src/reports/types";
import { applyReportAddition } from "../src/reports/staging";
import {
  restoreReportDraft,
  reportInputSchema,
  reportShareUrl,
} from "../src/reports/schema";
const car = "e34e0000-0000-4000-a000-000000000001";
describe('report document structure',()=>{
  it('keeps the selected vehicle and problem photos in their document sections',()=>{
    const photos=[{id:'car',role:'vehicle'},{id:'problem',role:'issue'},{id:'legacy'}];
    const groups=reportPhotoSections(photos);
    expect(groups.vehicle.map(p=>p.id)).toEqual(['car']);
    expect(groups.issue.map(p=>p.id)).toEqual(['problem']);
    expect(groups.supporting.map(p=>p.id)).toEqual(['legacy']);
    expect(photos).toHaveLength(3);
  });
  it('rejects labels for unselected photos and two main vehicle photos',()=>{
    const a='garage:11111111-1111-4111-8111-111111111111',b='scanner:22222222-2222-4222-8222-222222222222';
    const report=emptyReport(car);report.selections.photos=[a,b];report.photo_roles={[a]:'vehicle',[b]:'issue'};
    expect(reportInputSchema.safeParse(report).success).toBe(true);
    expect(reportInputSchema.safeParse({...report,selections:{...report.selections,photos:[]}}).success).toBe(false);
    expect(reportInputSchema.safeParse({...report,photo_roles:{[a]:'vehicle',[b]:'vehicle'}}).success).toBe(false);
    expect(reportInputSchema.safeParse({...report,photo_roles:undefined}).success).toBe(true);
  });

  const records=[{kind:'Planned maintenance',title:'Replace a leaking hose'},
    {kind:'Service',title:'Older oil change',date:'2025-06-01'},
    {kind:'Owner inspection',title:'Leak check',date:'2026-12-01'},
    {kind:'Service',title:'Recent oil change',date:'2026-11-01'}];
  it('separates planned work and puts dated service history in order',()=>{
    const sections=reportRecordSections(records);
    expect(sections.map(s=>s.title)).toEqual(['Service history','Checks and inspections','Planned maintenance']);
    expect(sections[0].records.map(r=>r.title)).toEqual(['Recent oil change','Older oil change']);
    expect(records[0].kind).toBe('Planned maintenance');
    expect(reportRecordSections(records,'diagnostic')[0].title).toBe('Checks and inspections');
  });
  it('allows an incomplete draft but requires a reason when preparing a request',()=>{
    expect(reportInputSchema.safeParse(emptyReport(car,'service-request')).success).toBe(true);
    expect(reportReadiness(emptyReport(car,'service-request'))).toContain('Add a concern');
    const request=emptyReport(car,'service-request');request.concern.requested='Inspect the driveline vibration.';
    expect(reportReadiness(request)).toBeNull();
    expect(reportReadiness(emptyReport(car,'diagnostic'))).toContain('Add the symptom');
    expect(reportReadiness({...emptyReport(car,'diagnostic'),observations:[{value:'  '}]})).toContain('Add the symptom');
    expect(reportReadiness({...emptyReport(car,'diagnostic'),observations:[{label:'Battery',value:'12.6 V'}]})).toBeNull();
    expect(reportReadiness(emptyReport(car))).toBeNull();
  });
});
describe("owner report drafts", () => {
  it("starts with no private disclosures or selected records", () => {
    const r = emptyReport(car);
    expect(r.contact.include).toBe(false);
    expect(r.vin.include).toBe(false);
    expect(r.costs).toBe(false);
    expect(Object.values(r.selections).flat()).toEqual([]);
  });
  it("keeps content with its vehicle and rejects cross-vehicle additions", () => {
    const r = emptyReport(car);
    expect(() =>
      applyReportAddition(r, {
        vehicle: "e34e0000-0000-4000-a000-000000000002",
        notes: "Other car",
      }),
    ).toThrow("another car");
    expect(r.notes).toBe("");
  });
  it("adds workshop references once and keeps suggestions distinguishable", () => {
    const reference = {
      title: "Possible center support",
      href: "/workshop?node=driveshaft",
      verification: "suggestion" as const,
    };
    const r = applyReportAddition(
      applyReportAddition(emptyReport(car), { reference }),
      { reference },
    );
    expect(r.references).toEqual([reference]);
  });
  it("restores only this owner’s matching unexpired draft", () => {
    const value = {
        owner: "one",
        id: "report-one",
        at: Date.now(),
        input: emptyReport(car),
      },
      raw = JSON.stringify(value);
    expect(restoreReportDraft(raw, "one", "report-one")).toEqual(value.input);
    expect(restoreReportDraft(raw, "two", "report-one")).toBeNull();
    expect(restoreReportDraft(raw, "one", "report-two")).toBeNull();
    expect(
      restoreReportDraft(
        JSON.stringify({ ...value, at: Date.now() - 86400001 }),
        "one",
        "report-one",
      ),
    ).toBeNull();
    expect(
      restoreReportDraft(
        raw,
        "one",
        "report-one",
        new Date(Date.now() + 1000).toISOString(),
      ),
    ).toBeNull();
  });
  it("recovers safely from damaged or oversized browser storage", () => {
    expect(restoreReportDraft("{bad", "one", "")).toBeNull();
    expect(restoreReportDraft("x".repeat(130001), "one", "")).toBeNull();
    expect(
      restoreReportDraft(
        JSON.stringify({
          owner: "one",
          id: "",
          at: Date.now(),
          input: { selections: {} },
        }),
        "one",
        "",
      ),
    ).toBeNull();
  });
  it("rejects unsupported fields and unsafe links in restored drafts", () => {
    expect(
      reportInputSchema.safeParse({ ...emptyReport(car), unknown: "private" })
        .success,
    ).toBe(false);
    const r = emptyReport(car);
    r.references = [
      {
        title: "Bad link",
        href: "javascript:alert(1)",
        verification: "reference",
      },
    ];
    expect(reportInputSchema.safeParse(r).success).toBe(false);
  });
  it("uses the same editor shape for every report purpose", () => {
    for (const purpose of [
      "summary",
      "history",
      "condition",
      "service-request",
      "diagnostic",
      "restoration",
      "custom",
    ] as const)
      expect(
        reportInputSchema.safeParse(emptyReport(car, purpose)).success,
      ).toBe(true);
  });
});

describe("diagnostic notes carried into reports", () => {
  it("keeps account, chassis, vehicle and symptom drafts separate", () => {
    const a = diagnosticDraftKey("owner-a", "e34", "525i", "vibration");
    expect(
      new Set([
        a,
        diagnosticDraftKey("owner-b", "e34", "525i", "vibration"),
        diagnosticDraftKey("owner-a", "e30", "325i", "vibration"),
        diagnosticDraftKey("owner-a", "e34", "525i", "cooling"),
      ]).size,
    ).toBe(4);
  });
  it("restores known checks but rejects expired or corrupt observations", () => {
    const ids = new Set(["initial"]),
      now = 100000000;
    const draft = {
      at: now,
      note: "Observed vibration",
      history: [{ id: "initial", answer: "Under acceleration" }],
    };
    expect(restoreDiagnosticDraft(draft, ids, now)).toEqual(draft);
    expect(
      restoreDiagnosticDraft({ ...draft, at: now - 86400001 }, ids, now),
    ).toBeNull();
    expect(
      restoreDiagnosticDraft(
        { ...draft, history: [{ id: "other-car-check", answer: "Yes" }] },
        ids,
        now,
      ),
    ).toBeNull();
    expect(
      restoreDiagnosticDraft({ ...draft, note: "x".repeat(5001) }, ids, now),
    ).toBeNull();
  });
});

it("keeps copied recipient links on the current phone or desktop site", () => {
  const token = "a".repeat(64),
    path = "/reports/share/" + token;
  expect(
    reportShareUrl("https://e34lore.com" + path, "http://192.0.2.10:5173"),
  ).toBe("http://192.0.2.10:5173" + path);
  expect(() =>
    reportShareUrl(
      "https://e34lore.com/reports/shared/" + token,
      "https://e34lore.com",
    ),
  ).toThrow("private link");
});

it("shows an existing BMW number once in a report reference", () => {
  expect(
    reportReferenceLabel({
      title: "Coolant pump · 11 51 7 527 799",
      number: "11517527799",
    }),
  ).toBe("Coolant pump · 11 51 7 527 799");
  expect(
    reportReferenceLabel({ title: "Coolant pump", number: "11517527799" }),
  ).toBe("Coolant pump · 11517527799");
});

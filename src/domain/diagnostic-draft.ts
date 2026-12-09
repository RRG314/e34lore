export type DiagnosticDraft = {
  at: number;
  note: string;
  history: { id: string; answer: string }[];
};
export const diagnosticDraftKey = (
  owner: string,
  series: string,
  reference: string,
  symptom: string,
) => ["e34.diagnostic.draft.v2", owner, series, reference, symptom].join(".");
export function restoreDiagnosticDraft(
  value: unknown,
  allowedIds: ReadonlySet<string>,
  now = Date.now(),
): DiagnosticDraft | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<DiagnosticDraft>;
  if (
    typeof v.at !== "number" ||
    v.at > now ||
    now - v.at > 86400000 ||
    typeof v.note !== "string" ||
    v.note.length > 5000 ||
    !Array.isArray(v.history) ||
    v.history.length > 40 ||
    v.history.some(
      (h) =>
        !h ||
        !allowedIds.has(h.id) ||
        typeof h.answer !== "string" ||
        h.answer.length > 1000,
    )
  )
    return null;
  return v as DiagnosticDraft;
}

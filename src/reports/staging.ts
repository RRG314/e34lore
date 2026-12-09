import { reportPurposes, type ReportInput, type ReportPurpose } from "./types";
type Addition = {
  purpose?: ReportPurpose;
  vehicle?: string;
  reference?: ReportInput["references"][number];
  observations?: ReportInput["observations"];
  notes?: string;
  recipient?: ReportInput["recipient"];
  service?: string;
  journal?: string;
  scan?: string;
};
const key = (owner: string) => "e34.report.additions.v1." + owner;
export function stageReportAddition(owner: string, addition: Addition) {
  sessionStorage.setItem(
    key(owner),
    JSON.stringify({ at: Date.now(), addition }),
  );
}
export function takeReportAddition(owner: string): Addition | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key(owner)) || "null");
    if (
      !value ||
      typeof value.at !== "number" ||
      Date.now() - value.at > 86400000 ||
      Date.now() < value.at ||
      !value.addition ||
      JSON.stringify(value.addition).length > 50000
    )
      return null;
    return value.addition;
  } catch {
    return null;
  }
}
export function clearReportAddition(owner: string) {
  try {
    sessionStorage.removeItem(key(owner));
  } catch {}
}
export function applyReportAddition(
  input: ReportInput,
  addition: Addition,
): ReportInput {
  const result = structuredClone(input);
  if (addition.vehicle && addition.vehicle !== input.vehicle_id) {
    if (input.vehicle_id)
      throw Error(
        "This selection belongs to another car. Choose its report or start a new one.",
      );
    result.vehicle_id = addition.vehicle;
  }
  if (addition.purpose && result.title === reportPurposes[result.purpose]) {
    result.purpose = addition.purpose;
    result.title = reportPurposes[addition.purpose];
  }
  if (
    addition.reference &&
    result.references.length < 30 &&
    !result.references.some(
      (r) =>
        r.href === addition.reference!.href &&
        r.title === addition.reference!.title,
    )
  )
    result.references.push(addition.reference);
  if (addition.observations)
    result.observations = [
      ...result.observations,
      ...addition.observations.filter(
        (n) =>
          !result.observations.some(
            (o) => o.label === n.label && o.value === n.value,
          ),
      ),
    ].slice(0, 50);
  if (addition.notes && !result.notes.includes(addition.notes))
    result.notes = [result.notes, addition.notes]
      .filter(Boolean)
      .join("\n\n")
      .slice(0, 16000);
  if (addition.recipient) result.recipient = addition.recipient;
  for (const [name, id] of [
    ["services", addition.service],
    ["journal", addition.journal],
    ["scans", addition.scan],
  ] as const)
    if (id && !result.selections[name].includes(id))
      result.selections[name].push(id);
  return result;
}

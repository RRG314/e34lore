import { z } from "zod";
import { guideById, guideIds, isGuideId, type GuideId } from "./tasks";
const entry = z
  .object({
    version: z.number().int().min(1).max(99),
    done: z.number().int().min(0).max(65535),
    skipped: z.number().int().min(0).max(65535),
  })
  .strict();
export const guidanceSchema = z
  .object({
    version: z.literal(1),
    enabled: z.boolean(),
    progress: z
      .partialRecord(z.enum(guideIds), entry)
      .refine((p) => Object.keys(p).length <= guideIds.length),
  })
  .strict();
export type GuidanceState = z.infer<typeof guidanceSchema>;
export type ActiveGuide = {
  id: GuideId;
  step: number;
  series: "e30" | "e34" | "e36";
  done: number;
  skipped: number;
  startedAt?: number;
  firstAction?: boolean;
};
export const emptyGuidance = (): GuidanceState => ({
  version: 1,
  enabled: true,
  progress: {},
});
export const guidanceKey = (account: string) =>
  "e34lore.guidance.v1." + (account || "guest");
export function readMenu(account: string) {
  try {
    return sessionStorage.getItem(guidanceKey(account) + ".menu") === "open";
  } catch {
    return false;
  }
}
export function saveMenu(account: string, open: boolean) {
  try {
    if (open) sessionStorage.setItem(guidanceKey(account) + ".menu", "open");
    else sessionStorage.removeItem(guidanceKey(account) + ".menu");
  } catch {}
}
export function normalizeGuidance(raw: unknown): GuidanceState {
  const parsed = guidanceSchema.safeParse(raw);
  if (!parsed.success) return emptyGuidance();
  const next = parsed.data;
  for (const id of guideIds) {
    const p = next.progress[id],
      guide = guideById(id)!;
    if (!p) continue;
    if (p.version !== guide.version) {
      delete next.progress[id];
      continue;
    }
    const mask = (1 << guide.steps.length) - 1;
    p.done &= mask;
    p.skipped &= mask & ~p.done;
  }
  return next;
}
export function readGuidance(account: string): GuidanceState {
  try {
    return normalizeGuidance(
      JSON.parse(localStorage.getItem(guidanceKey(account)) || "null"),
    );
  } catch {
    return emptyGuidance();
  }
}
export function saveGuidance(account: string, state: GuidanceState) {
  try {
    localStorage.setItem(
      guidanceKey(account),
      JSON.stringify(normalizeGuidance(state)),
    );
    return true;
  } catch {
    return false;
  }
}
export function readActive(account: string): ActiveGuide | null {
  try {
    const p = JSON.parse(
      sessionStorage.getItem(guidanceKey(account) + ".active") || "null",
    );
    return isGuideId(p?.id) &&
      Number.isInteger(p.step) &&
      p.step >= 0 &&
      p.step < guideById(p.id)!.steps.length &&
      ["e30", "e34", "e36"].includes(p.series)
      ? {
          id: p.id,
          step: p.step,
          series: p.series,
          startedAt:
            Number.isFinite(p.startedAt) && p.startedAt <= Date.now()
              ? p.startedAt
              : Date.now(),
          firstAction: p.firstAction === true,
          done: Number.isInteger(p.done) ? p.done & 65535 : 0,
          skipped: Number.isInteger(p.skipped) ? p.skipped & 65535 : 0,
        }
      : null;
  } catch {
    return null;
  }
}
export function saveActive(account: string, active: ActiveGuide | null) {
  try {
    if (active)
      sessionStorage.setItem(
        guidanceKey(account) + ".active",
        JSON.stringify(active),
      );
    else sessionStorage.removeItem(guidanceKey(account) + ".active");
  } catch {}
}
export function markStep(
  state: GuidanceState,
  id: GuideId,
  step: number,
  skipped = false,
): GuidanceState {
  const guide = guideById(id)!;
  if (!Number.isInteger(step) || step < 0 || step >= guide.steps.length)
    return state;
  const next = structuredClone(state),
    bit = 1 << step;
  const p = (next.progress[id] ||= {
    version: guide.version,
    done: 0,
    skipped: 0,
  });
  if (skipped && !(p.done & bit)) p.skipped |= bit;
  else if (!skipped) {
    p.done |= bit;
    p.skipped &= ~bit;
  }
  return next;
}
export function mergeGuidance(
  local: GuidanceState,
  remote: GuidanceState,
): GuidanceState {
  const next = normalizeGuidance(local),
    other = normalizeGuidance(remote);
  for (const id of guideIds) {
    const a = next.progress[id],
      b = other.progress[id];
    if (!b) continue;
    next.progress[id] = {
      ...b,
      done: (a?.done || 0) | b.done,
      skipped: ((a?.skipped || 0) | b.skipped) & ~((a?.done || 0) | b.done),
    };
  }
  return next;
}
export function guideComplete(state: GuidanceState, id: GuideId) {
  return state.progress[id]?.done === (1 << guideById(id)!.steps.length) - 1;
}

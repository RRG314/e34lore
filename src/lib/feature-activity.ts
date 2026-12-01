export const featureActivityEvent = "e34-feature-activity";
export type FeatureActivity = { name: string; target: string; value?: number };

/** Local interaction signals shared by optional guides and driver discovery. */
export function featureActivity(name: string, target = "", value?: number) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<FeatureActivity>(featureActivityEvent, {
      detail: {
        name,
        target: target.slice(0, 120),
        ...(Number.isFinite(value) ? { value } : {}),
      },
    }),
  );
}

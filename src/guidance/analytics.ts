import { countPublicActivity } from "../analytics/activity";
import { track } from "../analytics/client";
import type { Series } from "../series/registry";
import type { GuideId } from "./tasks";
export function guidanceMetric(
  action:
    | "first_action"
    | "start"
    | "action"
    | "review"
    | "skip"
    | "close"
    | "end"
    | "finish",
  guide: GuideId,
  series: Series,
  step = 0,
  elapsed = 0,
) {
  track(
    ("guidance_" + action) as Parameters<typeof track>[0],
    "/help",
    {
      target: "guide:" + guide,
      results: Math.min(16, Math.max(0, step)),
      value: Math.min(300000, Math.max(0, Math.round(elapsed))),
    },
    series,
  );
  if (action === "first_action")
    countPublicActivity(
      "guidance_first_" +
        (elapsed <= 15000
          ? "15s"
          : elapsed <= 60000
            ? "60s"
            : elapsed <= 180000
              ? "180s"
              : "slow"),
      series,
    );
}

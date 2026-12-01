import backend, { demoBackend } from "../lib/backend";

export const publicActivityLabels: Readonly<Record<string, string>> = {
  guidance_first_action: "First useful action after opening a guide",
  guidance_first_15s: "First guided action within 15 seconds",
  guidance_first_60s: "First guided action within one minute",
  guidance_first_180s: "First guided action within three minutes",
  guidance_first_slow: "First guided action after three minutes",
  guidance_start: "Started a task guide",
  guidance_action: "Performed a guided feature action",
  guidance_review: "Reviewed a guide instruction",
  guidance_skip: "Skipped a guide step",
  guidance_close: "Closed a guide",
  guidance_end: "Ended a guide with skipped steps",
  guidance_finish: "Finished a guide without skipping",
  driving_open: "Opened miniature driving",
  driving_guest: "Drove as a guest",
  driving_member: "Drove as a member",
  driving_tune: "Changed a miniature setup",
  page_view: "Opened a public page",
  scanner_open: "Opened Part Scanner",
  scanner_capture: "Added a scanner photo",
  scanner_result: "Reached scanner results",
  scanner_confirm: "Saved a scanner result",
  component_select: "Selected a 3D component or catalog part",
  assembly_view: "Opened an assembly or diagram",
  explode: "Used exploded view",
  search: "Ran a site search",
  search_result: "Opened a search result",
  guide_step: "Checked a repair step",
  diagnostic_complete: "Finished a diagnostic flow",
};

const counted = new Set<string>();

/** One increment per action and document, without sending an identity or page URL. */
export function countPublicActivity(action: string, selectedSeries?: string) {
  if (demoBackend || typeof window === "undefined" || location.hostname !== "e34lore.com" || !location.pathname ||
      navigator.webdriver || !Object.hasOwn(publicActivityLabels, action)) return;
  const path = location.pathname.replace(/\/$/, "") || "/";
  const prefix = path.match(/^\/(e(?:30|34|36))(?=\/|$)/)?.[1];
  const series = selectedSeries && ["e30", "e34", "e36"].includes(selectedSeries) ? selectedSeries : prefix || "e34";
  const page = prefix ? path.slice(4) || "/" : path;
  const guidance = action.startsWith("guidance_");
  if (!guidance && !/^(?:\/|\/(?:vehicles|library|roadmap|help|scanner|workshop|quick-reference(?:\/[a-z0-9-]+)?|parts(?:\/(?:catalog|reference|interchange))?|search|diagnostics|electrical|manual(?:\/[a-z0-9-]+)?|encyclopedia|resources|app|community(?:\/(?:topics|garages|specialists|threads|cars|issues|policies)\/?(?:[a-z0-9-]+)?)?|(?:guides|repairs|models|articles)(?:\/[a-z0-9-]+)?))$/.test(page)) return;
  const parameters = new URLSearchParams(location.search);
  if (!guidance && (["configuration_revision", "scan", "vehicle", "progress_vehicle"].some((key) => parameters.has(key)) || parameters.get("mode") === "build")) return;
  if (action.startsWith("scanner_") && page !== "/scanner") return;
  const key = series + ":" + action;
  if (counted.has(key)) return;
  counted.add(key);
  void fetch(backend.url + "/rest/v1/rpc/record_usage", {
    method: "POST",
    headers: { apikey: backend.publishableKey, "Content-Type": "application/json" },
    body: JSON.stringify({ area_name: key }),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
  }).catch(() => {});
}

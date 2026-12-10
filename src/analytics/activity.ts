import backend, { demoBackend } from "../lib/backend";
import {activityPage} from './routes';
import {shareActivityLabels} from '../domain/sharing';

export const publicActivityLabels: Readonly<Record<string, string>> = {
  ...shareActivityLabels,
  community_editor_open: 'Opened the discussion editor',
  community_draft_started: 'Started writing a discussion',
  community_auth_required: 'Needed sign-in before posting',
  community_validation_error: 'Post needs more information',
  community_publish_attempt: 'Submitted a discussion',
  community_publish_success: 'Published a discussion',
  community_publish_error: 'Discussion publication failed',
  community_reply_attempt: 'Submitted a reply',
  community_reply_success: 'Published a reply',
  community_reply_error: 'Reply publication failed',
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
  page_view: "Opened a page",
  scanner_reject: "Rejected scanner candidates",
  scanner_error: "Scanner failure",
  model_loaded: "Loaded a 3D model",
  model_error: "3D model failure",
  render_error: "3D rendering failure",
  api_error: "Request failure",
  asset_error: "Page asset failure",
  js_error: "Page script failure",
  link_open: "Opened a reference link",
  isolate: "Isolated a component",
  search_empty: "Search returned no results",
  guide_save: "Saved repair progress",
  build_save: "Saved a build",
  account_signup: "Submitted a signup",
  account_signin: "Signed in",
  account_error: "Account request failure",
  garage_save: "Saved a car",
  photo_save: "Saved a Garage photo",
  engagement: "Spent 15 seconds on a page",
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

const counted = new Map<string, number>();
const countedOnce = new Set<string>();
let view = '';
let visit = 0;

export function beginActivityView(href?: string) {
  if (typeof location === 'undefined') return visit;
  const address = href || location.href || location.pathname + location.search;
  const next = activityPage(address, location.origin);
  const key = JSON.stringify([new URL(address,location.origin).pathname,next]);
  // React effect replay is the same view. Returning to a route later is a new view.
  if (!key || view === key) return visit;
  view = key; counted.clear(); countedOnce.clear();
  return ++visit;
}

/** Anonymous daily counts. Actions are rate limited locally; there is no stored browser identifier. */
export function countPublicActivity(action: string, selectedSeries?: string) {
  if (demoBackend || typeof window === "undefined" || location.hostname !== "e34lore.com" || !location.pathname ||
      navigator.webdriver || !Object.hasOwn(publicActivityLabels, action)) return;
  const page = activityPage(location.href || location.pathname + location.search, location.origin);
  if (!page) return;
  if (selectedSeries && ['e30','e34','e36'].includes(selectedSeries)) page.series = selectedSeries;
  const key = JSON.stringify(page) + ':' + action;
  const now = Date.now();
  const once = action === 'page_view' || action === 'engagement' || action === 'scanner_open' || action.startsWith('share_arrival_');
  const last = counted.get(key);
  if (once ? countedOnce.has(key) : last !== undefined && now - last < 1000) return;
  if (once) countedOnce.add(key);
  counted.set(key, now);
  if (counted.size > 100) counted.delete(counted.keys().next().value!);
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const installed = typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches;
  void fetch(backend.url + "/rest/v1/rpc/record_site_activity", {
    method: "POST",
    headers: { apikey: backend.publishableKey, "Content-Type": "application/json" },
    body: JSON.stringify({ resource_name: page.resource, chassis: page.series, view_mode: page.mode,
      device_kind: mobile ? 'mobile' : 'desktop', app_kind: installed ? 'installed' : 'browser', action_name: action }),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
  }).catch(() => {});
}

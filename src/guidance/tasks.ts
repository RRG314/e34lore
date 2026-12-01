import { seriesDefinitions, seriesHref, type Series } from "../series/registry";
import type { FeatureActivity } from "../lib/feature-activity";

export const guideIds = [
  "workshop",
  "catalog",
  "repair",
  "scanner",
  "build",
  "maintenance",
  "diagnostics",
  "community",
  "first-drive",
  "drive-explore",
] as const;
export type GuideId = (typeof guideIds)[number];
export type GuideStep = {
  title: string;
  text: string;
  target?: string;
  fallbackTarget?: string;
  events?: string[];
  min?: number;
  prefix?: string;
  read?: boolean;
};
export type Guide = {
  id: GuideId;
  version: number;
  title: string;
  description: string;
  steps: GuideStep[];
};
export const guides: Guide[] = [
  {
    id: "workshop",
    version: 1,
    title: "Explore the car",
    description: "Find a part in the model and open its reference.",
    steps: [
      {
        title: "Choose a view",
        text: "Choose a viewpoint, or drag the car to rotate it. Move shifts the point you look around; Fit view brings the car back.",
        target: "model-camera",
        events: ["camera_move", "camera_preset"],
      },
      {
        title: "Separate the parts",
        text: "Move Exploded view a little to the right. The arrow keys work when the slider is focused.",
        target: "model-explode",
        events: ["explode"],
        min: 0.05,
      },
      {
        title: "Select a component",
        text: "Click a part, or use Find a part or BMW number. The parts list is an alternative to picking in 3D.",
        target: "model-search",
        events: ["component_select"],
      },
      {
        title: "Open its information",
        text: "Use Part details for catalog evidence, location and repair references. Coverage depends on the selected component.",
        target: "model-details",
        events: ["part_details"],
      },
    ],
  },
  {
    id: "catalog",
    version: 1,
    title: "Find a BMW part number",
    description: "Search the catalog and check the source conditions.",
    steps: [
      {
        title: "Search the catalog",
        text: "Choose a Catalog vehicle if search is unavailable. Then enter a BMW number or a name such as water pump. The source’s year and equipment conditions still need checking.",
        target: "catalog-search",
        fallbackTarget: "catalog-vehicle",
        events: ["catalog_search"],
      },
      {
        title: "Open a result",
        text: "Choose a result to see its drawing position and BMW number.",
        target: "catalog-results",
        events: ["component_select"],
        prefix: "part:",
      },
      {
        title: "Check the conditions",
        text: "Read the catalog vehicle, production dates and equipment notes. A matching drawing does not establish fitment. Unknown evidence remains unknown.",
        target: "catalog-details",
        read: true,
      },
    ],
  },
  {
    id: "repair",
    version: 1,
    title: "Follow a repair",
    description: "Find the job, access parts and factory procedure.",
    steps: [
      {
        title: "Choose a supported job",
        text: "Select a job from the repair list. The illustrated jobs are separate from topics that only have a manual reference.",
        target: "repair-jobs",
        events: ["repair_job"],
      },
      {
        title: "Read before starting",
        text: "Check the selected reference, required tools, safety information and what needs to come off first. Use the linked manual for the actual car.",
        target: "repair-preparation",
        read: true,
      },
      {
        title: "Try a removal step",
        text: "Use the next removal step to separate the modeled parts. This changes the reference model, not a service record.",
        target: "repair-sequence",
        events: ["repair_step", "guide_step"],
      },
      {
        title: "Refit and check the source",
        text: "Refit runs the sequence back in order. Keep the manual page and verified torque values with the job; missing specifications are not inferred.",
        target: "repair-sequence",
        read: true,
      },
    ],
  },
  {
    id: "scanner",
    version: 1,
    title: "Identify a loose part",
    description: "Use a photo, compare candidates and find the next reference.",
    steps: [
      {
        title: "Choose one part photo",
        text: "Choose a photo or use the sample. If a photo is already shown, Scan this part uses it. Extra angles must show the same part. The camera opens only when requested.",
        target: "scanner-photo",
        events: ["scanner_capture", "scanner_use_photo"],
      },
      {
        title: "Run the comparison",
        text: "Choose Scan this part. The first comparison downloads recognition files; you can cancel and use a name or number instead.",
        target: "scanner-run",
        events: ["scanner_result", "scanner_reject"],
      },
      {
        title: "Compare the features",
        text: "A suggestion is a component family, not a verified OEM identity. Compare its shape and markings before opening a catalog candidate.",
        target: "scanner-results",
        read: true,
      },
      {
        title: "Keep your own result",
        text: "Your own photos can be saved privately to a car after signing in. Sharing for the reference library is a separate choice. Sample photos cannot be saved as owner photos.",
        target: "scanner-save",
        read: true,
      },
    ],
  },
  {
    id: "build",
    version: 1,
    title: "Try an appearance",
    description: "Preview supported paint and wheels before saving a build.",
    steps: [
      {
        title: "Change the preview",
        text: "Try a paint reference or another supported appearance control. This preview stays on this device and does not edit an installed car.",
        target: "build-appearance",
        events: ["build_customize"],
      },
      {
        title: "Inspect the result",
        text: "Rotate the car or choose a viewpoint to check the change. Appearance previews do not confirm mechanical fitment.",
        target: "model-camera",
        events: ["camera_move", "camera_preset"],
      },
      {
        title: "Save only when you want to",
        text: "Use Save as a build to keep a private plan with your account. You can reset or leave the preview without creating a record.",
        target: "build-save",
        read: true,
      },
    ],
  },
  {
    id: "maintenance",
    version: 1,
    title: "Keep service records",
    description:
      "Find schedules, history and reminder settings for your own car.",
    steps: [
      {
        title: "Choose your car",
        text: "Select a car in My Garage. If you have not added one, use Add a car with your own details. This guide will not create a vehicle or sample service entry.",
        target: "maintenance-vehicle",
        events: ["maintenance_vehicle"],
        read: true,
      },
      {
        title: "Find schedule and history",
        text: "Schedule holds upcoming work. History records completed work with the actual date and mileage. Inspections and Expenses have their own tabs.",
        target: "maintenance-tabs",
        events: ["maintenance_tab"],
      },
      {
        title: "Choose notifications",
        text: "Settings contains reminder preferences and push-device access. Allow notifications only on devices where you want them. Delivery depends on the configured service and device support.",
        target: "maintenance-tabs",
        read: true,
      },
    ],
  },
  {
    id: "diagnostics",
    version: 1,
    title: "Investigate a symptom",
    description: "Record observations and find the next inspection.",
    steps: [
      {
        title: "Choose a symptom",
        text: "Start with the symptom you can observe. Cooling has a sourced triage flow; other branches help organize observations.",
        target: "diagnostic-symptoms",
        read: true,
      },
      {
        title: "Answer from the car",
        text: "Choose the answer that matches what you observed. Follow any stop-driving warning before continuing.",
        target: "diagnostic-answers",
        events: ["diagnostic_step"],
      },
      {
        title: "Reach the next inspection",
        text: "Continue to the result and read its source or inspection links. A result is guidance for further checks, not a confirmed fault.",
        target: "diagnostic-answers",
        events: ["diagnostic_complete"],
      },
    ],
  },
  {
    id: "community",
    version: 1,
    title: "Join a discussion",
    description: "Find the right board and prepare a useful post.",
    steps: [
      {
        title: "Look for an existing discussion",
        text: "Search by symptom or part, and choose the relevant chassis and board. You can read without posting.",
        target: "community-search",
        events: ["community_search"],
        read: true,
      },
      {
        title: "Prepare a draft",
        text: "Start a discussion or open a reply. Include the car, observed symptoms and checks already done. Writing here does not publish anything.",
        target: "community-compose",
        events: ["community_draft"],
      },
      {
        title: "Review before publishing",
        text: "Check the title, photos and personal details before you use the page’s Publish or Reply button. My Garage stays private unless you choose to share something.",
        target: "community-compose",
        read: true,
      },
    ],
  },
  {
    id: "first-drive",
    version: 1,
    title: "First Drive",
    description: "Learn the real driving controls without leaving the site.",
    steps: [
      {
        title: "Press Play",
        text: "Press Play at the top left. Use Settings to change input if needed. Page travel pauses during this lesson; Park lets you use the page normally.",
        target: "drive-start",
        events: ["drive_start"],
      },
      {
        title: "Move the car",
        text: "Accelerate briefly. You can still park and use the page normally.",
        target: "drive-pedals",
        events: ["drive_move"],
      },
      {
        title: "Turn both ways",
        text: "Steer left and right as you move. Low-speed turns are tighter; reduce the throttle on a small screen.",
        target: "drive-steer",
        events: ["drive_steer"],
      },
      {
        title: "Brake and reverse",
        text: "Brake to slow down, then keep holding Reverse to back up. Steering remains relative to the car.",
        target: "drive-pedals",
        events: ["drive_reverse"],
      },
      {
        title: "Try the handbrake",
        text: "Use the handbrake while turning under power for a slide. Release it to regain grip. There is no separate drift button.",
        target: "drive-pedals",
        events: ["drive_handbrake"],
      },
      {
        title: "Park",
        text: "Use Park or Escape. A click into the page, hidden tab or lost focus also parks the car and releases held inputs.",
        target: "drive-start",
        events: ["drive_park"],
      },
    ],
  },
  {
    id: "drive-explore",
    version: 1,
    title: "Explore with the miniature",
    description: "Learn views, panels, page travel and optional setups.",
    steps: [
      {
        title: "Choose a view",
        text: "In Driving settings, choose Paper, 3D overhead or the fixed 3D camera. Paper is the lightest option.",
        target: "drive-view",
        fallbackTarget: "drive-settings",
        events: ["drive_view"],
      },
      {
        title: "Open a panel",
        text: "While parked, use Open panels & inspect. The available doors and panels belong to the actual selected reference.",
        target: "drive-panels",
        fallbackTarget: "drive-settings",
        events: ["drive_panel"],
      },
      {
        title: "Drive between sections",
        text: "Enable Switch pages with the car, press Play and cross a side edge. Home and Roadmap are the two ends. Up/down scrolling has its own setting.",
        target: "drive-travel",
        fallbackTarget: "drive-settings",
        events: ["drive_page"],
      },
      {
        title: "Setups and collection",
        text: "Driver progress contains available setups and collected objects. Ordinary driving and browsing use the existing rewards; finishing this guide grants no extra currency.",
        target: "drive-progress",
        fallbackTarget: "drive-settings",
        read: true,
      },
      {
        title: "Repair or hide the miniature",
        text: "Repair restores simulated cosmetic damage. Hide removes the miniature and leaves the small Drive button. Neither action changes your real car or Garage records.",
        target: "drive-hide",
        events: ["drive_hide", "drive_repair"],
      },
    ],
  },
];
export const guideById = (id: string) => guides.find((g) => g.id === id);
export const isGuideId = (id: unknown): id is GuideId =>
  typeof id === "string" && (guideIds as readonly string[]).includes(id);
export function stepMatches(step: GuideStep, event: FeatureActivity) {
  return (
    !!step.events?.includes(event.name) &&
    (!step.prefix || event.target.startsWith(step.prefix)) &&
    (step.min === undefined ||
      (typeof event.value === "number" && event.value >= step.min))
  );
}
export function guideHref(id: GuideId, series: Series) {
  const reference = seriesDefinitions[series].reference;
  const paths: Record<GuideId, string> = {
    workshop: "/workshop?mode=explore&reference=" + reference,
    catalog: "/parts/catalog",
    repair: "/workshop?mode=repair&reference=" + reference,
    scanner: "/scanner",
    build: "/workshop?mode=build&preview=1&reference=" + reference,
    maintenance: "/garage/maintenance?tab=overview",
    diagnostics: "/diagnostics",
    community: "/community?series=" + series,
    "first-drive": "/?driving=1",
    "drive-explore": "/?driving=1",
  };
  return seriesHref(paths[id], series);
}
export function guideFits(id: GuideId, href: string) {
  const url = new URL(href, "https://e34lore.com");
  const path = url.pathname.replace(/^\/e(?:30|34|36)(?=\/|$)/, "") || "/";
  if (id.startsWith("drive-") || id === "first-drive")
    return !/^\/(?:scanner|account|manage|checkout)/.test(path);
  if (id === "workshop")
    return path === "/workshop" && url.searchParams.get("mode") === "explore";
  if (id === "build")
    return (
      path === "/workshop" &&
      url.searchParams.get("mode") === "build" &&
      url.searchParams.get("preview") === "1" &&
      !url.searchParams.has("project")
    );
  if (id === "repair")
    return path === "/workshop" && url.searchParams.get("mode") === "repair";
  if (id === "catalog") return path === "/parts/catalog";
  if (id === "maintenance")
    return path.startsWith("/garage/maintenance") || path === "/garage";
  if (id === "community")
    return (
      path === "/community" ||
      path === "/community/new" ||
      /^\/community\/[0-9a-f-]{36}$/.test(path)
    );
  return path === "/" + id;
}

import { z } from "zod";
import { trackPagesSchema } from './track-world';
import {drivingStorageKey} from './access';
export const perspectives = ["paper", "overhead", "perspective"] as const;
export const obstacleKinds = [
  "cone",
  "barrier",
  "barrel",
  "tires",
  "gate",
  "ramp",
  "cabinet",
] as const;
export const drivingPreferences = z
  .object({
    version: z.literal(1).default(1),
    enabled: z.boolean().default(false),
    follow: z.enum(["technical", "section", "garage"]).default("technical"),
    garageId: z.string().uuid().nullable().default(null),
    buildId: z.string().uuid().nullable().default(null),
    perspective: z.enum(perspectives).default("paper"),
    scale: z.number().min(0.7).max(1.4).default(1),
    quality: z.enum(["low", "balanced"]).default("balanced"),
    effects: z.boolean().default(true),
    damage: z.boolean().default(true),
    audio: z.boolean().default(false),
    volume: z.number().min(0).max(0.6).default(0.18),
    assist: z.boolean().default(true),
    edgeScroll: z.boolean().default(true),
    pageTravel: z.boolean().default(true),
    track: z.enum(["none", "oval", "circuit"]).default("none"),
    tracks: trackPagesSchema.optional(),
    reducedMotion: z.boolean().default(false),
    controls: z.enum(["both", "arrows", "wasd"]).default("both"),
    input: z.enum(["keys", "touch", "tilt", "gamepad"]).default("keys"),
    surface: z.enum(["asphalt", "wet", "gravel"]).default("asphalt"),
    showAchievements: z.boolean().default(true),
    parked: z
      .object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
        yaw: z
          .number()
          .min(-Math.PI)
          .max(Math.PI)
          .default(-Math.PI / 2),
      })
      .default({ x: 0.12, y: 0.75, yaw: -Math.PI / 2 }),
    layout: z
      .array(
        z
          .object({
            id: z
              .string()
              .regex(/^[a-zA-Z0-9-]{1,50}$/)
              .refine((id) => !id.startsWith("course-")),
            kind: z.enum(obstacleKinds),
            x: z.number().min(0).max(1),
            y: z.number().min(0).max(1),
            angle: z.number().min(-Math.PI).max(Math.PI),
          })
          .strict(),
      )
      .max(16)
      .refine((rows) => new Set(rows.map((row) => row.id)).size === rows.length)
      .default([]),
  })
  .strict();
export type DrivingPreferences = z.infer<typeof drivingPreferences>;
export const defaultPreferences = () => drivingPreferences.parse({});
export function storageKey(user: string) {
  return drivingStorageKey(user);
}
export function readPreferences(user: string): DrivingPreferences {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey(user)) || localStorage.getItem('e34lore.driving.v1.'+(user||'guest')) || "null");
    const p = drivingPreferences.parse(raw);
    return { ...p, audio: false };
  } catch {
    const p = defaultPreferences();
    if (typeof window !== "undefined") {
      p.reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (window.matchMedia("(pointer: coarse)").matches) p.input = "touch";
    }
    return p;
  }
}
export function writePreferences(user: string, prefs: DrivingPreferences) {
  try {
    localStorage.setItem(
      storageKey(user),
      JSON.stringify(drivingPreferences.parse(prefs)),
    );
    return true;
  } catch {
    return false;
  }
}
export function typingTarget(target: EventTarget | null) {
  return (
    target instanceof Element &&
    !!target.closest(
      'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="combobox"],[role="slider"],dialog,[role="dialog"]',
    )
  );
}
const challengeSchema = z
  .record(
    z.string().max(100),
    z
      .object({
        bestDrift: z.number().min(0).max(10000000),
        cleanDistance: z.number().min(0).max(10000000),
        parking: z.number().int().min(0).max(10000),
      })
      .strict(),
  )
  .refine((rows) => Object.keys(rows).length <= 20);
export function readChallenges(user: string) {
  try {
    return challengeSchema.parse(
      JSON.parse(
        localStorage.getItem(
          "e34lore.driving.challenges.v1." + (user || "guest"),
        ) || "{}",
      ),
    );
  } catch {
    return {};
  }
}
export function saveChallenge(
  user: string,
  reference: string,
  result: { bestDrift: number; cleanDistance: number; parking: number },
) {
  try {
    const rows = readChallenges(user),
      old = rows[reference];
    rows[reference] = {
      bestDrift: Math.min(
        10000000,
        Math.max(old?.bestDrift || 0, result.bestDrift),
      ),
      cleanDistance: Math.min(
        10000000,
        Math.max(old?.cleanDistance || 0, result.cleanDistance),
      ),
      parking: Math.min(10000, Math.max(old?.parking || 0, result.parking)),
    };
    localStorage.setItem(
      "e34lore.driving.challenges.v1." + (user || "guest"),
      JSON.stringify(challengeSchema.parse(rows)),
    );
  } catch {
    /* Driving works without browser storage. */
  }
}

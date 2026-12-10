import type { HeroVehicleIdentity } from "../hero/showcases";
import { z } from "zod";
import { publicHttpsUrl, csvCell } from "../domain/affiliates";
export const recognitionSlots = [
  "home",
  "footer",
  "profile",
  "build",
  "featured",
  "technical",
  "directory",
] as const;
export type RecognitionSlotName = (typeof recognitionSlots)[number];
export const recognitionEvents = [
  "impression",
  "click",
  "profile_view",
  "website_click",
  "appointment_click",
  "phone_click",
  "build_view",
  "model_open",
  "share",
] as const;
export type RecognitionEvent = (typeof recognitionEvents)[number];
const businessPhoto = z.object({
  url: z
    .string()
    .max(600)
    .refine(
      (value) =>
        !!publicHttpsUrl(value) &&
        !new URL(value).search &&
        /\.(jpe?g|png|webp)$/i.test(new URL(value).pathname),
    ),
  credit: z.string().min(1).max(180),
  source: z.string().max(600).refine(publicHttpsUrl),
  caption: z.string().max(120).default(''),
  model_reference: z.enum(['custom-e92-335i','2002-turbo']).nullable().default(null),
});
export const recognitionSchema = z.object({
  id: z.string().uuid(),
  sponsor_id: z.string().uuid(),
  name: z.string().max(160),
  website_url: z.string().refine(publicHttpsUrl),
  logo_url: z.string().refine(publicHttpsUrl).nullable(),
  public_description: z.string().max(1200),
  business_slug: z.string().regex(/^[a-z0-9-]*$/),
  designation: z.enum(["sponsor", "founding"]),
  founding_since: z.string().nullable(),
  title: z.string().max(160),
  body: z.string().max(500),
  ends_at: z.string(),
  slot: z.enum(recognitionSlots),
  photos: z.array(businessPhoto).max(12).default([]),
  public_links: z.object({
    phone: z
      .string()
      .regex(/^\+?[0-9 ()-]{7,30}$/)
      .optional(),
    appointment: z.string().refine(publicHttpsUrl).optional(),
    facebook: z.string().refine(publicHttpsUrl).optional(),
    instagram: z.string().refine(publicHttpsUrl).optional(),
    builds: z.string().refine(publicHttpsUrl).optional(),
    hero_references: z
      .array(z.string().regex(/^e(30|34|36)-[a-z0-9-]{1,140}$/))
      .max(30)
      .optional(),
    featured: z
      .array(z.enum(["custom-e92-335i", "2002-turbo"]))
      .max(10)
      .optional(),
  }),
});
export type Recognition = z.infer<typeof recognitionSchema>;
export function recognitionMatchesBuild(
  card: Recognition,
  slug: string | null,
) {
  return (
    !!slug && !!card.public_links.featured?.some((build) => build === slug)
  );
}
export function recognitionMatchesHero(
  card: Recognition,
  vehicle: HeroVehicleIdentity | null,
) {
  if (!vehicle) return false;
  return vehicle.kind === "featured"
    ? recognitionMatchesBuild(card, vehicle.id)
    : !!card.public_links.hero_references?.includes(vehicle.id);
}
export function recognitionBuildPhotos(
  cards: readonly Recognition[],
  slug: string,
  source: string,
) {
  const seen = new Set<string>();
  return cards
    .filter((card) => recognitionMatchesBuild(card, slug))
    .flatMap((card) =>
      card.photos
        .filter((photo) => photo.model_reference
          ? photo.model_reference === slug
          : photo.source === source && new URL(source).pathname !== '/')
        .map((photo) => ({
          src: photo.url,
          alt: photo.caption || "Vehicle at " + card.name,
          credit: photo.credit,
          source: photo.source,
        })),
    )
    .filter((photo) => {
      if (seen.has(photo.src)) return false;
      seen.add(photo.src);
      return true;
    });
}
export function recognitionContext(page: string, series: string, mode = "") {
  if (!["e30", "e34", "e36"].includes(series) || /[?#]/.test(page)) return null;
  const route = page.replace(/^\/e(?:30|34|36)(?=\/|$)/, "") || "/";
  if (
    !/^\/(?:$|sponsors$|community(?:\/specialists(?:\/(?!submissions(?:\/|$))[a-z0-9-]+)?|\/cars(?:\/demo\/(?:custom-e92-335i|2002-turbo))?|\/topics(?:\/[a-z0-9-]+)?|\/policies|\/[0-9a-f-]{36})?$|(?:quick-reference|electrical|manual|roadmap|help|resources|library)$|workshop$|(?:repairs|guides|articles|encyclopedia|parts)(?:\/[a-z0-9_-]+){0,2}\/?$)/.test(
      route,
    )
  )
    return null;
  const systems: string[] = [];
  for (const [system, pattern] of Object.entries({
    engine: /engine|turbo|fuel|ignition|timing/,
    cooling: /cooling|water-pump|thermostat|radiator/,
    brakes: /brake/,
    suspension: /suspension|steering|strut|bearing|hub/,
    drivetrain: /clutch|gearbox|transmission|driveshaft|differential/,
    climate: /heater|blower|hvac/,
    body: /body|trim|roof/,
  }))
    if (pattern.test(route)) systems.push(system);
  if (route === "/workshop" && mode === "build")
    systems.push("engine", "drivetrain", "suspension");
  return { page, series, systems };
}
export function recognitionRows(
  campaigns: { id: string; title: string }[],
  daily: {
    campaign_id: string;
    day: string;
    recognition_metrics?: Record<string, number>;
  }[],
  from: string,
  through: string,
) {
  return daily
    .filter(
      (d) =>
        campaigns.some((c) => c.id === d.campaign_id) &&
        (!from || d.day >= from) &&
        (!through || d.day <= through),
    )
    .flatMap((d) =>
      Object.entries(d.recognition_metrics || {}).map(([key, count]) => ({
        day: d.day,
        campaign: campaigns.find((c) => c.id === d.campaign_id)!.title,
        placement: key.split(":")[0],
        event: key.split(":")[1],
        count: Number(count),
      })),
    );
}
export function recognitionCsv(rows: ReturnType<typeof recognitionRows>) {
  return [
    ["Date (UTC)", "Campaign", "Placement", "Activity", "Count"],
    ...rows.map((r) => [r.day, r.campaign, r.placement, r.event, r.count]),
  ]
    .map((r) => r.map(csvCell).join(","))
    .join("\r\n");
}

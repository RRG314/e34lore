import { z } from "zod";
import { csvCell, publicHttpsUrl } from "../domain/affiliates";
export type SponsorContext = {
  kind: "parts" | "repairs";
  series: "e30" | "e34" | "e36";
  part_id?: string;
  repair_id?: string;
  systems: string[];
};
export const sponsorCardSchema = z.object({
  id: z.string().uuid(),
  title: z.string().max(160),
  body: z.string().max(500),
  destination_url: z.string().refine(publicHttpsUrl),
  ends_at: z.string().datetime({ offset: true }),
  sponsor: z.string().max(160),
  business_slug: z.string().max(160),
});
export type SponsorCardData = z.infer<typeof sponsorCardSchema>;
export function sponsorshipUtc(value: string) {
  return new Date(value).toISOString();
}
export function sponsorshipReferencePath(path: string) {
  return /^\/(?:e(?:30|34|36)\/)?(?:parts(?:\/(?:catalog|reference))?|(?:repairs|guides)\/[a-z0-9_-]+)\/?$/.test(
    path,
  );
}
export function sponsorshipError(message: string) {
  return /jwt|no suitable key|invalid.*token|session.*expired/i.test(message)
    ? "Your session has expired. Sign out and sign in again."
    : message;
}
export function newSponsorToken() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes].map((n) => n.toString(16).padStart(2, "0")).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}
export function catalogSponsorSystem(
  category: string | undefined,
  detail = "",
) {
  const label = category?.toLowerCase() || "";
  const named: Record<string, RegExp> = {
    cooling: /radiator|cooling/,
    drivetrain: /transmission|gearbox|gearshift|clutch|drive shaft|driveshaft/,
    suspension: /axle|steering|suspension|wheels/,
    brakes: /brake/,
    climate: /heater|air condition|heating/,
    electrical: /electrical|lighting|instruments|audio/,
    body: /bodywork|body |trim|seats|roof|doors/,
    engine: /^engine$|engine electrical|fuel|exhaust/,
  };
  const matches = Object.entries(named)
    .filter(([, pattern]) => pattern.test(label))
    .map(([id]) => id);
  if (
    /water\s*pump|coolant|cooling|thermostat|radiator/i.test(detail) &&
    !matches.includes("cooling")
  )
    matches.push("cooling");
  if (matches.length) return matches;
  const group = category?.match(/\d{2}/)?.[0];
  if (!group) return [];
  const groups: Record<string, string[]> = {
    engine: ["11", "12", "13", "16", "18"],
    cooling: ["17"],
    drivetrain: ["21", "22", "23", "24", "25", "26"],
    suspension: ["31", "32", "33", "35", "36"],
    brakes: ["34"],
    body: ["41", "46", "51", "52", "54"],
    electrical: ["61", "62", "63", "65"],
    climate: ["64"],
  };
  return Object.entries(groups)
    .filter(([, ids]) => ids.includes(group))
    .map(([id]) => id);
}
export type CampaignTotal = {
  campaign_id: string;
  day: string;
  impressions: number;
  clicks: number;
};
export function campaignTotals(
  rows: CampaignTotal[],
  campaign: string,
  from: string,
  through: string,
) {
  return rows
    .filter(
      (r) =>
        r.campaign_id === campaign &&
        (!from || r.day >= from) &&
        (!through || r.day <= through),
    )
    .reduce(
      (sum, r) => ({
        impressions: sum.impressions + Number(r.impressions),
        clicks: sum.clicks + Number(r.clicks),
      }),
      { impressions: 0, clicks: 0 },
    );
}
export function campaignCsv(
  campaigns: { id: string; title: string }[],
  rows: CampaignTotal[],
  from: string,
  through: string,
) {
  const selected = rows.filter(
    (r) =>
      campaigns.some((c) => c.id === r.campaign_id) &&
      (!from || r.day >= from) &&
      (!through || r.day <= through),
  );
  return [
    ["Date (UTC)", "Campaign", "Visible impressions", "Outbound clicks"],
    ...selected.map((r) => [
      r.day,
      campaigns.find((c) => c.id === r.campaign_id)?.title,
      r.impressions,
      r.clicks,
    ]),
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
}

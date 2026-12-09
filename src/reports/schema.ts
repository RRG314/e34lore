import { z } from "zod";
import type { ReportInput } from "./types";
const text = (max: number) => z.string().max(max);
const ids = z.array(z.uuid()).max(200);
const link = text(1600).refine(
  (v) => /^(https:\/\/|\/[^/])/.test(v) && !/[\\\x00-\x1f]/.test(v),
);
export const reportInputSchema = z
  .object({
    timezone: z.string().max(100).optional(),
    purpose: z.enum([
      "summary",
      "history",
      "condition",
      "service-request",
      "diagnostic",
      "restoration",
      "custom",
    ]),
    title: z.string().trim().min(1).max(160),
    vehicle_id: z.union([z.literal(""), z.uuid()]),
    concern: z
      .object({
        primary: text(4000),
        onset: text(4000),
        frequency: text(4000),
        conditions: text(4000),
        requested: text(4000),
      })
      .strict(),
    contact: z
      .object({
        include: z.boolean(),
        name: text(160),
        email: text(254),
        phone: text(80),
        preferred: text(160),
      })
      .strict(),
    vin: z.object({ include: z.boolean(), value: text(17) }).strict(),
    notes: text(16000),
    costs: z.boolean(),
    paper: z.enum(["Letter", "A4"]),
    selections: z
      .object({
        services: ids,
        inspections: ids,
        scans: ids,
        journal: ids,
        modifications: ids,
        installed: ids.default([]),
        tasks: ids,
        photos: z
          .array(z.string().regex(/^(garage|scanner):[a-f0-9-]{36}$/i))
          .max(12),
      })
      .strict(),
    photo_roles: z.record(z.string().regex(/^(garage|scanner):[a-f0-9-]{36}$/i), z.enum(["vehicle", "issue", "supporting"])).optional(),
    observations: z
      .array(
        z
          .object({
            kind: z.enum(["owner-note", "fault-code", "measurement", "check"]),
            label: text(160),
            value: text(4000),
            date: text(10).optional(),
          })
          .strict(),
      )
      .max(50),
    references: z
      .array(
        z
          .object({
            title: text(240),
            href: link,
            number: text(60).optional(),
            verification: z.enum([
              "reference",
              "owner-confirmed",
              "suggestion",
            ]),
          })
          .strict(),
      )
      .max(30),
    recipient: z
      .object({
        name: text(160),
        email: text(254),
        website: text(1600).refine((v) => !v || /^https?:\/\//.test(v)),
        business_id: text(100).optional(),
        phone: text(80).optional(),
        profile_url: text(1000)
          .regex(/^\/community\/specialists\/[a-z0-9-]+$/)
          .optional(),
      })
      .strict(),
  })
  .strict().superRefine((report, context) => {
    const roles=Object.entries(report.photo_roles??{});
    if(roles.length>12||roles.some(([key])=>!report.selections.photos.includes(key)))
      context.addIssue({code:'custom',message:'Photo labels must belong to the selected photographs.',path:['photo_roles']});
    if(roles.filter(([,role])=>role==='vehicle').length>1)
      context.addIssue({code:'custom',message:'Choose one main vehicle photograph.',path:['photo_roles']});
  });
export function restoreReportDraft(
  raw: string | null,
  owner: string,
  id: string,
  updatedAt?: string,
): ReportInput | null {
  try {
    if (!raw || raw.length > 130000) return null;
    const v = JSON.parse(raw);
    if (
      v?.owner !== owner ||
      v.id !== id ||
      typeof v.at !== "number" ||
      v.at > Date.now() ||
      Date.now() - v.at > 86400000 ||
      (updatedAt && v.at <= Date.parse(updatedAt))
    )
      return null;
    const parsed = reportInputSchema.safeParse(v.input);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function reportShareUrl(serverUrl: string, origin: string): string {
  const path = new URL(serverUrl).pathname;
  if (!/^\/reports\/share\/[a-f0-9]{64}$/.test(path))
    throw Error("The private link could not be prepared.");
  return new URL(path, origin).href;
}

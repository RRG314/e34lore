"use client";
import { useEffect, useState } from "react";
import { db, useApp } from "../components/context";
import type { CampaignTotal } from "./domain";
import { sponsorshipError } from "./domain";
export type Application = {
  id: string;
  business_name: string;
  website_url: string;
  contact_name: string;
  contact_email: string;
  proposal: string;
  series: string[];
  systems: string[];
  status: string;
  response: string;
  internal_notes?: string;
  sponsor_id: string | null;
  revision: number;
  created_at: string;
  updated_at: string;
};
export type Sponsor = {
  id: string;
  name: string;
  website_url: string;
  status: string;
  public_description: string;
  business_slug?: string;
  contract_cents: string | null;
  currency: string;
  billing_status: string;
  billing_period?: string;
  contact_information?: string;
  contract_evidence_url?: string;
  logo_url?: string | null;
  designation?: 'sponsor'|'founding'; founding_since?: string|null; arrangement?: 'complimentary'|'paid';
  recognition_status?: 'inactive'|'active'|'archived'; recognition_start?:string|null; recognition_end?:string|null;
  branding_permission?:string;branding_approved_at?:string|null;benefits?:string;internal_notes?:string;development_discount?:string;
  public_links?: {phone?:string;appointment?:string;facebook?:string;instagram?:string;builds?:string;hero_references?:string[];featured?:string[]};
  updated_at?: string;
};
export type Targeting = {
  series: string[];
  systems: string[];
  parts: string[];
  repairs: string[];
};
export type Campaign = {
  id: string;
  sponsorship_id: string;
  placement_id?:string;recognition_slots?:string[];
  title: string;
  body: string;
  destination_url: string;
  starts_at: string;
  ends_at: string;
  status: string;
  targeting: Targeting;
  sponsor_approved_at?: string | null;
  creative_permission_url?: string;
  priority?: number;
  updated_at: string;
};
export type Payment = {
  id?: string;
  sponsorship_id: string;
  external_reference: string;
  amount_cents: string;
  currency: string;
  received_on: string;
};
export type Workspace = {
  applications: Application[];
  sponsors: Sponsor[];
  campaigns: Campaign[];
  daily: CampaignTotal[];
  payments: Payment[];
  payment_totals?: { currency: string; amount_cents: string }[];
  payment_count?: number;
  application_count?: number;
  enabled?: boolean;
  placement_enabled?: boolean;
  recognition_enabled?:boolean;
};
export const chassis = ["e30", "e34", "e36"] as const;
export const currencies = ["USD", "EUR", "GBP", "CAD", "AUD"];
export const today = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
export async function call(name: string, p: Record<string, unknown> = {}) {
  const r = await db.rpc(name, p);
  if (r.error) throw Error(sponsorshipError(r.error.message));
  return r.data;
}
export function useWorkspace(admin: boolean, filter: string, offset: number) {
  const { user, authRevision } = useApp(),
    [revision, setRevision] = useState(0);
  const key = JSON.stringify([
    user?.id,
    authRevision,
    admin,
    filter,
    offset,
    revision,
  ]);
  const [response, setResponse] = useState<{
    key: string;
    data: Workspace | null;
    error: string;
  } | null>(null);
  useEffect(() => {
    if (!user || user.is_anonymous) return;
    let live = true;
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 12000);
    Promise.resolve(
      (admin
        ? db.rpc("sponsor_admin", {
            action: "read",
            p: { status: filter, offset },
          })
        : db.rpc("sponsor_account")
      ).abortSignal(controller.signal),
    )
      .then(({ data, error }) => {
        if (live)
          setResponse({
            key,
            data: error ? null : data,
            error: error ? sponsorshipError(error.message) : "",
          });
      })
      .catch(() => {
        if (live)
          setResponse({
            key,
            data: null,
            error:
              "The sponsorship workspace could not load. Check your connection and try again.",
          });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [key, user, admin, filter, offset]);
  return {
    data: response?.key === key ? response.data : null,
    error: response?.key === key ? response.error : "",
    reload: () => setRevision((v) => v + 1),
  };
}

export type ReportPurpose =
  | "summary"
  | "history"
  | "condition"
  | "service-request"
  | "diagnostic"
  | "restoration"
  | "custom";
export const reportPurposes: Record<ReportPurpose, string> = {
  summary: "Vehicle summary",
  history: "Service history",
  "service-request": "Service request",
  diagnostic: "Diagnostic notes",
  restoration: "Restoration progress",
  condition: "Condition and observations",
  custom: "Custom report",
};
export type ReportInput = {
  purpose: ReportPurpose;
  timezone?: string;
  title: string;
  vehicle_id: string;
  concern: {
    primary: string;
    onset: string;
    frequency: string;
    conditions: string;
    requested: string;
  };
  contact: {
    include: boolean;
    name: string;
    email: string;
    phone: string;
    preferred: string;
  };
  vin: { include: boolean; value: string };
  notes: string;
  costs: boolean;
  paper: "Letter" | "A4";
  selections: {
    services: string[];
    inspections: string[];
    scans: string[];
    journal: string[];
    modifications: string[];
    installed: string[];
    tasks: string[];
    photos: string[];
  };
  photo_roles?: Record<string, "vehicle" | "issue" | "supporting">;
  observations: {
    kind: "owner-note" | "fault-code" | "measurement" | "check";
    label: string;
    value: string;
    date?: string;
  }[];
  references: {
    title: string;
    href: string;
    number?: string;
    verification: "reference" | "owner-confirmed" | "suggestion";
  }[];
  recipient: {
    name: string;
    email: string;
    website: string;
    business_id?: string;
    phone?: string;
    profile_url?: string;
  };
};
export function emptyReport(
  vehicle = "",
  purpose: ReportPurpose = "summary",
): ReportInput {
  return {
    purpose,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    title: reportPurposes[purpose],
    vehicle_id: vehicle,
    concern: {
      primary: "",
      onset: "",
      frequency: "",
      conditions: "",
      requested: "",
    },
    contact: { include: false, name: "", email: "", phone: "", preferred: "" },
    vin: { include: false, value: "" },
    notes: "",
    costs: false,
    paper: "Letter",
    selections: {
      services: [],
      inspections: [],
      scans: [],
      journal: [],
      modifications: [],
      installed: [],
      tasks: [],
      photos: [],
    },
    photo_roles: {},
    observations: [],
    references: [],
    recipient: { name: "", email: "", website: "" },
  };
}
export type ReportRecord = {
  kind: string;
  title: string;
  date?: string;
  mileage?: string;
  body: string;
  costs?: string;
  source: string;
};
export type ReportDocument = {
  version: 1;
  purpose: ReportPurpose;
  title: string;
  paper: "Letter" | "A4";
  prepared_for?: string;
  vehicle: {
    label: string;
    configuration: string;
    mileage: string;
    vin?: string;
  };
  contact?: { name: string; email: string; phone: string; preferred: string };
  concern: ReportInput["concern"];
  notes: string;
  observations: ReportInput["observations"];
  references: ReportInput["references"];
  records: ReportRecord[];
  photos: { id: string; caption: string; role?: "vehicle" | "issue" | "supporting" }[];
  issued_at: string;
  issued_on?: string;
  revision?: number;
};
export type VehicleReport = {
  id: string;
  title: string;
  vehicle_id: string;
  revision: number;
  input: ReportInput;
  archived: boolean;
  updated_at: string;
  created_at: string;
};
export type ReportRevision = {
  id: string;
  report_id: string;
  number: number;
  document: ReportDocument;
  created_at: string;
};
export type ReportShare = {
  id: string;
  revision_id: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
  views: number;
};
export type ReportDelivery = {
  id: string;
  revision_id: string;
  recipient: string;
  recipient_name: string;
  message: string;
  status:
    | "prepared"
    | "processing"
    | "submitted"
    | "delivered"
    | "bounced"
    | "failed"
    | "unknown";
  error: string | null;
  claimed_at?: string | null;
  created_at: string;
  updated_at: string;
};
export type ReportDetail = {
  report: VehicleReport;
  revisions: Omit<ReportRevision, "document">[];
  shares: ReportShare[];
  deliveries: ReportDelivery[];
};

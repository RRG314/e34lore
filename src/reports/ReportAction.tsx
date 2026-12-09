"use client";
import { useApp } from "../components/context";
import { navigateDocument } from "../components/DocumentLink";
import { stageReportAddition } from "./staging";
import type { ReportInput, ReportPurpose } from "./types";
export function ReportAction({
  purpose,
  vehicle,
  reference,
  observations,
  notes,
  recipient,
  service,
  journal,
  scan,
  label = "Add to vehicle report",
}: {
  purpose?: ReportPurpose;
  vehicle?: string;
  reference?: ReportInput["references"][number];
  observations?: ReportInput["observations"];
  notes?: string;
  recipient?: ReportInput["recipient"];
  service?: string;
  journal?: string;
  scan?: string;
  label?: string;
}) {
  const { user, requireAuth, toast } = useApp();
  return (
    <button
      type="button"
      className="button outline"
      onClick={() => {
        if (!requireAuth() || !user) return;
        try {
          stageReportAddition(user.id, {
            purpose,
            vehicle,
            reference,
            observations,
            notes,
            recipient,
            service,
            journal,
            scan,
          });
          navigateDocument("/garage/reports?compose=1");
        } catch {
          toast(
            "The report could not open. Download your notes or allow storage for this site.",
          );
        }
      }}
    >
      {label}
    </button>
  );
}

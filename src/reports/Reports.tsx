"use client";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { useApp } from "../components/context";
import { useOwnedCars } from "../vehicle/use-owned-cars";
import { DocumentLink } from "../components/DocumentLink";
import { PageIntro, Modal } from "../components/common";
import { reportRequest, saveReportFile, reportIntentId } from "./api";
import { ReportPreview } from "./ReportPreview";
import { reportReadiness } from "../../supabase/functions/_shared/vehicle-report-format.mjs";
import { restoreReportDraft, reportShareUrl } from "./schema";
import { db } from "../lib/supabase";
import {
  applyReportAddition,
  takeReportAddition,
  clearReportAddition,
} from "./staging";
import {
  emptyReport,
  reportPurposes,
  type ReportInput,
  type ReportPurpose,
  type VehicleReport,
  type ReportDetail,
  type ReportRevision,
  type ReportDelivery,
  type ReportDocument,
} from "./types";
import "./reports.css";
type Source = {
  id: string;
  title: string;
  date?: string;
  status?: string;
  bytes?: number;
};
type SourcePage = { items: Source[]; more: boolean; offset: number };
type Sources = Record<keyof ReportInput["selections"], SourcePage>;
const labels: Record<keyof ReportInput["selections"], string> = {
  services: "Completed service",
  inspections: "Owner inspections",
  scans: "Part identifications",
  journal: "Restoration journal",
  modifications: "Modifications",
  installed: "Installed parts",
  tasks: "Planned maintenance",
  photos: "Photographs",
};
const deliveryLabels: Record<ReportDelivery["status"], string> = {
  prepared: "Ready for your confirmation",
  processing: "Sending; do not resend",
  submitted: "Submitted to the email provider",
  delivered: "Accepted by the recipient mail server",
  bounced: "Bounced",
  failed: "Failed",
  unknown: "Delivery status unknown",
};
const filename = (title: string) =>
  title.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 90) + ".pdf";
function message(error: unknown) {
  return error instanceof Error
    ? error.message
    : "The report could not be saved. Your draft is kept.";
}
async function reportThumbnail(blob: Blob): Promise<Blob> {
  if (typeof createImageBitmap !== "function") return blob;
  const image = await createImageBitmap(blob);
  try {
    const scale = Math.min(160 / image.width, 110 / image.height, 1),
      canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return blob;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) =>
      canvas.toBlob((value) => resolve(value || blob), "image/jpeg", 0.82),
    );
  } finally {
    image.close();
  }
}
function Photo({ path }: { path: string }) {
  const root = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof IntersectionObserver === "undefined",
  );
  const [url, setUrl] = useState(""),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    if (visible || !root.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [visible]);
  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    let object = "";
    void reportRequest<Blob>(path, undefined, {
      file: true,
      signal: controller.signal,
    })
      .then(reportThumbnail)
      .then((blob) => {
        if (!controller.signal.aborted) {
          object = URL.createObjectURL(blob);
          setUrl(object);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (object) URL.revokeObjectURL(object);
    };
  }, [path, visible]);
  return (
    <span ref={root} className="report-photo-choice">
      {url ? (
        <img
          src={url}
          alt="Owner photograph"
          width={160}
          height={110}
          loading="lazy"
          decoding="async"
        />
      ) : (
        <span>{failed ? "Photograph unavailable." : "Photograph"}</span>
      )}
    </span>
  );
}

export function VehicleReports({
  initialId = "",
  initialVehicle = "",
  compose = false,
}: {
  initialId?: string;
  initialVehicle?: string;
  compose?: boolean;
}) {
  const { user, authReady, toast } = useApp(),
    owned = useOwnedCars(),
    owner = user && !user.is_anonymous ? user.id : "";
  const [list, setList] = useState<VehicleReport[]>([]),
    [detail, setDetail] = useState<ReportDetail | null>(null),
    [id, setId] = useState(initialId),
    [input, setInput] = useState(() => emptyReport(initialVehicle));
  const [sources, setSources] = useState<Sources | null>(null),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [archived, setArchived] = useState(false),
    [revision, setRevision] = useState<ReportRevision | null>(null),
    [links, setLinks] = useState<Record<string, string>>({});
  const [pendingChange, setPendingChange] = useState<{
    kind: "report" | "vehicle" | "delete";
    value: string;
  } | null>(null);
  const [sendDialog, setSendDialog] = useState<ReportDelivery | null>(null),
    [recipient, setRecipient] = useState(""),
    [recipientName, setRecipientName] = useState(""),
    [emailMessage, setEmailMessage] = useState(""),
    [expiry, setExpiry] = useState(7);
  const [preparedFile, setPreparedFile] = useState<{
    key: string;
    file: File;
  } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [photoResult, setPhotoResult] = useState<{
    revision: string;
    urls: Record<string, string>;
  } | null>(null);
  const photoUrls =
    photoResult?.revision === revision?.id ? photoResult?.urls || {} : {};
  const previewElement = useRef<HTMLElement>(null);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (previewOpen && revision) {
      previewElement.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      previewElement.current?.focus({ preventScroll: true });
    }
  }, [previewOpen, revision]);
  const [draftConflict, setDraftConflict] = useState<ReportInput | null>(null);
  const [baseline, setBaseline] = useState<string | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const saved = useRef(""),
    ready = useRef(false),
    loadedId = useRef<string | null>(null),
    localKey = "e34.report.draft.v1." + owner + "." + (id || "new");
  const dirty = baseline !== null && JSON.stringify(input) !== baseline;
  const refresh = useCallback(
    async () => setList(await reportRequest<VehicleReport[]>("list", {})),
    [],
  );
  useEffect(() => {
    if (!owner) return;
    const controller = new AbortController();
    void reportRequest<VehicleReport[]>(
      "list",
      {},
      { signal: controller.signal },
    )
      .then(setList)
      .catch((e) => {
        if (!controller.signal.aborted) setError(message(e));
      });
    return () => controller.abort();
  }, [owner]);
  useEffect(() => {
    if (!owner || !owned.ready || (loadedId.current === id && ready.current))
      return;
    ready.current = false;
    const controller = new AbortController();
    void (async () => {
      let base = emptyReport(initialVehicle || (compose ? "" : owned.activeId)),
        record: ReportDetail | null = null;
      if (id) {
        record = await reportRequest<ReportDetail>(
          "read",
          { id },
          { signal: controller.signal },
        );
        base = record.report.input;
        base = {
          ...base,
          selections: { ...emptyReport().selections, ...base.selections },
        };
      }
      const storedBaseline = JSON.stringify(base);
      let conflict: ReportInput | null = null;
      try {
        const raw = sessionStorage.getItem(localKey);
        const recovered = restoreReportDraft(raw, owner, id);
        if (recovered) {
          const meta = JSON.parse(raw!);
          if (record && meta.base_revision !== record.report.revision)
            conflict = recovered;
          else base = recovered;
        }
      } catch {}
      if (compose) {
        const addition = takeReportAddition(owner);
        if (addition) base = applyReportAddition(base, addition);
      }
      if (!controller.signal.aborted) {
        saved.current = storedBaseline;
        setBaseline(storedBaseline);
        setDraftConflict(conflict);
        setSources(null);
        setInput(base);
        setDetail(record);
        setRecipient(base.recipient.email);
        setRecipientName(base.recipient.name);
        setRevision(null);
        setPreparedFile(null);
        setPreviewOpen(false);
        loadedId.current = id;
        ready.current = true;
      }
    })().catch((e) => {
      if (!controller.signal.aborted) setError(message(e));
    });
    return () => controller.abort();
    // The selected report owns this editor; switching the Garage's active car cannot replace its draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, id, owned.ready, reload]);
  const currentSelections = useEffectEvent(() => input.selections);
  useEffect(() => {
    if (!owner || !input.vehicle_id) return;
    const controller = new AbortController();
    void reportRequest<Sources>(
      "sources",
      { vehicle_id: input.vehicle_id, selected: currentSelections() },
      { signal: controller.signal },
    )
      .then((rows) => {
        if (!controller.signal.aborted) setSources(rows);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(message(e));
      });
    return () => controller.abort();
  }, [owner, input.vehicle_id, baseline]);
  useEffect(() => {
    if (!owner || !ready.current || draftConflict) return;
    const serialized = JSON.stringify(input);
    const persist = () => {
      try {
        if (serialized === saved.current) sessionStorage.removeItem(localKey);
        else
          sessionStorage.setItem(
            localKey,
            JSON.stringify({
              owner,
              id,
              input,
              base_revision: detail?.report.revision || 0,
              at: Date.now(),
            }),
          );
        return true;
      } catch {
        setNotice(
          "This browser could not keep a draft. Use Save draft before leaving.",
        );
        return false;
      }
    };
    const leaving = (event: BeforeUnloadEvent) => {
      if (!persist()) event.preventDefault();
    };
    const timer = setTimeout(persist, 350);
    window.addEventListener("beforeunload", leaving);
    window.addEventListener("pagehide", persist);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeunload", leaving);
      window.removeEventListener("pagehide", persist);
      persist();
    };
  }, [owner, id, input, localKey, draftConflict, detail?.report.revision]);
  useEffect(() => {
    if (!revision) return;
    let live = true;
    const urls: string[] = [];
    const controller = new AbortController();
    void Promise.all(
      revision.document.photos.map(async (item) => {
        const blob = await reportRequest<Blob>(
          "revision/" + revision.id + "/photo/" + item.id,
          undefined,
          { signal: controller.signal, file: true },
        );
        const url = URL.createObjectURL(blob);
        urls.push(url);
        return [item.id, url] as const;
      }),
    )
      .then((entries) => {
        if (live)
          setPhotoResult({
            revision: revision.id,
            urls: Object.fromEntries(entries),
          });
      })
      .catch((e) => {
        if (live) setError(message(e));
      });
    return () => {
      live = false;
      controller.abort();
      urls.forEach(URL.revokeObjectURL);
    };
  }, [revision]);
  async function run(action: string, operation: () => Promise<void>) {
    if (busy || baseline === null) return;
    if (draftConflict) {
      setError(
        "Choose the saved version or this tab’s draft before continuing.",
      );
      return;
    }
    setBusy(action);
    setError("");
    setNotice("");
    try {
      await operation();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy("");
    }
  }
  async function save() {
    if (!input.vehicle_id) throw Error("Choose your saved car first.");
    const result = await reportRequest<VehicleReport>("save", {
      id: id || undefined,
      revision: detail?.report.revision,
      input,
    });
    saved.current = JSON.stringify(input);
    setBaseline(saved.current);
    ready.current = true;
    clearReportAddition(owner);
    try {
      sessionStorage.removeItem(localKey);
    } catch {}
    const next = await reportRequest<ReportDetail>("read", { id: result.id });
    setDetail(next);
    if (!id) {
      loadedId.current = result.id;
      setId(result.id);
      history.replaceState(
        history.state,
        "",
        "/garage/reports?id=" + result.id,
      );
    }
    await refresh();
    return result.id;
  }
  async function freeze(preview = false) {
    const incomplete = reportReadiness(input);
    if (incomplete) throw Error(incomplete);
    const reportId = await save();
    const next = await reportRequest<ReportRevision>("freeze", {
      id: reportId,
    });
    setRevision(next);
    if (preview) setPreviewOpen(true);
    setDetail(await reportRequest<ReportDetail>("read", { id: reportId }));
    return next;
  }
  async function download(nativeShare = false) {
    const key = JSON.stringify(input);
    if (nativeShare && preparedFile?.key === key) {
      await run("Sharing PDF", async () => {
        try {
          await navigator.share({
            files: [preparedFile.file],
            title: input.title,
          });
          setNotice("PDF shared from this device.");
        } catch (error) {
          if (!(error instanceof Error && error.name === "AbortError"))
            throw error;
        }
      });
      return;
    }
    await run("Preparing PDF", async () => {
      const next = await freeze(),
        blob = await reportRequest<Blob>(
          "revision/" + next.id + "/pdf",
          undefined,
          { file: true },
        );
      const file = new File(
        [blob],
        filename(next.document.vehicle.label + "-" + next.document.title),
        { type: "application/pdf" },
      );
      if (nativeShare && navigator.canShare?.({ files: [file] })) {
        setPreparedFile({ key, file });
        setNotice(
          "PDF ready. Choose Share PDF to open your device’s sharing menu.",
        );
      } else {
        saveReportFile(blob, file.name);
        setNotice("PDF downloaded from version " + next.number + ".");
      }
    });
  }
  async function moreSources(kind: keyof Sources) {
    await run("Loading records", async () => {
      if (!sources) return;
      const page = await reportRequest<SourcePage>("source_page", {
        vehicle_id: input.vehicle_id,
        kind,
        offset: sources[kind].offset,
      });
      setSources((current) =>
        current
          ? {
              ...current,
              [kind]: {
                ...page,
                items: [
                  ...current[kind].items,
                  ...page.items.filter(
                    (item) =>
                      !current[kind].items.some((old) => old.id === item.id),
                  ),
                ],
              },
            }
          : current,
      );
    });
  }
  async function includeVin(checked: boolean) {
    setInput((p) => ({ ...p, vin: { ...p.vin, include: checked } }));
    if (checked && !input.vin.value) {
      const vehicle = input.vehicle_id;
      const result = await db
        .from("vehicle_vins")
        .select("vin")
        .eq("vehicle_id", vehicle)
        .maybeSingle();
      if (result.data?.vin)
        setInput((p) =>
          p.vehicle_id === vehicle && p.vin.include
            ? { ...p, vin: { include: true, value: result.data!.vin } }
            : p,
        );
    }
  }

  function choose(next: string, confirmed = false) {
    if (dirty && !confirmed) {
      setPendingChange({ kind: "report", value: next });
      return;
    }
    ready.current = false;
    setId(next);
    setBaseline(null);
    setDraftConflict(null);
    setDetail(null);
    setPreviewOpen(false);
    loadedId.current = null;
    setError("");
    setNotice("");
    setRevision(null);
    history.replaceState(
      history.state,
      "",
      "/garage/reports" + (next ? "?id=" + next : ""),
    );
    if (next === id && !next) {
      const base = emptyReport(initialVehicle || owned.activeId);
      setInput(base);
      saved.current = JSON.stringify(base);
      setBaseline(saved.current);
      setDetail(null);
      ready.current = true;
    }
  }
  function car(next: string, confirmed = false) {
    if (next === input.vehicle_id) return;
    if (!input.vehicle_id) {
      setInput((p) => ({ ...p, vehicle_id: next }));
      return;
    }
    if (
      !confirmed &&
      (Object.values(input.selections).some((a) => a.length) ||
        input.references.length ||
        input.observations.length ||
        input.notes ||
        input.concern.primary)
    ) {
      setPendingChange({ kind: "vehicle", value: next });
      return;
    }
    setInput((p) => ({
      ...p,
      vehicle_id: next,
      selections: emptyReport().selections, photo_roles: {},
      references: [],
      observations: [],
      notes: "",
      concern: emptyReport().concern,
      vin: emptyReport().vin,
    }));
    setRevision(null);
    setSources(null);
  }
  async function share() {
    await run("Creating private link", async () => {
      const next = await freeze();
      const link = await reportRequest<{ id: string; url: string }>("share", {
        revision_id: next.id,
        days: expiry,
      });
      setLinks((p) => ({
        ...p,
        [link.id]: reportShareUrl(link.url, location.origin),
      }));
      setDetail(
        await reportRequest<ReportDetail>("read", { id: next.report_id }),
      );
      setNotice(
        "Private link created for version " +
          next.number +
          ". Anyone with the link can view this version until it expires or you revoke it.",
      );
    });
  }
  async function copySummary() {
    if (!revision) return;
    const d = revision.document;
    const concernLabels: Record<string, string> = {
      primary: "Concern",
      requested: "Requested work",
      onset: "Began",
      frequency: "Frequency",
      conditions: "Conditions",
    };
    const text = [
      d.title,
      d.vehicle.label,
      ...Object.entries(d.concern)
        .filter(([, v]) => v)
        .map(([k, v]) => (concernLabels[k] || k) + ": " + v),
      ...d.observations.map((o) => o.label + ": " + o.value),
      d.notes,
    ]
      .filter(Boolean)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setNotice(
        "Report summary copied. You can paste it into the shop’s contact form.",
      );
    } catch {
      setError(
        "Copy is unavailable in this browser. Download the PDF instead.",
      );
    }
  }
  async function prepareEmail() {
    await run("Preparing email", async () => {
      if (!recipient.trim())
        throw Error(
          "Enter the recipient’s published or supplied email address.",
        );
      const next = await freeze();
      const value = await reportRequest<ReportDelivery>("prepare_delivery", {
        id: reportIntentId(),
        revision_id: next.id,
        recipient,
        recipient_name: recipientName,
        message: emailMessage,
      });
      setSendDialog(value);
    });
  }
  if (!authReady)
    return (
      <p className="page" role="status">
        Checking your account…
      </p>
    );
  if (!owner)
    return (
      <div className="page">
        <PageIntro
          eyebrow="MY GARAGE"
          title="Vehicle reports"
          description="Choose your records, prepare a PDF and share a selected version."
        />
        <DocumentLink
          className="button primary"
          href="/account?next=%2Fgarage%2Freports"
        >
          Sign in to your reports
        </DocumentLink>
      </div>
    );
  return (
    <div
      className="page report-workspace"
      data-driving-dirty={dirty ? "true" : undefined}
      data-driving-saving={busy ? "true" : undefined}
    >
      <PageIntro
        eyebrow="MY GARAGE / REPORTS"
        title="Vehicle reports"
        description="Prepare a record for yourself or a shop. Choose what to include before downloading or sharing."
      />
      <div className="report-topbar">
        <DocumentLink href="/garage">My Garage</DocumentLink>
        <label>
          Open a report
          <select
            aria-label="Open a saved report"
            value={id}
            disabled={!!busy}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">New report</option>
            {list
              .filter((r) => archived || !r.archived)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                  {r.archived ? " · Archived" : ""}
                </option>
              ))}
          </select>
        </label>
        <label className="report-check">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
          />
          Show archived
        </label>
        <button
          className="button outline"
          disabled={!!busy}
          onClick={() => choose("")}
        >
          New report
        </button>
      </div>
      {detail && (
        <p className="text-muted">
          Created {new Date(detail.report.created_at).toLocaleDateString()} ·
          Updated {new Date(detail.report.updated_at).toLocaleDateString()}
        </p>
      )}
      {error && (
        <p className="report-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="report-notice">
          {notice}
        </p>
      )}
      {busy && <p role="status">{busy}…</p>}
      {!owned.cars.length && (
        <p>
          Add your car to My Garage before preparing a report.{" "}
          <DocumentLink href="/garage">Add a car</DocumentLink>
        </p>
      )}
      {baseline === null && (
        <p role="status">
          {error
            ? "The report did not load. Your saved records are unchanged."
            : "Loading your report…"}{" "}
          {error && (
            <button
              type="button"
              onClick={() => {
                loadedId.current = null;
                setError("");
                setReload((n) => n + 1);
              }}
            >
              Try again
            </button>
          )}
        </p>
      )}
      {draftConflict && (
        <div className="report-notice" role="alert">
          <p>
            The saved report changed on another device. This tab also has
            unsaved changes.
          </p>
          <button
            type="button"
            onClick={() => {
              setInput(draftConflict);
              setDraftConflict(null);
            }}
          >
            Restore this tab’s draft
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                sessionStorage.removeItem(localKey);
              } catch {}
              setDraftConflict(null);
            }}
          >
            Use the saved report
          </button>
        </div>
      )}
      <div className="report-columns">
        <fieldset
          className="report-editor"
          disabled={!!busy || baseline === null || !!draftConflict}
        >
          <legend className="sr-only">Report details</legend>
          <div className="report-fields">
            <label>
              Your car
              <select
                value={input.vehicle_id}
                onChange={(e) => car(e.target.value)}
              >
                <option value="">Choose your saved car</option>
                {owned.cars.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.nickname}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Purpose
              <select
                value={input.purpose}
                onChange={(e) =>
                  setInput((p) => ({
                    ...p,
                    purpose: e.target.value as ReportPurpose,
                    title:
                      p.title === reportPurposes[p.purpose]
                        ? reportPurposes[e.target.value as ReportPurpose]
                        : p.title,
                  }))
                }
              >
                {Object.entries(reportPurposes).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Report title
            <input
              maxLength={160}
              value={input.title}
              onChange={(e) =>
                setInput((p) => ({ ...p, title: e.target.value }))
              }
            />
          </label>
          <label>
            Primary concern or reason for this report
            <textarea
              rows={3}
              maxLength={4000}
              value={input.concern.primary}
              onChange={(e) =>
                setInput((p) => ({
                  ...p,
                  concern: { ...p.concern, primary: e.target.value },
                }))
              }
            />
          </label>
          <label>
            Requested work or inspection
            <textarea
              rows={3}
              maxLength={4000}
              value={input.concern.requested}
              onChange={(e) =>
                setInput((p) => ({
                  ...p,
                  concern: { ...p.concern, requested: e.target.value },
                }))
              }
            />
          </label>
          <details>
            <summary>When it happens</summary>
            {(
              [
                ["onset", "First noticed"],
                ["frequency", "How often"],
                [
                  "conditions",
                  "Driving conditions, temperature or warning lights",
                ],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                {label}
                <textarea
                  rows={2}
                  maxLength={4000}
                  value={input.concern[key]}
                  onChange={(e) =>
                    setInput((p) => ({
                      ...p,
                      concern: { ...p.concern, [key]: e.target.value },
                    }))
                  }
                />
              </label>
            ))}
          </details>
          <details open={input.observations.length > 0}>
            <summary>Observations, codes and measurements</summary>
            {input.observations.map((item, index) => (
              <div className="report-observation" key={index}>
                <label>
                  Type
                  <select
                    value={item.kind}
                    onChange={(e) =>
                      setInput((p) => ({
                        ...p,
                        observations: p.observations.map((o, i) =>
                          i === index
                            ? { ...o, kind: e.target.value as typeof item.kind }
                            : o,
                        ),
                      }))
                    }
                  >
                    <option value="owner-note">Owner observation</option>
                    <option value="fault-code">Fault code</option>
                    <option value="measurement">Measurement</option>
                    <option value="check">Completed check</option>
                  </select>
                </label>
                <label>
                  Label
                  <input
                    maxLength={160}
                    value={item.label}
                    onChange={(e) =>
                      setInput((p) => ({
                        ...p,
                        observations: p.observations.map((o, i) =>
                          i === index ? { ...o, label: e.target.value } : o,
                        ),
                      }))
                    }
                  />
                </label>
                <label>
                  Finding, units and conditions
                  <textarea
                    maxLength={4000}
                    value={item.value}
                    onChange={(e) =>
                      setInput((p) => ({
                        ...p,
                        observations: p.observations.map((o, i) =>
                          i === index ? { ...o, value: e.target.value } : o,
                        ),
                      }))
                    }
                  />
                </label>
                <button
                  onClick={() =>
                    setInput((p) => ({
                      ...p,
                      observations: p.observations.filter(
                        (_, i) => i !== index,
                      ),
                    }))
                  }
                >
                  Remove observation
                </button>
              </div>
            ))}
            <button
              className="button outline"
              disabled={input.observations.length >= 50}
              onClick={() =>
                setInput((p) => ({
                  ...p,
                  observations: [
                    ...p.observations,
                    { kind: "owner-note", label: "Observation", value: "" },
                  ],
                }))
              }
            >
              Add observation
            </button>
          </details>
          <h2>Choose supporting records</h2>
          <p>Only selected records appear in the report. Under Photographs, choose a picture of your car and any photos of the problem.</p>
          {input.vehicle_id && !sources && (
            <p role="status">Loading this car’s records…</p>
          )}
          {sources &&
            (Object.keys(labels) as (keyof Sources)[]).map((kind) => (
              <details key={kind}>
                <summary>
                  {labels[kind]} · {input.selections[kind].length} selected
                </summary>
                {sources[kind]?.items.length ||
                input.selections[kind].length ? (
                  <div className="report-source-list">
                    {sources[kind].items.map((row) => (
                      <div key={row.id} className="report-source">
                        <input
                          type="checkbox"
                          id={'report-source-'+kind+'-'+row.id}
                          aria-label={'Include '+row.title}
                          checked={input.selections[kind].includes(row.id)}
                          onChange={(e) => {
                            const selected=e.target.checked;
                            setInput(p=>{
                              const photo_roles={...p.photo_roles};
                              if(kind==='photos') {
                                if(selected)photo_roles[row.id]=row.id.startsWith('scanner:')?'issue':Object.values(photo_roles).includes('vehicle')?'supporting':'vehicle';
                                else delete photo_roles[row.id];
                              }
                              return {...p,photo_roles,selections:{...p.selections,[kind]:selected?[...p.selections[kind],row.id]:p.selections[kind].filter(id=>id!==row.id)}};
                            });
                          }}
                        />
                        <span>
                          <label className="report-source-title" htmlFor={'report-source-'+kind+'-'+row.id}><strong>{row.title}</strong></label>
                          <small>
                            {row.date}
                            {row.status === "candidate"
                              ? " · Possible match"
                              : ""}
                            {row.bytes
                              ? " · " + Math.ceil(row.bytes / 1024) + " KB"
                              : ""}
                          </small>
                          {kind === "photos" && (
                            <Photo
                              path={
                                "source/" +
                                input.vehicle_id +
                                "/" +
                                row.id.replace(":", "/")
                              }
                            />
                          )}
                          {kind==='photos'&&input.selections.photos.includes(row.id)&&<label className="report-photo-role">
                            Show in report as
                            <select value={input.photo_roles?.[row.id]??'supporting'} onChange={event=>{
                              const role=event.target.value as 'vehicle'|'issue'|'supporting';
                              setInput(p=>{const photo_roles={...p.photo_roles};
                                if(role==='vehicle')for(const key of Object.keys(photo_roles))if(photo_roles[key]==='vehicle')photo_roles[key]='supporting';
                                photo_roles[row.id]=role;return {...p,photo_roles};});
                            }}>
                              <option value="vehicle">Main vehicle photo</option>
                              <option value="issue">Problem or concern</option>
                              <option value="supporting">Supporting photograph</option>
                            </select>
                          </label>}
                        </span>
                      </div>
                    ))}
                    {input.selections[kind]
                      .filter(
                        (id) =>
                          !sources[kind].items.some((row) => row.id === id),
                      )
                      .map((id) => (
                        <div className="report-record" key={id}>
                          A selected record is no longer available.{" "}
                          <button
                            type="button"
                            onClick={() =>
                              setInput((p) => ({
                                ...p,
                                selections: {
                                  ...p.selections,
                                  [kind]: p.selections[kind].filter(
                                    (value) => value !== id,
                                  ),
                                },
                              }))
                            }
                          >
                            Remove unavailable selection
                          </button>
                        </div>
                      ))}
                    {sources[kind].more && (
                      <button
                        type="button"
                        onClick={() => void moreSources(kind)}
                      >
                        Load more {labels[kind].toLowerCase()}
                      </button>
                    )}
                  </div>
                ) : (
                  <p>No records in this section for this car.</p>
                )}
              </details>
            ))}
          {!!input.references.length && (
            <details open>
              <summary>
                Parts and technical references · {input.references.length}
              </summary>
              {input.references.map((reference, index) => (
                <div className="report-record" key={index}>
                  <strong>
                    {reference.title}
                    {reference.number ? " · " + reference.number : ""}
                  </strong>
                  <p>
                    {reference.verification === "suggestion"
                      ? "Possible match; not confirmed."
                      : "Reference for review."}
                  </p>
                  <button
                    onClick={() =>
                      setInput((p) => ({
                        ...p,
                        references: p.references.filter((_, i) => i !== index),
                      }))
                    }
                  >
                    Remove reference
                  </button>
                </div>
              ))}
            </details>
          )}
          <details>
            <summary>VIN, contact details and costs</summary>
            <label className="report-check">
              <input
                type="checkbox"
                checked={input.vin.include}
                onChange={(e) => void includeVin(e.target.checked)}
              />
              Include VIN
            </label>
            {input.vin.include && (
              <label>
                VIN or last seven characters
                <input
                  className="mono"
                  maxLength={17}
                  value={input.vin.value}
                  onChange={(e) =>
                    setInput((p) => ({
                      ...p,
                      vin: {
                        ...p.vin,
                        value: e.target.value
                          .toUpperCase()
                          .replace(/[^A-HJ-NPR-Z0-9]/g, ""),
                      },
                    }))
                  }
                />
              </label>
            )}
            <label className="report-check">
              <input
                type="checkbox"
                checked={input.contact.include}
                onChange={(e) =>
                  setInput((p) => ({
                    ...p,
                    contact: {
                      ...p.contact,
                      include: e.target.checked,
                      email:
                        p.contact.email ||
                        (e.target.checked ? user?.email || "" : ""),
                    },
                  }))
                }
              />
              Include my contact details
            </label>
            {input.contact.include &&
              (["name", "email", "phone", "preferred"] as const).map((key) => (
                <label key={key}>
                  {key === "preferred"
                    ? "Preferred contact"
                    : key[0].toUpperCase() + key.slice(1)}
                  <input
                    maxLength={
                      key === "email" ? 254 : key === "phone" ? 80 : 160
                    }
                    type={
                      key === "email"
                        ? "email"
                        : key === "phone"
                          ? "tel"
                          : "text"
                    }
                    value={input.contact[key]}
                    onChange={(e) =>
                      setInput((p) => ({
                        ...p,
                        contact: { ...p.contact, [key]: e.target.value },
                      }))
                    }
                  />
                </label>
              ))}
            <label className="report-check">
              <input
                type="checkbox"
                checked={input.costs}
                onChange={(e) =>
                  setInput((p) => ({ ...p, costs: e.target.checked }))
                }
              />
              Include recorded costs
            </label>
          </details>
          <label>
            Owner notes
            <textarea
              rows={4}
              maxLength={16000}
              value={input.notes}
              onChange={(e) =>
                setInput((p) => ({ ...p, notes: e.target.value }))
              }
            />
          </label>
          <label>
            Paper size
            <select
              value={input.paper}
              onChange={(e) =>
                setInput((p) => ({
                  ...p,
                  paper: e.target.value as "Letter" | "A4",
                }))
              }
            >
              <option>Letter</option>
              <option>A4</option>
            </select>
          </label>
          <p className="report-privacy">
            VIN, contact details, costs and photographs are excluded until you
            choose them. A draft stays private.
          </p>
          <div className="form-actions report-save">
            <button
              className="button primary"
              onClick={() =>
                void run("Saving draft", async () => {
                  await save();
                  setNotice("Draft saved to My Garage.");
                })
              }
            >
              Save draft
            </button>
            <button
              className="button outline"
              onClick={() =>
                void run("Preparing preview", async () => {
                  await freeze(true);
                })
              }
            >
              Preview report
            </button>
          </div>
        </fieldset>
        <aside className="report-delivery">
          <h2>Download or share</h2>
          <p>You can prepare a report without choosing a shop.</p>
          <button
            className="button primary"
            disabled={!!busy || !input.vehicle_id}
            onClick={() => void download()}
          >
            Download PDF
          </button>
          <button
            className="button outline"
            disabled={!!busy || !input.vehicle_id}
            onClick={() => void download(true)}
          >
            {preparedFile?.key === JSON.stringify(input)
              ? "Share PDF"
              : "Prepare PDF to share"}
          </button>
          {revision && (
            <button
              className="button outline"
              disabled={
                !previewOpen ||
                revision.document.photos.some((p) => !photoUrls[p.id])
              }
              onClick={() => window.print()}
            >
              Print preview
            </button>
          )}
          <details>
            <summary>Private link</summary>
            <label>
              Link expires after
              <select
                value={expiry}
                onChange={(e) => setExpiry(Number(e.target.value))}
              >
                {[1, 7, 14, 30].map((days) => (
                  <option value={days} key={days}>
                    {days} {days === 1 ? "day" : "days"}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="button outline"
              disabled={!!busy}
              onClick={() => void share()}
            >
              Create private link
            </button>
            <p>
              Revoking a link stops future access. It cannot retract downloaded
              copies or email attachments.
            </p>
          </details>
          <details open={!!input.recipient.name}>
            <summary>Send to a shop</summary>
            {input.recipient.name && <p>{input.recipient.name}</p>}
            {input.recipient.website && (
              <p>
                <a
                  href={input.recipient.website}
                  target="_blank"
                  rel="noreferrer"
                >
                  Business website
                </a>
              </p>
            )}
            {input.recipient.phone && (
              <p>
                <a
                  href={"tel:" + input.recipient.phone.replace(/[^+0-9]/g, "")}
                >
                  {input.recipient.phone}
                </a>
              </p>
            )}
            {input.recipient.profile_url && (
              <DocumentLink href={input.recipient.profile_url}>
                Business profile and contact options
              </DocumentLink>
            )}
            <label>
              Recipient name
              <input
                value={recipientName}
                maxLength={160}
                onChange={(e) => {
                  setRecipientName(e.target.value);
                  setInput((p) => ({
                    ...p,
                    recipient: { ...p.recipient, name: e.target.value },
                  }));
                }}
              />
            </label>
            <label>
              Recipient email
              <input
                type="email"
                value={recipient}
                maxLength={254}
                onChange={(e) => {
                  setRecipient(e.target.value);
                  setInput((p) => ({
                    ...p,
                    recipient: { ...p.recipient, email: e.target.value },
                  }));
                }}
              />
            </label>
            <p>
              Use the address published by the business or supplied to you. No
              address is filled in unless one is available.
            </p>
            <label>
              Message
              <textarea
                value={emailMessage}
                maxLength={4000}
                onChange={(e) => setEmailMessage(e.target.value)}
              />
            </label>
            <button
              className="button outline"
              disabled={!!busy}
              onClick={() => void prepareEmail()}
            >
              Review email
            </button>
            {revision && (
              <button
                type="button"
                className="button outline"
                onClick={() => void copySummary()}
              >
                Copy report summary
              </button>
            )}
            <DocumentLink href="/community/specialists">
              Find a specialist
            </DocumentLink>
            <p>
              If the business has no email, download the PDF or use its website,
              phone or appointment form.
            </p>
          </details>
          {detail && (
            <details>
              <summary>Saved versions and sharing</summary>
              {detail.revisions.map((version) => (
                <button
                  className="report-version"
                  key={version.id}
                  onClick={() =>
                    void run("Opening saved version", async () => {
                      const value = await reportRequest<{
                        document: ReportDocument;
                      }>("revision/" + version.id);
                      setRevision({ ...version, document: value.document });
                      setPreviewOpen(true);
                    })
                  }
                >
                  Version {version.number} ·{" "}
                  {new Date(version.created_at).toLocaleString()}
                </button>
              ))}
              {detail.shares.map((share) => (
                <div className="report-record" key={share.id}>
                  <p>
                    {share.revoked_at
                      ? "Revoked"
                      : Date.parse(share.expires_at) < clock
                        ? "Expired"
                        : "Private link"}{" "}
                    · Expires {new Date(share.expires_at).toLocaleString()} ·{" "}
                    {share.views} views
                  </p>
                  {links[share.id] && (
                    <div>
                      <label>
                        Private link
                        <input
                          readOnly
                          value={links[share.id]}
                          onFocus={(e) => e.target.select()}
                        />
                      </label>
                      <button
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(
                              links[share.id],
                            );
                            toast("Private link copied.");
                          } catch {
                            setError("Select and copy the link above.");
                          }
                        }}
                      >
                        Copy link
                      </button>
                    </div>
                  )}
                  {!share.revoked_at && (
                    <button
                      disabled={!!busy}
                      onClick={() =>
                        void run("Revoking link", async () => {
                          await reportRequest("revoke", {
                            id,
                            share_id: share.id,
                          });
                          setDetail(
                            await reportRequest<ReportDetail>("read", { id }),
                          );
                        })
                      }
                    >
                      Revoke link
                    </button>
                  )}
                </div>
              ))}
              {detail.deliveries.map((delivery) => (
                <div className="report-record" key={delivery.id}>
                  <strong>
                    {delivery.recipient_name || delivery.recipient}
                  </strong>
                  <p>
                    {deliveryLabels[delivery.status]} ·{" "}
                    {new Date(
                      delivery.claimed_at || delivery.created_at,
                    ).toLocaleString()}
                  </p>
                  {delivery.error && <p>{delivery.error}</p>}
                </div>
              ))}
              <button
                disabled={!!busy}
                onClick={() =>
                  void run("Refreshing history", async () =>
                    setDetail(
                      await reportRequest<ReportDetail>("read", { id }),
                    ),
                  )
                }
              >
                Refresh history
              </button>
            </details>
          )}
          {id && (
            <details>
              <summary>Manage this report</summary>
              <button
                disabled={!!busy}
                onClick={() =>
                  void run("Duplicating report", async () => {
                    const result = await reportRequest<VehicleReport>(
                      "duplicate",
                      { id },
                    );
                    await refresh();
                    choose(result.id);
                  })
                }
              >
                Duplicate report
              </button>
              <button
                disabled={!!busy}
                onClick={() =>
                  void run("Updating report", async () => {
                    await reportRequest("archive", {
                      id,
                      archived: !detail?.report.archived,
                    });
                    await refresh();
                    setDetail(
                      await reportRequest<ReportDetail>("read", { id }),
                    );
                  })
                }
              >
                {detail?.report.archived
                  ? "Restore from archive"
                  : "Archive report"}
              </button>
              <button
                disabled={!!busy}
                onClick={() => setPendingChange({ kind: "delete", value: id })}
              >
                Delete report
              </button>
            </details>
          )}
        </aside>
      </div>
      {revision && previewOpen && (
        <section
          ref={previewElement}
          tabIndex={-1}
          className="report-preview-section"
        >
          <div className="form-actions">
            <h2>Version {revision.number}</h2>
            <button onClick={() => setPreviewOpen(false)}>Close preview</button>
          </div>
          <ReportPreview
            document={revision.document}
            photo={(id) => photoUrls[id]}
          />
        </section>
      )}
      {pendingChange && (
        <Modal
          title={
            pendingChange.kind === "delete"
              ? "Delete this report?"
              : pendingChange.kind === "vehicle"
                ? "Change cars?"
                : "Open another report?"
          }
          onClose={() => setPendingChange(null)}
        >
          <p>
            {pendingChange.kind === "delete"
              ? "The report, saved versions and sharing links will be removed. Downloaded PDFs and sent emails cannot be recalled."
              : pendingChange.kind === "vehicle"
                ? "Selected records, observations and vehicle notes will be cleared. The saved report stays unchanged until you save."
                : "Your unfinished draft is kept in this tab."}
          </p>
          <div className="form-actions">
            <button
              className="button outline"
              onClick={() => setPendingChange(null)}
            >
              Keep editing
            </button>
            <button
              className="button primary"
              onClick={() => {
                const change = pendingChange;
                setPendingChange(null);
                if (change.kind === "report") choose(change.value, true);
                else if (change.kind === "vehicle") car(change.value, true);
                else
                  void run("Deleting report", async () => {
                    await reportRequest("delete", { id: change.value });
                    saved.current = JSON.stringify(input);
                    setBaseline(saved.current);
                    await refresh();
                    choose("", true);
                  });
              }}
            >
              {pendingChange.kind === "delete"
                ? "Delete report"
                : pendingChange.kind === "vehicle"
                  ? "Change car"
                  : "Open report"}
            </button>
          </div>
        </Modal>
      )}
      {sendDialog && (
        <Modal
          title="Review your report email"
          onClose={() => setSendDialog(null)}
        >
          <p>
            <strong>To:</strong>{" "}
            {sendDialog.recipient_name
              ? sendDialog.recipient_name + " <" + sendDialog.recipient + ">"
              : sendDialog.recipient}
          </p>
          <p>
            <strong>Vehicle:</strong> {revision?.document.vehicle.label}
          </p>
          <p>
            <strong>Report:</strong> {revision?.document.title} · Version{" "}
            {revision?.number}
          </p>
          <p>
            <strong>Message:</strong>{" "}
            {sendDialog.message || "No additional message"}
          </p>
          <p>
            <strong>Included:</strong> {revision?.document.records.length || 0}{" "}
            records · {revision?.document.photos.length || 0} photos ·{" "}
            {revision?.document.vehicle.vin ? "VIN included" : "VIN excluded"} ·{" "}
            {revision?.document.contact
              ? "Contact details included"
              : "Contact details excluded"}
          </p>
          <p>
            The recipient receives a PDF. This request does not book an
            appointment or authorize repairs.
          </p>
          <button
            className="button primary"
            disabled={!!busy}
            onClick={() =>
              void run("Sending report", async () => {
                const value = await reportRequest<ReportDelivery>("send", {
                  id: sendDialog.id,
                  confirm: true,
                });
                setNotice(deliveryLabels[value.status] + ".");
                setSendDialog(null);
                if (id)
                  setDetail(await reportRequest<ReportDetail>("read", { id }));
              })
            }
          >
            Confirm and send to {sendDialog.recipient}
          </button>
          {error && <p role="alert">{error}</p>}
        </Modal>
      )}
    </div>
  );
}

export function SharedVehicleReport({ token }: { token: string }) {
  const [doc, setDoc] = useState<ReportDocument | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [photos, setPhotos] = useState<Record<string, string>>({});
  useEffect(() => {
    const controller = new AbortController();
    let urls: string[] = [];
    void (async () => {
      const result = await reportRequest<{ document: ReportDocument }>(
        "shared/" + token,
        undefined,
        { public: true, signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      setDoc(result.document);
      const entries = await Promise.all(
        result.document.photos.map(async (p) => {
          const blob = await reportRequest<Blob>(
              "shared/" + token + "/photo/" + p.id,
              undefined,
              { public: true, file: true, signal: controller.signal },
            ),
            url = URL.createObjectURL(blob);
          urls.push(url);
          return [p.id, url] as const;
        }),
      );
      if (!controller.signal.aborted) setPhotos(Object.fromEntries(entries));
    })().catch((e) => {
      if (!controller.signal.aborted) setError(message(e));
    });
    return () => {
      controller.abort();
      urls.forEach(URL.revokeObjectURL);
      urls = [];
    };
  }, [token]);
  return (
    <div className="page report-workspace">
      <PageIntro
        eyebrow="PRIVATE VEHICLE REPORT"
        title={doc?.title || "Vehicle report"}
        description="A version selected and shared by the vehicle owner."
      />
      {error && <p role="alert">{error}</p>}
      {!doc && !error && <p role="status">Opening report…</p>}
      {doc && (
        <>
          <div className="form-actions">
            <button
              className="button primary"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void reportRequest<Blob>(
                  "shared/" + token + "/pdf",
                  undefined,
                  { public: true, file: true },
                )
                  .then((blob) => saveReportFile(blob, filename(doc.title)))
                  .catch((e) => setError(message(e)))
                  .finally(() => setBusy(false));
              }}
            >
              Download PDF
            </button>
            <button
              className="button outline"
              disabled={doc.photos.some((p) => !photos[p.id])}
              onClick={() => window.print()}
            >
              Print report
            </button>
          </div>
          <ReportPreview document={doc} photo={(id) => photos[id]} />
        </>
      )}
    </div>
  );
}

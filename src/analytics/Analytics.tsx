"use client";
import { randomId } from "../lib/id";
import { useEffect, useState, useRef } from "react";
import { useApp, db } from "../components/context";
import { beginActivityView, countPublicActivity } from "./activity";
import { sharedArrival } from "../domain/sharing";
import {
  preferences,
  setPreferences,
  emptyPreferences,
  preferenceEvent,
  preferenceKey,
  startRecording,
  stopRecording,
  forgetBrowser,
  browserPrivacySignal,
  type Preferences,
} from "./client";
export function Analytics({
  path,
  privateView = false,
  viewMode = "",
}: {
  path: string;
  privateView?: boolean;
  viewMode?: string;
}) {
  const { authReady, user } = useApp();
  const memberView = useRef("");
  useEffect(() => {
    if (
      !authReady ||
      !user ||
      user.is_anonymous ||
      privateView ||
      navigator.webdriver ||
      !["e34lore.com", "www.e34lore.com"].includes(location.hostname) ||
      /^\/(?:manage|account|garage|reports)(?:\/|$)/.test(path)
    )
      return;
    const key = user.id + ":" + path + ":" + viewMode + ":" + beginActivityView();
    if (memberView.current === key) return;
    memberView.current = key;
    void Promise.resolve(
      db.rpc("record_member_activity", { view_id: randomId() }),
    ).catch(() => {});
  }, [authReady, user, path, viewMode, privateView]);
  useEffect(() => {
    beginActivityView();
    if (/^\/(?:e(?:30|34|36)\/)?(?:reports|garage\/reports)(?:\/|$)/.test(path))
      return;
    countPublicActivity("page_view");
    const channel = sharedArrival(location.href);
    if (channel) countPublicActivity("share_arrival_" + channel);
    if (/^\/(?:e(?:30|34|36)\/)?scanner$/.test(path))
      countPublicActivity("scanner_open");
    const timer = setTimeout(() => {
      if (document.visibilityState === "visible")
        countPublicActivity("engagement");
    }, 15000);
    const error = (event: Event) =>
      countPublicActivity(event.target === window ? "js_error" : "asset_error");
    window.addEventListener("error", error, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("error", error, true);
    };
  }, [path, viewMode]);
  useEffect(() => {
    if (
      /^\/(?:e(?:30|34|36)\/)?(?:reports|garage\/reports)(?:\/|$)/.test(path)
    ) {
      stopRecording();
      return;
    }
    let live = true,
      cleanup: undefined | (() => void);
    const run = () => {
      cleanup?.();
      stopRecording();
      if (authReady)
        void startRecording(path, !privateView)
          .then((dispose) => {
            if (live) cleanup = dispose;
            else dispose();
          })
          .catch(() => {});
    };
    run();
    const storage = (e: StorageEvent) => {
      if (e.key === preferenceKey || e.key === null) run();
    };
    window.addEventListener(preferenceEvent, run);
    window.addEventListener("storage", storage);
    return () => {
      live = false;
      cleanup?.();
      stopRecording();
      window.removeEventListener(preferenceEvent, run);
      window.removeEventListener("storage", storage);
    };
  }, [path, privateView, authReady]);
  return null;
}
export function AnalyticsPreferences() {
  const [prefs, setPrefs] = useState<Preferences>(emptyPreferences),
    [enabled, setEnabled] = useState(false),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const update = () => setPrefs(preferences());
    update();
    window.addEventListener(preferenceEvent, update);
    db.rpc("analytics_public_config").then(({ data }) =>
      setEnabled(data?.enabled === true),
    );
    return () => window.removeEventListener(preferenceEvent, update);
  }, []);
  const change = (
    key: "traffic" | "search" | "performance",
    value: boolean,
  ) => {
    const next = { ...prefs, [key]: value };
    if (!next.traffic) {
      next.search = false;
      next.performance = false;
    }
    setPrefs(next);
    setPreferences(next);
  };
  return (
    <div className="analytics-preferences">
      <h3>Website activity measurements</h3>
      <p>
        {enabled
          ? browserPrivacySignal() ? "Browser-linked measurements are off because your browser requests privacy protection." : "These measurements run automatically unless you turn them off. Your saved choices are respected."
          : "Expanded visit measurements are not active. Changing a preference does not enable a disabled measurement service."}
      </p>
      <p>
        When enabled, a random browser identifier lasts 30 days.
        Public pages and interactions are kept for 90 days, with sessions ending
        after 30 minutes of inactivity or four hours. This identifies a browser,
        not a person. Private account, garage, support and management pages are
        excluded.
      </p>
      {(
        [
          [
            "traffic",
            "Public pages and interactions",
            "Page views, technical content, workshop selections, scanner actions and result counts (never photos, OCR text or VINs), approximate browser/device, referring website domain and registered campaign codes. No account IDs, IP addresses, precise location or camera movements.",
          ],
          [
            "search",
            "Technical search topics",
            "Only recognized technical words, selected model and result counts. Raw searches, unmatched numbers, emails, VINs and unknown words are discarded. Requires public-page measurements.",
          ],
          [
            "performance",
            "Performance and failure counts",
            "Core Web Vitals, model-loading time and predefined error categories on public pages. No error messages, stack traces, photographs or private URLs. Requires public-page measurements.",
          ],
        ] as const
      ).map(([key, label, description]) => (
        <div className="privacy-choice" key={key}>
          <label>
            <input
              type="checkbox"
              checked={prefs[key]}
              disabled={!enabled || browserPrivacySignal() || (key !== "traffic" && !prefs.traffic)}
              onChange={(e) => change(key, e.target.checked)}
            />
            {label}
          </label>
          <p>{description}</p>
        </div>
      ))}
      <p>
        Turning these off stops browser-linked measurements. Anonymous page and action totals remain separate. The identifier stays on this device
        until its 30-day expiry so you can still request deletion. To remove its
        already collected visit history, use the button below before clearing
        browser data. History without a remaining identifier expires within 90
        days. Deletion keeps a hashed marker for 31 days to stop queued retries
        from recreating history. Blocking analytics does not affect your account
        or access to references.
      </p>
      <button
        className="button outline"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMessage("");
          try {
            await forgetBrowser();
            setPrefs(emptyPreferences);
            setMessage(
              "This browser’s visit history was removed and browser-linked measurements are off.",
            );
          } catch (e) {
            setMessage(e instanceof Error ? e.message : "Please try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        Remove this browser’s visit history
      </button>
      <p role="status">{message}</p>
    </div>
  );
}

export function MemberActivityPreferences() {
  const { user } = useApp();
  if (!user || user.is_anonymous) return null;
  if (!user.email_confirmed_at)
    return (
      <p>
        Confirm your email to manage account activity reporting. Unconfirmed
        accounts are not included.
      </p>
    );
  return <ConfirmedMemberActivityPreferences key={user.id} />;
}
function ConfirmedMemberActivityPreferences() {
  const [value, setValue] = useState<boolean | null>(null),
    [busy, setBusy] = useState(false),
    [revision, setRevision] = useState(0),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.resolve(
      db.rpc("member_activity_choice").abortSignal(AbortSignal.timeout(8000)),
    ).then(
      ({ data, error }) => {
        if (!active) return;
        if (error)
          setError("Your reporting preference could not load. Try again.");
        else setValue(data === true);
      },
      () => {
        if (active)
          setError("Your reporting preference could not load. Try again.");
      },
    );
    return () => {
      active = false;
    };
  }, [revision]);
  return (
    <div>
      <h3>Account activity totals</h3>
      <p>
        Signed-in visits contribute to private, combined activity and
        return-visit reports. No page history, IP address, VIN or photo is
        stored with these totals. Turning this off also removes your retained
        activity days.
      </p>
      {error && (
        <p role="alert">
          {error}{" "}
          {value === null && (
            <button
              className="text-link"
              onClick={() => {
                setError("");
                setRevision((v) => v + 1);
              }}
            >
              Try again
            </button>
          )}
        </p>
      )}
      <label>
        <input
          type="checkbox"
          checked={value === true}
          disabled={busy || value === null}
          onChange={async (e) => {
            const enabled = e.target.checked;
            setBusy(true);
            setError("");
            try {
              const r = await db
                .rpc("member_activity_choice", { enabled })
                .abortSignal(AbortSignal.timeout(8000));
              if (r.error) throw r.error;
              setValue(r.data === true);
            } catch {
              setError("Your reporting preference could not save. Try again.");
            } finally {
              setBusy(false);
            }
          }}
        />
        Include my account in activity totals
      </label>
    </div>
  );
}

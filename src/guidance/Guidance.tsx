"use client";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Check, ChevronDown, CircleHelp, X } from "lucide-react";
import { db, useApp } from "../components/context";
import { DocumentLink } from "../components/DocumentLink";
import { commercialFeaturesEnabled } from "../site/site-use";
import { Modal, PageIntro } from "../components/common";
import {
  featureActivityEvent,
  type FeatureActivity,
} from "../lib/feature-activity";
import {
  guideById,
  guides,
  guideFits,
  guideHref,
  isGuideId,
  stepMatches,
  type GuideId,
} from "./tasks";
import {
  guideComplete,
  markStep,
  mergeGuidance,
  normalizeGuidance,
  readActive,
  readGuidance,
  saveActive,
  saveGuidance,
  type ActiveGuide,
  type GuidanceState,
} from "./state";
import { guidanceMetric } from "./analytics";

function useProgress(account: string) {
  const [state, setState] = useState(() => readGuidance(account));
  const [sync, setSync] = useState(
    account ? "Checking account progress…" : "Progress stays on this device.",
  );
  const [ready, setReady] = useState(!account),
    [dirty, setDirty] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const current = useRef(state),
    edits = useRef(0);
  useLayoutEffect(() => {
    current.current = state;
  }, [state]);
  useEffect(() => {
    if (!account) return;
    let alive = true;
    const controller = new AbortController(),
      before = edits.current;
    db.rpc("guidance_account", { operation: "read", payload: {} })
      .abortSignal(controller.signal)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) {
          setSync(
            "Progress is kept on this device. Account sync is unavailable.",
          );
          return;
        }
        const remote = data?.preferences
          ? normalizeGuidance(data.preferences)
          : null;
        const merged = remote
          ? mergeGuidance(current.current, remote)
          : current.current;
        if (remote && edits.current === before) merged.enabled = remote.enabled;
        setState(merged);
        saveGuidance(account, merged);
        setDirty(
          edits.current !== before ||
            (JSON.stringify(merged) !== JSON.stringify(remote) &&
              Object.keys(merged.progress).length > 0),
        );
        setReady(true);
        setSync("Progress syncs with your account.");
      });
    return () => {
      alive = false;
      controller.abort();
    };
  }, [account, attempt]);
  useEffect(() => {
    if (!account || !ready || !dirty) return;
    let alive = true;
    const version = edits.current;
    void db
      .rpc("guidance_account", {
        operation: "save",
        payload: { preferences: state },
      })
      .then(({ error }) => {
        if (!alive) return;
        if (error)
          setSync(
            "Progress is kept on this device. Account sync is unavailable.",
          );
        else {
          setSync("Progress saved to your account.");
          if (edits.current === version) setDirty(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [account, ready, dirty, state]);
  const change = useCallback(
    (fn: (s: GuidanceState) => GuidanceState) => {
      edits.current++;
      const next = fn(current.current);
      current.current = next;
      saveGuidance(account, next);
      setState(next);
      setDirty(true);
    },
    [account],
  );
  return { state, change, sync, retry: () => setAttempt((n) => n + 1) };
}

function useGuideTarget(
  target: string | undefined,
  route: string,
  revision: number,
  fallbackTarget?: string,
) {
  const element = useRef<HTMLElement | null>(null);
  const [status, setStatus] = useState<"waiting" | "ready" | "missing">(
    "waiting",
  );
  const [top, setTop] = useState(false);
  useEffect(() => {
    if (!target) return;
    let observer: MutationObserver | undefined,
      frame = 0;
    const clear = () => {
      element.current?.removeAttribute("data-guide-highlight");
      element.current = null;
    };
    const position = () => {
      frame = 0;
      const r = element.current?.getBoundingClientRect();
      if (r) setTop(r.top > window.innerHeight * 0.55);
    };
    const update = () => {
      if (!frame) frame = requestAnimationFrame(position);
    };
    const find = () => {
      let next = document.querySelector<HTMLElement>(
        `[data-guide="${target}"]`,
      );
      if (
        (!next?.getClientRects().length ||
          next.matches(":disabled,[aria-busy=true]")) &&
        fallbackTarget
      )
        next = document.querySelector<HTMLElement>(
          `[data-guide="${fallbackTarget}"]`,
        );
      if (
        !next?.getClientRects().length ||
        next.matches(":disabled,[aria-busy=true]")
      )
        return false;
      clear();
      element.current = next;
      next.setAttribute("data-guide-highlight", "true");
      setStatus("ready");
      position();
      observer?.disconnect();
      return true;
    };
    const initial = requestAnimationFrame(() => {
      setStatus("waiting");
      if (!find()) {
        observer = new MutationObserver(find);
        observer.observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["disabled", "aria-busy", "open", "data-guide"],
        });
      }
    });
    const timer = setTimeout(() => {
      observer?.disconnect();
      if (!element.current) setStatus("missing");
    }, 10000);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(initial);
      observer?.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update);
      clear();
    };
  }, [target, route, revision, fallbackTarget]);
  const show = () => {
    const e = element.current;
    if (!e) return;
    e.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
    const focus = e.matches("button,input,select,a,summary")
      ? e
      : e.querySelector<HTMLElement>(
          "button:not(:disabled),input:not(:disabled),select:not(:disabled),a,summary",
        );
    focus?.focus({ preventScroll: true });
  };
  return { status, top, show };
}

export default function Guidance({
  account,
  route,
  menu,
  onCloseMenu,
}: {
  account: string;
  route: string;
  menu: boolean;
  onCloseMenu: () => void;
}) {
  const { series } = useApp();
  const { state, change, sync, retry } = useProgress(account);
  const [active, setActive] = useState<ActiveGuide | null>(() =>
    readActive(account),
  );
  const [collapsed, setCollapsed] = useState(false),
    [revision, setRevision] = useState(0);
  const [finished, setFinished] = useState<{ skipped: boolean } | null>(null);
  const [driveHint, setDriveHint] = useState(""),
    [driveMode, setDriveMode] = useState(0);
  const [driveSettings, setDriveSettings] = useState(false);
  const live = useRef(active),
    advanced = useRef(false);
  const lastPark = useRef(0);
  const card = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    live.current = active;
    advanced.current = false;
    saveActive(account, active);
  }, [account, active]);
  const start = useCallback(
    (id: GuideId, navigate = true) => {
      const next: ActiveGuide = {
        id,
        step: 0,
        series,
        done: 0,
        skipped: 0,
        startedAt: Date.now(),
        firstAction: false,
      };
      setActive(next);
      saveActive(account, next);
      setFinished(null);
      setCollapsed(false);
      guidanceMetric("start", id, series);
      onCloseMenu();
      if (!guideFits(id, route) && navigate)
        location.assign(guideHref(id, series));
      else if (id === "first-drive" || id === "drive-explore")
        window.dispatchEvent(
          new CustomEvent("e34-driving-settings", {
            detail: { compact: id === "first-drive" },
          }),
        );
    },
    [account, onCloseMenu, route, series],
  );
  useEffect(() => {
    const url = new URL(location.href),
      id = url.searchParams.get("guide");
    if (!isGuideId(id)) return;
    url.searchParams.delete("guide");
    history.replaceState(
      history.state,
      "",
      url.pathname + url.search + url.hash,
    );
    if (!live.current || live.current.id !== id) start(id, false);
  }, [start]);
  const stop = useCallback(() => {
    if (card.current?.contains(document.activeElement)) {
      const driving =
        live.current?.id === "first-drive" ||
        live.current?.id === "drive-explore";
      document
        .querySelector<HTMLElement>(
          driving ? '[data-guide="drive-start"]' : "[data-guide-help-button]",
        )
        ?.focus({ preventScroll: true });
    }
    if (live.current)
      guidanceMetric(
        "close",
        live.current.id,
        live.current.series,
        live.current.step,
      );
    setActive(null);
    saveActive(account, null);
    setFinished(null);
  }, [account]);
  useEffect(() => {
    if (!active) return;
    const escape = (e: KeyboardEvent) => {
      if (Date.now() - lastPark.current < 250) return;
      if (
        (active.id === "first-drive" || active.id === "drive-explore") &&
        document.querySelector(
          '[data-guide="drive-start"][aria-label="Park miniature car"]',
        )
      )
        return;
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) stop();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [active, stop]);
  const advance = useCallback(
    (skipped = false, actual = false) => {
      const a = live.current;
      if (!a || advanced.current) return;
      advanced.current = true;
      const guide = guideById(a.id)!;
      change((old) => markStep(old, a.id, a.step, skipped));
      guidanceMetric(
        skipped ? "skip" : actual ? "action" : "review",
        a.id,
        a.series,
        a.step,
        Date.now() - (a.startedAt || Date.now()),
      );
      const firstAction =
        actual &&
        !a.firstAction &&
        guide.steps[a.step].events?.[0] !== "drive_start";
      if (firstAction)
        guidanceMetric(
          "first_action",
          a.id,
          a.series,
          a.step,
          Date.now() - (a.startedAt || Date.now()),
        );
      const next = {
        ...a,
        firstAction: a.firstAction || firstAction,
        done: skipped ? a.done : a.done | (1 << a.step),
        skipped: skipped ? a.skipped | (1 << a.step) : a.skipped,
      };
      if (a.step + 1 < guide.steps.length) {
        const following = { ...next, step: a.step + 1 };
        saveActive(account, following);
        setActive(following);
      } else {
        guidanceMetric(next.skipped ? "end" : "finish", a.id, a.series);
        setFinished({ skipped: !!next.skipped });
        setActive(null);
        saveActive(account, null);
      }
      setCollapsed(false);
    },
    [account, change],
  );
  const applicable = !!active && guideFits(active.id, route);
  useEffect(() => {
    if (!active || !applicable || menu || !state.enabled) return;
    const interacted = (event: Event) => {
      const e = event.target;
      if (!(e instanceof Element)) return;
      const target = e.closest<HTMLElement>("[data-guide]");
      const id = target?.dataset.guide;
      const input =
        e instanceof HTMLInputElement ||
        e instanceof HTMLTextAreaElement ||
        e instanceof HTMLSelectElement
          ? e
          : null;
      const name =
        event.type === "change" && id === "model-camera"
          ? "camera_preset"
          : event.type === "change" && id === "maintenance-vehicle"
            ? "maintenance_vehicle"
            : event.type === "click" &&
                id === "maintenance-tabs" &&
                e.closest("button")
              ? "maintenance_tab"
              : event.type === "input" &&
                  id === "community-search" &&
                  input &&
                  input.value.trim().length >= 2
                ? "community_search"
                : event.type === "input" &&
                    id === "community-compose" &&
                    input &&
                    input.value.trim().length >= 20
                  ? "community_draft"
                  : "";
      if (name)
        window.dispatchEvent(
          new CustomEvent(featureActivityEvent, {
            detail: { name, target: "" },
          }),
        );
    };
    for (const type of ["input", "change", "click"])
      document.addEventListener(type, interacted);
    return () => {
      for (const type of ["input", "change", "click"])
        document.removeEventListener(type, interacted);
    };
  }, [active, applicable, menu, state.enabled]);
  useEffect(() => {
    if (!active || !applicable || menu || !state.enabled) return;
    const guide = guideById(active.id)!,
      step = guide.steps[active.step];
    const handler = (event: Event) => {
      const data = (event as CustomEvent<FeatureActivity>).detail;
      if (data?.name === "drive_park") lastPark.current = Date.now();
      if (data?.name === "drive_bindings") {
        setDriveHint(data.target);
        setDriveMode(data.value ?? 0);
      }
      if (data?.name === "drive_settings") {
        setDriveSettings(data.target === "open");
        setRevision((v) => v + 1);
      }
      if (data?.name === "catalog_context") setRevision((v) => v + 1);
      if (stepMatches(step, data)) advance(false, true);
    };
    window.addEventListener(featureActivityEvent, handler);
    window.dispatchEvent(new Event("e34-guidance-bindings"));
    return () => window.removeEventListener(featureActivityEvent, handler);
  }, [active, applicable, menu, state.enabled, advance]);
  const guide = active ? guideById(active.id)! : null,
    step = guide && active ? guide.steps[active.step] : null;
  const controlTarget =
    step?.target &&
    ["drive-pedals", "drive-steer"].includes(step.target) &&
    (driveMode === 0 ||
      driveMode === 3 ||
      (step.target === "drive-steer" && driveMode === 2))
      ? "drive-keyboard"
      : step?.target;
  const target = useGuideTarget(
    !menu && applicable && state.enabled ? controlTarget : undefined,
    route,
    revision,
    !menu && applicable && state.enabled ? step?.fallbackTarget : undefined,
  );
  const driving =
    !!active && (active.id === "first-drive" || active.id === "drive-explore");
  const primaryIds: GuideId[] = [
    "workshop",
    "catalog",
    "scanner",
    "first-drive",
  ];
  const choice = (g: (typeof guides)[number]) => (
    <button key={g.id} disabled={!state.enabled} onClick={() => start(g.id)}>
      <strong>
        {g.title}
        {guideComplete(state, g.id) && (
          <Check size={16} aria-label="Completed" />
        )}
      </strong>
      <span>{g.description}</span>
    </button>
  );
  return (
    <>
      {menu && (
        <Modal title="Help and guided tasks" onClose={onCloseMenu}>
          <p>
            Choose what you want to do. Guides use the real controls and can be
            closed at any time.
          </p>
          {active && (
            <button className="button outline" onClick={onCloseMenu}>
              Continue {guide?.title}
            </button>
          )}
          <div className="guidance-choices">
            {primaryIds.map((id) => choice(guideById(id)!))}
          </div>
          <details className="guidance-other-tasks">
            <summary>More guided tasks</summary>
            <div className="guidance-choices">
              {guides.filter((g) => !primaryIds.includes(g.id)).map(choice)}
            </div>
          </details>
          <label className="guidance-preference">
            <input
              type="checkbox"
              checked={state.enabled}
              onChange={(e) => {
                const enabled = e.target.checked;
                change((s) => ({ ...s, enabled }));
                if (!enabled) stop();
              }}
            />
            Enable interactive guides
          </label>
          <p className="muted">{sync}</p>
          {account && sync.includes("unavailable") && (
            <button className="button outline" onClick={retry}>
              Retry account sync
            </button>
          )}
          <p>
            <DocumentLink href="/help" onClick={onCloseMenu}>
              All help and feature links
            </DocumentLink>{" "}
            ·{" "}
            <DocumentLink href="/support" onClick={onCloseMenu}>
              Contact support
            </DocumentLink>
          </p>
        </Modal>
      )}
      {!menu && state.enabled && active && guide && step && (
        <aside
          ref={card}
          className={`guidance-card${target.top ? " at-top" : ""}${driving ? " for-driving" : ""}${driveSettings && driving ? " with-driving-settings" : ""}${collapsed ? " is-collapsed" : ""}`}
          aria-label={guide.title + " guide"}
          data-driving-hit={driving || undefined}
          data-driving-lesson={active.id === "first-drive" || undefined}
        >
          <header>
            <button
              type="button"
              className="guidance-card-title"
              onClick={() => setCollapsed((v) => !v)}
              aria-expanded={!collapsed}
            >
              <CircleHelp size={17} />
              <span>
                {guide.title} · {active.step + 1}/{guide.steps.length}
              </span>
              <ChevronDown size={15} />
            </button>
            <button type="button" aria-label="Close guide" onClick={stop}>
              <X size={18} />
            </button>
          </header>
          {!collapsed && (
            <>
              <h2>{step.title}</h2>
              <p aria-live="polite">{step.text}</p>
              {driving && driveHint && (
                <p className="guidance-bindings">{driveHint}</p>
              )}
              {!account &&
                (active.id === "maintenance" ||
                  (active.id === "community" && active.step > 0)) && (
                  <p>
                    Sign in to use{" "}
                    {active.id === "maintenance"
                      ? "your private service records"
                      : "the discussion editor"}
                    .{" "}
                    <a
                      href={
                        "/account?next=" +
                        encodeURIComponent(
                          guideHref(active.id, active.series) +
                            (guideHref(active.id, active.series).includes("?")
                              ? "&"
                              : "?") +
                            "guide=" +
                            active.id,
                        )
                      }
                    >
                      Sign in and continue
                    </a>
                  </p>
                )}
              {!applicable ? (
                <p>
                  This guide is paused while you use another page.{" "}
                  <a href={guideHref(active.id, active.series)}>
                    Open {guide.title.toLowerCase()}
                  </a>
                  .
                </p>
              ) : target.status === "missing" ? (
                <p role="status">
                  The control is not available yet. Choose a reference or job,
                  or{" "}
                  <button
                    className="text-link"
                    onClick={() => setRevision((v) => v + 1)}
                  >
                    check again
                  </button>
                  .
                </p>
              ) : (
                target.status === "waiting" && (
                  <small role="status">Waiting for the page controls…</small>
                )
              )}
              <div className="guidance-card-actions">
                {applicable && target.status === "ready" && (
                  <button
                    type="button"
                    onClick={() => {
                      target.show();
                      setCollapsed(true);
                    }}
                  >
                    Show control
                  </button>
                )}
                {step.read && applicable && (
                  <button
                    type="button"
                    className="primary"
                    disabled={!!step.target && target.status !== "ready"}
                    onClick={() => advance(false, false)}
                  >
                    Continue
                  </button>
                )}
                <button type="button" onClick={() => advance(true)}>
                  Skip step
                </button>
              </div>
            </>
          )}
        </aside>
      )}
      {!menu && finished && (
        <aside className="guidance-card guidance-finished" role="status">
          <strong>Guide finished</strong>
          <p>
            {finished.skipped
              ? "Some steps were skipped. You can try them later from Help."
              : "You can repeat this guide or choose another from Help."}
          </p>
          <button className="button outline" onClick={() => setFinished(null)}>
            Close
          </button>
        </aside>
      )}
    </>
  );
}

export function HelpPage() {
  const { series } = useApp();
  return (
    <div className="page guidance-home">
      <PageIntro
        eyebrow="E34 LORE / HELP"
        title="Find your way around."
        description="Choose a task, or go straight to the reference you need."
      />
      <div className="guidance-task-grid">
        {guides.map((g) => (
          <article key={g.id}>
            <h2>{g.title}</h2>
            <p>{g.description}</p>
            <DocumentLink
              className="button outline"
              href={
                guideHref(g.id, series) +
                (guideHref(g.id, series).includes("?") ? "&" : "?") +
                "guide=" +
                g.id
              }
            >
              Try the guide
            </DocumentLink>
            <DocumentLink href={guideHref(g.id, series)}>
              Open without a guide
            </DocumentLink>
          </article>
        ))}
      </div>
      <section>
        <h2>More of the site</h2>
        <div className="guidance-more">
          <DocumentLink href="/quick-reference">
            Fluids, fuses and service points
          </DocumentLink>
          <DocumentLink href="/electrical">
            Wiring diagrams and harness routes
          </DocumentLink>
          <DocumentLink href="/manual">
            Factory procedures and manual pages
          </DocumentLink>
          <DocumentLink href="/parts/interchange">
            Replacement numbers and fitment evidence
          </DocumentLink>
          <DocumentLink href="/community/specialists">
            Local workshops, maps and shop reviews
          </DocumentLink>
          <DocumentLink href="/community/garages">
            Published member garages and restoration journals
          </DocumentLink>
          <DocumentLink href="/garage/vins">
            Private VIN registry and basic lookup
          </DocumentLink>
          <DocumentLink href="/garage/maintenance?tab=settings">
            Notification settings and push devices
          </DocumentLink>
          <DocumentLink href="/app">Install the browser app</DocumentLink>
          {commercialFeaturesEnabled && <DocumentLink href="/sponsors">Business sponsorships</DocumentLink>}
          <DocumentLink href="/roadmap">
            Current coverage and what comes next
          </DocumentLink>
          <DocumentLink href="/account">
            Account, privacy and sign-in settings
          </DocumentLink>
        </div>
      </section>
      <section>
        <h2>Using a reference car</h2>
        <p>
          You can explore without owning a BMW or entering a VIN. The selected
          3D reference is an illustration of one configuration. Check the
          catalog conditions and the manual for the car you are repairing.
        </p>
        <h2>Your records and photos</h2>
        <p>
          My Garage is private. Publishing a build, journal or community post is
          a separate action. A scanner sample never becomes an owner photo.
          Photo-library sharing and notifications are choices you make in their
          own settings.
        </p>
        <DocumentLink href="/support">
          Ask for help or report a problem
        </DocumentLink>
      </section>
    </div>
  );
}

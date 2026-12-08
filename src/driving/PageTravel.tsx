"use client";
import { featureActivity } from "../lib/feature-activity";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { FormEvent } from "react";
import { flushSync } from "react-dom";
import type { Series } from "../series/registry";
import {
  adjacentDrivingPage,
  drivingPages,
  drivingSessionId,
  drivingPageIndex,
  drivingRoute,
  drivingNavigationPage,
  type DriveDirection,
  type DrivePage,
  type PageRoute,
} from "./page-travel";
import {trackPageKey} from './track-world';

type Travel = {
  setDrivingPresent: (present: boolean) => void;
  navigate: (href: string) => boolean;
  pageKey:string|null;
  pageName:string;
  neighbor: (direction: DriveDirection) => DrivePage | null;
  prepare: (direction: DriveDirection) => void;
  cross: (direction: DriveDirection, signal: AbortSignal) => Promise<boolean>;
  canLeave: () => boolean;
  readView: (key: string) => unknown;
  rememberView: (key: string, value: unknown) => void;
};
export const PageTravelContext = createContext<Travel | null>(null);
export const usePageTravel = () => useContext(PageTravelContext);
const marker = "e34DrivingPage";

export function useDrivenPage(
  initial: PageRoute,
  series: Series,
  preload: (page: DrivePage) => Promise<unknown>,
  account = "guest",
) {
  const [override, setOverride] = useState<PageRoute | null>(null);
  const [direction, setDirection] = useState<DriveDirection | 0>(0);
  const stableInitial = useMemo(
    () => ({
      path: initial.path,
      query: initial.query,
      platformHome: initial.platformHome,
    }),
    [initial.path, initial.query, initial.platformHome],
  );
  const route = override || stableInitial;
  const current = useRef(route);
  useLayoutEffect(() => {
    current.current = route;
  }, [route]);
  const session = useRef("");
  const drivingPresent = useRef(false);
  const setDrivingPresent = useCallback((present: boolean) => {
    drivingPresent.current = present;
  }, []);
  const edits = useRef(new Set<HTMLElement>());
  const visited = useRef(new Map<string, DrivePage>());
  const views = useRef(new Map<string, unknown>());
  const readView = useCallback((key: string) => views.current.get(key), []);
  const rememberView = useCallback((key: string, value: unknown) => {
    views.current.delete(key);
    views.current.set(key, value);
    if (views.current.size > 8)
      views.current.delete(views.current.keys().next().value!);
  }, []);
  useEffect(() => {
    visited.current.clear();
    views.current.clear();
    edits.current.clear();
  }, [account]);
  const mounted = useRef(true);
  const preparing = useRef(new Map<string, Promise<unknown>>());
  const pending = useRef<{
    page: DrivePage;
    direction: DriveDirection;
    scroll:number;
    resolve: (ok: boolean) => void;
  } | null>(null);
  const canLeave = useCallback(
    () =>
      !document.querySelector(
        '#main [data-driving-saving="true"], dialog[open], [aria-modal="true"]',
      ),
    [],
  );
  const neighbor = useCallback(
    (side: DriveDirection) =>
      adjacentDrivingPage(current.current, series, side, visited.current),
    [series],
  );
  const preparePage = useCallback(
    (page: DrivePage) => {
      let promise = preparing.current.get(page.href);
      if (!promise) {
        promise = preload(page).catch((error) => {
          preparing.current.delete(page.href);
          throw error;
        });
        preparing.current.set(page.href, promise);
      }
      return promise;
    },
    [preload],
  );
  const prepare = useCallback(
    (side: DriveDirection) => {
      const page = neighbor(side);
      if (page && canLeave()) void preparePage(page).catch(() => {});
    },
    [neighbor, canLeave, preparePage],
  );
  const crossing = useRef(false);
  const changePage = useCallback(
    async (page: DrivePage, side: DriveDirection | 0, signal: AbortSignal) => {
      if (signal.aborted || crossing.current || !canLeave()) return false;
      const before = current.current;
      crossing.current = true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let interrupted: (() => void) | undefined;
      try {
        await Promise.race([
          preparePage(page),
          new Promise((_, reject) => {
            timer = setTimeout(
              () => reject(Error("Page loading timed out")),
              12000,
            );
          }),
          new Promise<never>((_, reject) => {
            interrupted = () =>
              reject(new DOMException("Page change cancelled", "AbortError"));
            signal.addEventListener("abort", interrupted, { once: true });
          }),
        ]);
        if (
          signal.aborted ||
          !mounted.current ||
          current.current !== before ||
          !canLeave()
        )
          return false;
        for (const field of edits.current) {
          const scope = field.closest("[data-driving-dirty]");
          const value =
            field instanceof HTMLInputElement ||
            field instanceof HTMLTextAreaElement
              ? field.value
              : field.textContent;
          if (!field.isConnected || scope || !value?.trim())
            edits.current.delete(field);
        }
        if (
          (edits.current.size ||
            document.querySelector('#main [data-driving-dirty="true"]')) &&
          !window.confirm(
            "Leave this page? Unsaved text or selected files will be lost.",
          )
        )
          return false;
        if (
          signal.aborted ||
          !mounted.current ||
          current.current !== before ||
          !canLeave()
        )
          return false;
        const changed = new Promise<boolean>((resolve) => {
          let committed = false;
          const commit = () => {
            if (committed) return;
            committed = true;
            if (signal.aborted || !mounted.current) {
              resolve(false);
              return;
            }
            if (!session.current) session.current = drivingSessionId();
            const index = drivingPageIndex(before);
            const parent = drivingPages(series)[index];
            if (parent)
              visited.current.set(series + ":" + index, {
                ...parent,
                href: location.pathname + location.search,
              });
            history.replaceState(
              {
                ...history.state,
                [marker]: {
                  session: session.current,
                  href: location.pathname + location.search,
                  title: document.title,
                  scroll: window.scrollY,
                },
              },
              "",
            );
            history.pushState(
              {
                [marker]: {
                  session: session.current,
                  href: page.href,
                  title: page.label + " · E34 Lore",
                  scroll: 0,
                },
              },
              "",
              page.href,
            );
            if (!side) window.dispatchEvent(new Event("e34-driving-page-click"));
            pending.current = { page, direction: side || 1, resolve,scroll:side ? window.scrollY : 0 };
            flushSync(() => {
              setDirection(side);
              setOverride(drivingRoute(page.href));
            });
          };
          commit();
        });
        return await changed;
      } finally {
        clearTimeout(timer);
        if (interrupted) signal.removeEventListener("abort", interrupted);
        crossing.current = false;
      }
    },
    [canLeave, preparePage, series],
  );
  const cross = useCallback((side: DriveDirection, signal: AbortSignal) => {
    const page = neighbor(side);
    return page ? changePage(page, side, signal) : Promise.resolve(false);
  }, [neighbor, changePage]);
  const navigate = useCallback((href: string) => {
    if (!drivingPresent.current || crossing.current) return false;
    const page = drivingNavigationPage(href, location.href, series);
    if (!page || drivingPageIndex(current.current) < 0) return false;
    void changePage(page, 0, new AbortController().signal).catch(() => {
      location.assign(page.href);
    });
    return true;
  }, [changePage, series]);
  useLayoutEffect(() => {
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    document.title = next.page.label + " · E34 Lore";
    featureActivity("drive_page");
    const canonical = document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (canonical) canonical.href = location.origin + location.pathname;
    edits.current.clear();
    window.scrollTo({ top: next.scroll, behavior: "instant" });
    requestAnimationFrame(() => next.resolve(mounted.current));
  }, [route]);
  useEffect(() => {
    mounted.current = true;
    const back = (event: PopStateEvent) => {
      const saved = event.state?.[marker];
      if (
        !session.current ||
        saved?.session !== session.current ||
        saved.href !== location.pathname + location.search
      )
        return;
      if (drivingPageIndex(drivingRoute(saved.href)) < 0) return;
      // This history entry belongs to the persistent driving workspace.
      event.stopImmediatePropagation();
      document.title = saved.title;
      const canonical = document.querySelector<HTMLLinkElement>(
        'link[rel="canonical"]',
      );
      if (canonical) canonical.href = location.origin + location.pathname;
      edits.current.clear();
      setDirection(0);
      setOverride(drivingRoute(saved.href));
      requestAnimationFrame(() =>
        window.scrollTo({
          top: Number(saved.scroll) || 0,
          behavior: "instant",
        }),
      );
      window.dispatchEvent(new Event("e34-driving-page-history"));
    };
    window.addEventListener("popstate", back, true);
    return () => {
      mounted.current = false;
      pending.current?.resolve(false);
      pending.current = null;
      window.removeEventListener("popstate", back, true);
    };
  }, []);
  function noteEdit(event: FormEvent<HTMLElement>) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.closest("[data-driving-dirty]")) return;
    const form = target.closest("form");
    if (
      target.isContentEditable ||
      target instanceof HTMLTextAreaElement ||
      (form &&
        form.method.toLowerCase() !== "get" &&
        target instanceof HTMLInputElement &&
        ["text", "email", "tel", "url", "number", "password"].includes(
          target.type,
        )) ||
      (target instanceof HTMLInputElement && target.type === "file")
    )
      edits.current.add(target);
  }
  return {
    route,
    direction,
    noteEdit,
    travel: {
      setDrivingPresent,
      navigate,
      pageKey:trackPageKey(route,series),
      pageName:({repairs:'Repair walkthroughs',guides:'Repair guide',manual:'Service manual',electrical:'Wiring & Electrical','quick-reference':'Quick reference',encyclopedia:'Encyclopedia',resources:'Sources & coverage'} as Record<string,string>)[route.path[0]]||drivingPages(series)[drivingPageIndex(route)]?.label||'This page',
      neighbor,
      prepare,
      cross,
      canLeave,
      readView,
      rememberView,
    } satisfies Travel,
  };
}

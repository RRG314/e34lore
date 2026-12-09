"use client";
import { lazy, Suspense, useEffect, useState } from "react";
import { countPublicActivity } from "../analytics/activity";
import { E34ProfileIcon } from "./E34ProfileIcon";
import { useApp } from "../lib/app-state";
import { Flag } from "lucide-react";
import { drivingAccessRequest,drivingStorageKey, type DrivingPanelTab } from "./access";
import { useHydrated } from "../hooks/use-hydrated";
import { usePageTravel } from "./PageTravel";
import "./driving.css";
import {featuredDemo} from '../hero/featured-cars';
const DrivingLayer = lazy(() => import("./DrivingLayer"));
export function DrivingAccess({ section, disabled=false }: { section: string; disabled?: boolean }) {
  const hydrated = useHydrated();
  const setDrivingPresent = usePageTravel()?.setDrivingPresent;
  const { user, authReady } = useApp(),
    account = user && !user.is_anonymous ? user.id : "";
  const [open, setOpen] = useState(false),
    [initialSettings, setInitialSettings] = useState(true),
    [initialTab, setInitialTab] = useState<DrivingPanelTab>("drive");
  const [initialDemo,setInitialDemo]=useState<string>();
  useEffect(() => {
    setDrivingPresent?.(open&&!disabled);
    return () => setDrivingPresent?.(false);
  }, [open, disabled, setDrivingPresent]);
  useEffect(() => {
    if (!authReady||disabled) return;
    if(['1','track'].includes(new URLSearchParams(location.search).get('driving')||''))return;
    try {
      if (
        JSON.parse(
          localStorage.getItem(drivingStorageKey(account)) || localStorage.getItem("e34lore.driving.v1." + (account || "guest")) ||
            "{}",
        ).enabled === true
      ) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Restore the external device preference after hydration.
        setInitialSettings(false);
        setOpen(true);
      }
    } catch {}
  }, [account, authReady, disabled]);
  useEffect(() => {
    if(disabled)return;
    const show = (event?: Event) => {
      const request = drivingAccessRequest(event);
      setInitialSettings(request.settings);
      if (request.tab) setInitialTab(request.tab);
      if(request.demo)setInitialDemo(request.demo);
      setOpen(true);
    };
    const entry = new URLSearchParams(location.search).get("driving");
    if (entry === "1" || entry === "track") {
      show(
        new CustomEvent("e34-driving-settings", {
          detail: { tab: entry === "track" ? "track" : "drive",vehicle:location.pathname.startsWith('/community/cars/demo/')?featuredDemo(location.pathname.split('/')[4])?.model.id:undefined },
        }),
      );
    }
    window.addEventListener("e34-driving-settings", show);
    return () => window.removeEventListener("e34-driving-settings", show);
  }, [disabled]);
  if(disabled)return null;
  return open ? (
    <Suspense
      fallback={
        <div className="driving-access">
          <button onClick={() => setOpen(false)}>Cancel loading</button>
        </div>
      }
    >
      <DrivingLayer
        key={account}
        initialSettings={initialSettings}
        initialTab={initialTab}
        initialDemo={initialDemo}
        section={section}
        close={() => setOpen(false)}
      />
    </Suspense>
  ) : (
    <div className="driving-access" role="group" aria-label="Miniature driving">
      <button
        aria-label="Open miniature car"
        disabled={!hydrated}
        title="Drive a miniature BMW"
        onClick={() => {
          countPublicActivity("driving_open");
          setInitialDemo(undefined);
          setInitialSettings(true);
          setInitialTab("drive");
          setOpen(true);
        }}
      >
        <E34ProfileIcon />
        <span>Drive</span>
      </button>
      <button
        aria-label="Build track"
        disabled={!hydrated}
        title="Add ramps, cones and barriers"
        onClick={() => {
          countPublicActivity("driving_open");
          setInitialDemo(undefined);
          setInitialSettings(true);
          setInitialTab("track");
          setOpen(true);
        }}
      >
        <Flag size={16} />
        <span>Build track</span>
      </button>
    </div>
  );
}
export function DrivingSettingsLink() {
  return (
    <button
      className="button outline"
      onClick={() => window.dispatchEvent(new Event("e34-driving-settings"))}
    >
      Miniature car &amp; driving settings
    </button>
  );
}

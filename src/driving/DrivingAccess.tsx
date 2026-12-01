"use client";
import { lazy, Suspense, useEffect, useState } from "react";
import { countPublicActivity } from "../analytics/activity";
import { E34ProfileIcon } from "./E34ProfileIcon";
import { useApp } from "../lib/app-state";
import "./driving.css";
const DrivingLayer = lazy(() => import("./DrivingLayer"));
export function DrivingAccess({ section }: { section: string }) {
  const { user, authReady } = useApp(),
    account = user && !user.is_anonymous ? user.id : "";
  const [open, setOpen] = useState(false),
    [initialSettings, setInitialSettings] = useState(true);
  useEffect(() => {
    if (!authReady) return;
    try {
      if (
        JSON.parse(
          localStorage.getItem("e34lore.driving.v1." + (account || "guest")) ||
            "{}",
        ).enabled === true
      ) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Restore the external device preference after hydration.
        setInitialSettings(false);
        setOpen(true);
      }
    } catch {}
  }, [account, authReady]);
  useEffect(() => {
    const show = (event?: Event) => {
      setInitialSettings(
        !(event instanceof CustomEvent && event.detail?.compact),
      );
      setOpen(true);
    };
    if (new URLSearchParams(location.search).get("driving") === "1") show();
    window.addEventListener("e34-driving-settings", show);
    return () => window.removeEventListener("e34-driving-settings", show);
  }, []);
  return open ? (
    <Suspense
      fallback={
        <button className="driving-access" onClick={() => setOpen(false)}>
          Cancel loading
        </button>
      }
    >
      <DrivingLayer
        key={account}
        initialSettings={initialSettings}
        section={section}
        close={() => setOpen(false)}
      />
    </Suspense>
  ) : (
    <button
      className="driving-access"
      aria-label="Open miniature car"
      title="Drive a miniature BMW"
      onClick={() => {
        countPublicActivity("driving_open");
        setInitialSettings(true);
        setOpen(true);
      }}
    >
      <E34ProfileIcon />
      <span>Drive</span>
    </button>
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

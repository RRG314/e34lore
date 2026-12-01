"use client";
import {navigateDocument} from "./DocumentLink";
import { useEffect, useState, useCallback, type ReactNode } from "react";
import { db } from "../lib/supabase";
import { demoBackend } from "../lib/backend";
import { AppContext, rememberVehicle } from "../lib/app-state";
import { OwnedCarsProvider } from "../vehicle/use-owned-cars";
export { db } from "../lib/supabase";
export { useApp } from "../lib/app-state";
import { sanitizeVehicle, type Vehicle } from "../data/catalog";
import {
  initialAccountSnapshot,
  observeAccountSession,
} from "../lib/auth-session";
import { defaultSeries, isSeries, seriesDefaultVehicle, seriesDefinitions, type Series } from "../series/registry";
import { seriesAvailable } from '../series/availability';
export function AppProvider({ children, series: routeSeries, seriesEnabled = false }: { children: ReactNode; series?: Series; seriesEnabled?: boolean }) {
  const [rememberedSeries, setRememberedSeries] = useState<Series>(defaultSeries);
  const series = routeSeries ?? rememberedSeries;
  const [selection, setSelection] = useState(() => ({series, vehicle: seriesDefaultVehicle(series)})),
    [account, setAccount] = useState(initialAccountSnapshot),
    [message, setMessage] = useState(""),
    [restoredSeries,setRestoredSeries]=useState<Series | null>(null);
  const vehicle = selection.series === series ? selection.vehicle : seriesDefaultVehicle(series);
  const vehicleReady = restoredSeries === series;
  const { user, authReady, authError, authRevision } = account;
  useEffect(() => {
    return observeAccountSession(db.auth, setAccount);
  }, []);
  useEffect(() => {
    try {
      if (routeSeries) localStorage.setItem('e34lore.series.v1', routeSeries);
      else {
        const saved = localStorage.getItem('e34lore.series.v1');
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Restore the device preference after SSR.
        if (isSeries(saved) && seriesAvailable(saved)) setRememberedSeries(saved);
      }
    } catch { /* Browsing still works when device storage is unavailable. */ }
  }, [routeSeries]);
  // Restore the existing device preference after SSR.
  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(series + ".vehicle.v1") || "null",
      );
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Restore this chassis' own preference after SSR.
      setSelection({series, vehicle: saved && typeof saved.model === 'string' &&
        (!saved.model || seriesDefinitions[series].models.some(model => model.id === saved.model))
        ? sanitizeVehicle(saved) : seriesDefaultVehicle(series)});
    } catch {setSelection({series, vehicle: seriesDefaultVehicle(series)});} finally {setRestoredSeries(series);}
  }, [series]);
  const setVehicle = useCallback((v: Vehicle) => {
    const clean = sanitizeVehicle(v);
    setSelection({series, vehicle: clean});
    rememberVehicle(series, clean);
  }, [series]);
  const selectSeries = useCallback((target: Series) => {
    if (!seriesAvailable(target)) return;
    if (routeSeries && routeSeries !== target) {
      window.location.assign(new URL('/' + target, window.location.origin).href);
      return;
    }
    try { localStorage.setItem('e34lore.series.v1', target); } catch { /* Selection remains usable without browser storage. */ }
    setRememberedSeries(target);
  }, [routeSeries]);
  const toast = useCallback((s: string) => setMessage(s), []);
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => setMessage(""), 6000);
    return () => clearTimeout(id);
  }, [message]);
  const requireAuth = () => {
    if (user && !user.is_anonymous) return true;
    if (demoBackend) {
      toast("Connect a local Supabase instance to save or contribute.");
      return false;
    }
    navigateDocument(
      "/account?next=" +
        encodeURIComponent(window.location.pathname + window.location.search),
    );
    return false;
  };
  return (
    <AppContext.Provider
      value={{
        series, seriesEnabled, vehicle,
        vehicleReady,
        setVehicle,
        selectSeries,
        user,
        authReady,
        authError,
        authRevision,
        toast,
        requireAuth,
      }}
    >
      <OwnedCarsProvider>{children}</OwnedCarsProvider>
      {message && (
        <div role="status" className="toast">
          {message}
          <button
            aria-label="Dismiss notification"
            onClick={() => setMessage("")}
          >
            ×
          </button>
        </div>
      )}
    </AppContext.Provider>
  );
}
export async function saveBookmark(
  kind: "guide" | "part" | "article" | "thread",
  target_id: string,
  title: string,
) {
  const { error } = await db
    .from("bookmarks")
    .upsert(
      { kind, target_id, title },
      { onConflict: "user_id,kind,target_id" },
    );
  if (error) throw error;
}

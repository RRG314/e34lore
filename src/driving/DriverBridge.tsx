"use client";
import { featureActivityEvent } from "../lib/feature-activity";
import { useEffect } from "react";
import { useApp } from "../lib/app-state";
import {
  driverRequest,
  driverSnapshot,
  setDriverAccount,
  rememberGuestChassis,
} from "./progression";

function activityRule(name: string, target: string) {
  if (name === "diagnostic_complete") return "diagnostics";
  if (!["component_select", "assembly_view"].includes(name)) return "";
  if (/differential|half-shaft/.test(target)) return "differential";
  if (/suspension|strut|spring|shock|trailing/.test(target))
    return "suspension";
  if (/steer|tie-rod|rack/.test(target)) return "steering";
  if (/brake|caliper|rotor/.test(target)) return "brakes";
  if (/engine|m20:|m50:|m52:|m60:|m30:|cylinder|water-pump|intake/.test(target))
    return "engine";
  return "generation";
}
export function DriverBridge({ section }: { section: string }) {
  const app = useApp(),
    account = app.user && !app.user.is_anonymous ? app.user.id : "";
  useEffect(() => {
    if (app.authReady) setDriverAccount(account);
  }, [account, app.authReady]);
  useEffect(() => {
    let disposed = false,
      pending: {
        rule: string;
        token: string;
        visible: number;
        interacted: boolean;
        last: number;
      } | null = null,
      busy = false;
    let lastScroll = window.scrollY;
    const pageRule = ["manual", "guides", "repairs"].includes(section)
      ? "manual"
      : section === "electrical"
        ? "electrical"
        : section === "garage" && location.pathname.includes("vins")
          ? "vin"
          : section === "community" && location.pathname.includes("specialists")
            ? "specialist"
            : "";
    async function begin(rule: string) {
      if (disposed || busy || pending || !driverSnapshot().enabled) return;
      const mission = driverSnapshot().missions?.find(
        (m) =>
          m.kind === "discovery" &&
          m.activity_source === rule &&
          m.progress < m.maximum &&
          !m.sources?.includes(app.series),
      );
      if (!mission || mission.progress >= mission.maximum) return;
      busy = true;
      try {
        const data = await driverRequest("begin", {
          rule: mission.id,
          reference: app.series,
        });
        if (!disposed && rule === "diagnostics") {
          await driverRequest("finish", {
            token: data.token,
            interacted: true,
          });
        } else if (!disposed)
          pending = {
            rule,
            token: data.token,
            visible: 0,
            interacted: false,
            last: performance.now(),
          };
      } catch {
      } finally {
        busy = false;
      }
    }
    const activity = (e: Event) => {
      const { name, target } = (
        e as CustomEvent<{ name: string; target: string }>
      ).detail;
      if (!account) {
        if (["component_select", "assembly_view"].includes(name))
          try {
            if (
              JSON.parse(
                localStorage.getItem("e34lore.driving.v1.guest") || "{}",
              ).enabled === true
            )
              rememberGuestChassis(app.series);
          } catch {}
        return;
      }
      if (pending) {
        if (
          [
            "component_select",
            "assembly_view",
            "explode",
            "diagnostic_complete",
          ].includes(name)
        )
          pending.interacted = true;
      } else void begin(activityRule(name, target));
    };
    const scroll = () => {
      if (Math.abs(window.scrollY - lastScroll) >= 160) {
        if (pending && pageRule === pending.rule) pending.interacted = true;
        else if (pageRule) void begin(pageRule);
        lastScroll = window.scrollY;
      }
    };
    const click = (e: Event) => {
      if (
        !(e.target instanceof Element) ||
        !e.target.closest("main a,main button,main select") ||
        !!e.target.closest(
          '.reference-sponsor,.where-to-buy,[rel~="sponsored"],[href^="/go/"],[data-ad-slot]',
        ) ||
        !pageRule
      )
        return;
      if (pending?.rule === pageRule) pending.interacted = true;
      else void begin(pageRule);
    };
    const timer = window.setInterval(() => {
      if (!pending || busy) return;
      const now = performance.now(),
        elapsed = Math.min(1.5, Math.max(0, (now - pending.last) / 1000));
      pending.last = now;
      if (document.hidden) return;
      pending.visible += elapsed;
      if (pending.visible >= 21 && pending.interacted) {
        const finished = pending;
        pending = null;
        busy = true;
        void driverRequest("finish", {
          token: finished.token,
          interacted: true,
        })
          .catch(() => {})
          .finally(() => {
            busy = false;
          });
      }
    }, 1000);
    window.addEventListener(featureActivityEvent, activity);
    window.addEventListener("scroll", scroll, { passive: true });
    document.addEventListener("click", click);
    return () => {
      disposed = true;
      clearInterval(timer);
      window.removeEventListener(featureActivityEvent, activity);
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("click", click);
    };
  }, [account, app.series, section]);
  return null;
}

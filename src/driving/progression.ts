"use client";
import { useSyncExternalStore } from "react";
import { db } from "../lib/supabase";
import type { DrivingTune } from "./tuning";
export type DriverMission = {
  id: string;
  title: string;
  kind: string;
  activity_source: string;
  sources?: string[];
  xp: number;
  goal: number;
  progress: number;
  item: string | null;
  href: string;
  revision: number;
  daily: number;
  maximum: number;
  enabled: boolean;
};
export type DriverVehicle = {
  reference_id: string;
  tune: DrivingTune;
  wheel: string | null;
  paint: string | null;
  finish: "gloss" | "metallic" | "satin" | "matte";
  revision: number;
  stats: {
    seconds: number;
    distance: number;
    bestDrift: number;
    clean: number;
    parking: number;
  };
};
export type DriverState = {
  joined: boolean;
  enabled: boolean;
  xp?: number;
  gained?: number;
  suggestions?: boolean;
  notices?: boolean;
  can_review?: boolean;
  level?: { level: number; xp: number; rank: string };
  next?: { level: number; xp: number; rank: string };
  inventory?: string[];
  unlocked?: string[];
  items?: { id: string; title: string; xp: number; enabled: boolean }[];
  missions?: DriverMission[];
  vehicles?: DriverVehicle[];
  layouts?: { slot: number; name: string; layout: unknown }[];
  recent?: { id: string; rule_id: string; xp: number; created_at: string }[];
};
const empty: DriverState = { joined: false, enabled: false };
let state = empty,
  actor = "",
  epoch = 0;
let requests: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();
function emit(next: DriverState) {
  state = next;
  listeners.forEach((f) => f());
}
export function useDriver(expectedAccount: string) {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => (expectedAccount === actor ? state : empty),
    () => empty,
  );
}
export function driverSnapshot() {
  return state;
}
export function setDriverAccount(id: string) {
  if (actor === id) return;
  actor = id;
  epoch++;
  requests = Promise.resolve();
  emit(empty);
  if (actor) void driverRequest("read").catch(() => {});
}
export function driverRequest(operation: string, payload: object = {}) {
  const requestedEpoch = epoch;
  const result = requests.then(() => {
    if (epoch !== requestedEpoch) throw Error("Account changed.");
    return fetchDriver(operation, payload);
  });
  requests = result.catch(() => {});
  return result;
}
async function fetchDriver(operation: string, payload: object) {
  if (!actor) throw Error("Sign in to save driving progress.");
  const current = epoch;
  const result = await db
    .rpc("driver_progression", { operation, payload })
    .abortSignal(AbortSignal.timeout(12000));
  if (current !== epoch) throw Error("Account changed.");
  if (result.error)
    throw Error(result.error.message || "Driving progress could not save.");
  if (operation !== "begin") {
    const next = result.data as DriverState;
    emit(next);
    window.dispatchEvent(new Event("e34-driving-progress"));
  }
  return result.data;
}
const guestKey = "e34lore.driver.guest.v1";
export function guestChassis(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(guestKey) || "[]");
    return Array.isArray(value)
      ? [
          ...new Set(
            value.filter(
              (v: unknown) =>
                typeof v === "string" && ["e30", "e34", "e36"].includes(v),
            ),
          ),
        ].slice(0, 3)
      : [];
  } catch {
    return [];
  }
}
export function rememberGuestChassis(chassis: string) {
  if (!["e30", "e34", "e36"].includes(chassis)) return;
  try {
    localStorage.setItem(
      guestKey,
      JSON.stringify([...new Set([...guestChassis(), chassis])]),
    );
  } catch {}
}
export async function joinDriver() {
  await driverRequest("join");
  const chassis = guestChassis();
  if (chassis.length) {
    await driverRequest("import", { chassis });
    try {
      localStorage.removeItem(guestKey);
    } catch {}
  }
}

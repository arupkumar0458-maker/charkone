/**
 * Supabase connection + live status.
 * With VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY set the app is in cloud mode (CLOUD === true);
 * without them everything stays in this browser's localStorage ("This device only").
 */
import { useSyncExternalStore } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const CLOUD = Boolean(URL && KEY);
export const supabase: SupabaseClient | null = CLOUD
  ? createClient(URL as string, KEY as string, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  : null;

/** Non-null client. Only call in code paths that already checked CLOUD. */
export function sb(): SupabaseClient {
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
}

export type AppEvent = "rc:auth" | "rc:syncerror";
export const emit = (name: AppEvent): void => {
  window.dispatchEvent(new Event(name));
};

/* ---------------------------------------------------------------- status (for the little "Live" pill) */
export type CloudMode = "local" | "connecting" | "live" | "error";
/** Actual state of the Supabase Realtime websocket (not just whether data loaded once). */
export type RealtimeMode = "idle" | "connecting" | "connected" | "disconnected";
export interface CloudStatus {
  mode: CloudMode;
  error: string;
  realtime: RealtimeMode;
}

let status: CloudStatus = {
  mode: CLOUD ? "connecting" : "local",
  error: "",
  realtime: CLOUD ? "connecting" : "idle",
};
const listeners = new Set<() => void>();
export function setStatus(patch: Partial<CloudStatus>): void {
  const next = { ...status, ...patch };
  if (
    next.mode === status.mode &&
    next.error === status.error &&
    next.realtime === status.realtime
  )
    return;
  status = next;
  listeners.forEach((l) => l());
}
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
export const useCloudStatus = (): CloudStatus =>
  useSyncExternalStore(subscribe, () => status);

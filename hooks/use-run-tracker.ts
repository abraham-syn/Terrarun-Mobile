"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { type Coordinate, distanceInMeters, isPlausibleSegment } from "@/lib/distance";

export type RunSummary = { claimed: number; enclosed: number; xp: number; rewards: Array<{ title: string; body: string; xp?: number }>; rewards_held?: boolean };
export type RunState = {
  isRunning: boolean; isStarting: boolean; isSaving: boolean; canResume: boolean;
  durationSeconds: number; distanceMeters: number; path: Coordinate[]; error: string | null;
  claimed: number; enclosed: number; summary: RunSummary | null;
};
type TerritoryEvent = { claimed: number; enclosed: number; xp?: number };
type TrackerOptions = { accessToken?: string; userId?: string; onPosition?: (position: GeolocationPosition) => void; onTerritoryChange?: () => void; onTerritoryEvent?: (event: TerritoryEvent) => void };
type PersistedRun = { runId: string; startedAt: number; path: Coordinate[]; distanceMeters: number; claimed: number; enclosed: number };
type ServerPoint = Omit<Coordinate, "timestamp"> & { timestamp?: number | string };
type StartResponse = { id?: string; start_time?: string; distance?: number; path?: ServerPoint[]; detail?: string };
const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
const initialState: RunState = { isRunning: false, isStarting: false, isSaving: false, canResume: false, durationSeconds: 0, distanceMeters: 0, path: [], error: null, claimed: 0, enclosed: 0, summary: null };
const runKey = (userId?: string) => userId ? `terrarun.run.v2.${userId}` : "";
const safeRead = (key: string): PersistedRun | null => { try { return key ? JSON.parse(window.localStorage.getItem(key) ?? "null") as PersistedRun | null : null; } catch { return null; } };

export function useRunTracker(options: TrackerOptions = {}) {
  const [run, setRun] = useState<RunState>(initialState);
  const stateRef = useRef(run); stateRef.current = run;
  const optionRef = useRef(options); optionRef.current = options;
  const watchId = useRef<number | null>(null); const timerId = useRef<number | null>(null); const wakeLock = useRef<WakeLockSentinel | null>(null);
  const runId = useRef<string | null>(null); const startedAt = useRef<number | null>(null); const lastPoint = useRef<Coordinate | null>(null);
  const uploadChain = useRef(Promise.resolve()); const startPending = useRef(false);

  const persist = useCallback((next: Pick<PersistedRun, "path" | "distanceMeters" | "claimed" | "enclosed">) => {
    const key = runKey(optionRef.current.userId); if (!key || !runId.current || !startedAt.current) return;
    window.localStorage.setItem(key, JSON.stringify({ runId: runId.current, startedAt: startedAt.current, ...next }));
  }, []);
  const releaseWakeLock = useCallback(() => { void wakeLock.current?.release().catch(() => undefined); wakeLock.current = null; }, []);
  const acquireWakeLock = useCallback(async () => { try { if ("wakeLock" in navigator && document.visibilityState === "visible") wakeLock.current = await navigator.wakeLock.request("screen"); } catch { /* Best effort only. */ } }, []);
  const stopWatching = useCallback(() => { if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current); if (timerId.current !== null) window.clearInterval(timerId.current); watchId.current = null; timerId.current = null; releaseWakeLock(); }, [releaseWakeLock]);

  const uploadPosition = useCallback(async (position: GeolocationPosition) => {
    const token = optionRef.current.accessToken;
    if (!apiBaseUrl || !runId.current || !token) return;
    const response = await fetch(`${apiBaseUrl}/api/runs/${runId.current}/location`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy, speed: position.coords.speed, timestamp: new Date(position.timestamp).toISOString() }) });
    const result = await response.json().catch(() => ({})) as { detail?: string; claimed?: number; enclosed?: number };
    if (!response.ok) throw new Error(result.detail ?? "This GPS point could not be verified.");
    const claimed = result.claimed ?? 0; const enclosed = result.enclosed ?? 0;
    if (claimed || enclosed) {
      setRun((current) => { const next = { ...current, claimed: current.claimed + claimed, enclosed: current.enclosed + enclosed }; persist(next); return next; });
      optionRef.current.onTerritoryEvent?.({ claimed, enclosed, xp: claimed * 10 + enclosed * 20 }); optionRef.current.onTerritoryChange?.();
    }
  }, [persist]);

  const beginWatch = useCallback(() => {
    if (watchId.current !== null || !("geolocation" in navigator)) return;
    void acquireWakeLock();
    timerId.current = window.setInterval(() => { const start = startedAt.current; if (start) setRun((current) => ({ ...current, durationSeconds: Math.max(0, Math.floor((Date.now() - start) / 1000)) })); }, 1_000);
    watchId.current = navigator.geolocation.watchPosition((position) => {
      const next: Coordinate = { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy, timestamp: position.timestamp };
      const previous = lastPoint.current;
      if ((next.accuracy ?? Infinity) > 45 || (previous && !isPlausibleSegment(previous, next))) { setRun((current) => ({ ...current, error: "Waiting for a steadier GPS point…" })); return; }
      lastPoint.current = next; optionRef.current.onPosition?.(position);
      setRun((current) => { const updated = { ...current, path: [...current.path, next], distanceMeters: previous ? current.distanceMeters + distanceInMeters(previous, next) : current.distanceMeters, error: null }; persist(updated); return updated; });
      uploadChain.current = uploadChain.current.then(() => uploadPosition(position)).catch((error: Error) => setRun((current) => ({ ...current, error: error.message })));
    }, (error) => setRun((current) => ({ ...current, error: error.message || "Location permission is needed to paint your trail." })), { enableHighAccuracy: true, maximumAge: 2_000, timeout: 15_000 });
  }, [acquireWakeLock, persist, uploadPosition]);

  const start = useCallback(async () => {
    if (startPending.current || stateRef.current.isRunning) return;
    if (!optionRef.current.accessToken) return setRun((current) => ({ ...current, error: "Create your runner before claiming territory." }));
    if (!("geolocation" in navigator)) return setRun((current) => ({ ...current, error: "This browser cannot share GPS location." }));
    if (!apiBaseUrl) return setRun((current) => ({ ...current, error: "The game service is not configured yet." }));
    startPending.current = true; setRun((current) => ({ ...current, isStarting: true, error: null, summary: null }));
    try {
      const requestStart = () => fetch(`${apiBaseUrl}/api/runs/start`, { method: "POST", headers: { Authorization: `Bearer ${optionRef.current.accessToken}` } });
      let response = await requestStart();
      // Starting a run is idempotent. A short retry can safely recover from a
      // serverless cold start or a non-critical post-create task failure.
      if (response.status >= 500) {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
        response = await requestStart();
      }
      const created = await response.json().catch(() => ({})) as StartResponse;
      if (!response.ok || !created.id) {
        if (response.status === 401 || response.status === 403) {
          window.dispatchEvent(new Event("terrarun-open-signin"));
          throw new Error("Your runner session expired. Sign in once more, then tap Start run.");
        }
        throw new Error(created.detail ?? `The city service could not start this run (${response.status || "network"}).`);
      }
      const serverPath: Coordinate[] = (created.path ?? []).map((point) => ({ ...point, timestamp: typeof point.timestamp === "number" ? point.timestamp : new Date(point.timestamp ?? Date.now()).getTime() }));
      runId.current = created.id; startedAt.current = created.start_time ? new Date(created.start_time).getTime() : Date.now(); lastPoint.current = serverPath.at(-1) ?? null;
      const restored = safeRead(runKey(optionRef.current.userId)); const sameRun = restored?.runId === created.id;
      const next: RunState = { ...initialState, isRunning: true, durationSeconds: Math.max(0, Math.floor((Date.now() - startedAt.current) / 1000)), distanceMeters: sameRun ? restored.distanceMeters : created.distance ?? 0, path: sameRun ? restored.path : serverPath, claimed: sameRun ? restored.claimed : 0, enclosed: sameRun ? restored.enclosed : 0 };
      setRun(next); persist(next); beginWatch();
    } catch (error) { setRun((current) => ({ ...current, error: error instanceof Error ? error.message : "Could not start your run." })); }
    finally { startPending.current = false; setRun((current) => ({ ...current, isStarting: false })); }
  }, [beginWatch, persist]);

  const stop = useCallback(async () => {
    const id = runId.current; stopWatching();
    if (!id || !apiBaseUrl || !optionRef.current.accessToken) { setRun((current) => ({ ...current, isRunning: false })); return; }
    setRun((current) => ({ ...current, isSaving: true, error: null }));
    try {
      await uploadChain.current;
      const response = await fetch(`${apiBaseUrl}/api/runs/${id}/stop`, { method: "POST", headers: { Authorization: `Bearer ${optionRef.current.accessToken}` } });
      const saved = await response.json().catch(() => ({})) as { distance?: number; summary?: RunSummary; detail?: string };
      if (!response.ok) throw new Error(saved.detail ?? "Your run could not be saved yet.");
      const fallback = stateRef.current;
      setRun((current) => ({ ...current, isRunning: false, isSaving: false, summary: saved.summary ?? { claimed: fallback.claimed, enclosed: fallback.enclosed, xp: fallback.claimed * 10 + fallback.enclosed * 20, rewards: [] }, distanceMeters: saved.distance ?? current.distanceMeters }));
      const key = runKey(optionRef.current.userId); if (key) window.localStorage.removeItem(key); runId.current = null; startedAt.current = null; lastPoint.current = null;
    } catch (error) { setRun((current) => ({ ...current, isRunning: false, isSaving: false, canResume: true, error: error instanceof Error ? `${error.message} We kept this run on this device.` : "Run save paused. It is kept on this device." })); }
  }, [stopWatching]);
  const resume = useCallback(() => { if (runId.current) { setRun((current) => ({ ...current, isRunning: true, canResume: false, error: null })); beginWatch(); } else void start(); }, [beginWatch, start]);
  const discard = useCallback(() => { stopWatching(); const key = runKey(optionRef.current.userId); if (key) window.localStorage.removeItem(key); runId.current = null; startedAt.current = null; lastPoint.current = null; setRun(initialState); }, [stopWatching]);
  const dismissSummary = useCallback(() => setRun((current) => ({ ...current, summary: null })), []);

  useEffect(() => { const saved = safeRead(runKey(options.userId)); if (saved && !runId.current) { runId.current = saved.runId; startedAt.current = saved.startedAt; lastPoint.current = saved.path.at(-1) ?? null; setRun({ ...initialState, canResume: true, durationSeconds: Math.max(0, Math.floor((Date.now() - saved.startedAt) / 1000)), distanceMeters: saved.distanceMeters, path: saved.path, claimed: saved.claimed, enclosed: saved.enclosed, error: "Your last run is ready to continue or save." }); } }, [options.userId]);
  useEffect(() => () => stopWatching(), [stopWatching]);
  useEffect(() => { const refreshWake = () => { if (document.visibilityState === "visible" && stateRef.current.isRunning) void acquireWakeLock(); }; document.addEventListener("visibilitychange", refreshWake); return () => document.removeEventListener("visibilitychange", refreshWake); }, [acquireWakeLock]);
  return { run, start, stop, resume, discard, dismissSummary };
}

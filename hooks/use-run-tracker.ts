"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { type Coordinate, distanceInMeters, isPlausibleSegment } from "@/lib/distance";
import { getQueueKey, loadPoints, savePoints, userQueueCache, type QueuedPoint } from "@/lib/offline-queue";

export type RunSummary = { claimed: number; enclosed: number; xp: number; rewards: Array<{ title: string; body: string; xp?: number; tone?: "prize" | "claim" }>; rewards_held?: boolean };
export type RunState = {
  isRunning: boolean; isStarting: boolean; isSaving: boolean; canResume: boolean;
  durationSeconds: number; distanceMeters: number; path: Coordinate[]; error: string | null;
  claimed: number; enclosed: number; summary: RunSummary | null; queued: number;
};
type TerritoryEvent = { claimed: number; enclosed: number; xp?: number };
type TrackerOptions = { accessToken?: string; userId?: string; onPosition?: (position: GeolocationPosition) => void; onTerritoryChange?: () => void; onTerritoryEvent?: (event: TerritoryEvent) => void };
type PersistedRun = { runId: string; startedAt: number; path: Coordinate[]; distanceMeters: number; claimed: number; enclosed: number };
type ServerPoint = Omit<Coordinate, "timestamp"> & { timestamp?: number | string };
type StartResponse = { id?: string; start_time?: string; distance?: number; path?: ServerPoint[]; detail?: string };
const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
const initialState: RunState = { isRunning: false, isStarting: false, isSaving: false, canResume: false, durationSeconds: 0, distanceMeters: 0, path: [], error: null, claimed: 0, enclosed: 0, summary: null, queued: 0 };
const runKey = (userId?: string) => userId ? `terrarun.run.v2.${userId}` : "";
const safeRead = (key: string): PersistedRun | null => { try { return key ? JSON.parse(window.localStorage.getItem(key) ?? "null") as PersistedRun | null : null; } catch { return null; } };

export function useRunTracker(options: TrackerOptions = {}) {
  const [run, setRun] = useState<RunState>(initialState);
  const stateRef = useRef(run); stateRef.current = run;
  const optionRef = useRef(options); optionRef.current = options;
  const watchId = useRef<number | null>(null); const timerId = useRef<number | null>(null); const wakeLock = useRef<WakeLockSentinel | null>(null);
  const runId = useRef<string | null>(null); const startedAt = useRef<number | null>(null); const lastPoint = useRef<Coordinate | null>(null);
  const uploadChain = useRef(Promise.resolve()); const startPending = useRef(false);
  const queuePoints = useRef<QueuedPoint[]>([]); const queueKey = useRef<CryptoKey | null>(null);
  const queueLoaded = useRef(false); const queueBusy = useRef(false);

  const persist = useCallback((next: Pick<PersistedRun, "path" | "distanceMeters" | "claimed" | "enclosed">) => {
    const key = runKey(optionRef.current.userId); if (!key || !runId.current || !startedAt.current) return;
    window.localStorage.setItem(key, JSON.stringify({ runId: runId.current, startedAt: startedAt.current, ...next }));
  }, []);
  const releaseWakeLock = useCallback(() => { void wakeLock.current?.release().catch(() => undefined); wakeLock.current = null; }, []);
  const acquireWakeLock = useCallback(async () => { try { if ("wakeLock" in navigator && document.visibilityState === "visible") wakeLock.current = await navigator.wakeLock.request("screen"); } catch { /* Best effort only. */ } }, []);
  const stopWatching = useCallback(() => { if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current); if (timerId.current !== null) window.clearInterval(timerId.current); watchId.current = null; timerId.current = null; releaseWakeLock(); }, [releaseWakeLock]);

  const syncQueueState = useCallback(() => {
    const count = queuePoints.current.length;
    setRun((current) => current.queued === count ? current : { ...current, queued: count });
  }, []);

  const loadQueue = useCallback(async () => {
    if (queueLoaded.current) return;
    queueKey.current = await getQueueKey();
    const userId = optionRef.current.userId;
    if (queueKey.current && userId) queuePoints.current = await loadPoints(userQueueCache(userId), queueKey.current);
    queueLoaded.current = true;
    syncQueueState();
  }, [syncQueueState]);

  const persistQueue = useCallback(async () => {
    const userId = optionRef.current.userId;
    if (queueKey.current && userId) await savePoints(userQueueCache(userId), queuePoints.current, queueKey.current);
    syncQueueState();
  }, [syncQueueState]);

  const applyClaims = useCallback((claimed: number, enclosed: number) => {
    if (!claimed && !enclosed) return;
    setRun((current) => { const next = { ...current, claimed: current.claimed + claimed, enclosed: current.enclosed + enclosed }; persist(next); return next; });
    optionRef.current.onTerritoryEvent?.({ claimed, enclosed, xp: claimed * 10 + enclosed * 20 }); optionRef.current.onTerritoryChange?.();
  }, [persist]);

  const postPoint = useCallback(async (point: QueuedPoint) => {
    const token = optionRef.current.accessToken;
    if (!apiBaseUrl || !token) return { status: 401, body: {} as { detail?: string; claimed?: number; enclosed?: number } };
    const response = await fetch(`${apiBaseUrl}/api/runs/${point.runId}/location`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ latitude: point.latitude, longitude: point.longitude, accuracy: point.accuracy, speed: point.speed, timestamp: point.timestamp }) });
    const body = await response.json().catch(() => ({})) as { detail?: string; claimed?: number; enclosed?: number };
    return { status: response.status, body };
  }, []);

  const enqueuePoint = useCallback(async (point: QueuedPoint) => {
    await loadQueue();
    queuePoints.current = [...queuePoints.current, point].slice(-500);
    await persistQueue();
    setRun((current) => ({ ...current, error: "You're offline. This point is saved on this device and will sync." }));
  }, [loadQueue, persistQueue]);

  // The server ignores a timestamp it already has, so replaying a queued
  // point is safe even if the first attempt actually landed.
  const flushQueue = useCallback(async () => {
    await loadQueue();
    if (queueBusy.current || queuePoints.current.length === 0) return;
    queueBusy.current = true;
    const remaining: QueuedPoint[] = [];
    try {
      for (let index = 0; index < queuePoints.current.length; index += 1) {
        const point = queuePoints.current[index];
        try {
          const { status, body } = await postPoint(point);
          if (status === 401) { remaining.push(...queuePoints.current.slice(index)); break; }
          if (status === 400 || status === 403 || status === 404 || status === 422) continue;
          if (!status || status >= 500) { remaining.push(point); continue; }
          applyClaims(body.claimed ?? 0, body.enclosed ?? 0);
        } catch { remaining.push(point); }
      }
      queuePoints.current = remaining;
      await persistQueue();
    } finally { queueBusy.current = false; }
  }, [applyClaims, loadQueue, persistQueue, postPoint]);

  const uploadPosition = useCallback(async (position: GeolocationPosition) => {
    const id = runId.current;
    if (!apiBaseUrl || !id || !optionRef.current.accessToken) return;
    const point: QueuedPoint = {
      runId: id,
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy,
      speed: position.coords.speed,
      timestamp: new Date(position.timestamp).toISOString(),
    };
    try {
      const { status, body } = await postPoint(point);
      if (status === 401) return;
      if (status === 422 || (status >= 400 && status < 500)) {
        setRun((current) => ({ ...current, error: body.detail ?? "This GPS point was not accepted." }));
        return;
      }
      if (!status || status >= 500) { await enqueuePoint(point); return; }
      applyClaims(body.claimed ?? 0, body.enclosed ?? 0);
      setRun((current) => current.error?.startsWith("You're offline.") ? { ...current, error: null } : current);
    } catch {
      await enqueuePoint(point);
    }
  }, [applyClaims, enqueuePoint, postPoint]);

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
      await flushQueue();
      const response = await fetch(`${apiBaseUrl}/api/runs/${id}/stop`, { method: "POST", headers: { Authorization: `Bearer ${optionRef.current.accessToken}` } });
      const saved = await response.json().catch(() => ({})) as { distance?: number; summary?: RunSummary; detail?: string };
      if (!response.ok) throw new Error(saved.detail ?? "Your run could not be saved yet.");
      const fallback = stateRef.current;
      setRun((current) => ({ ...current, isRunning: false, isSaving: false, summary: saved.summary ?? { claimed: fallback.claimed, enclosed: fallback.enclosed, xp: fallback.claimed * 10 + fallback.enclosed * 20, rewards: [] }, distanceMeters: saved.distance ?? current.distanceMeters }));
      const key = runKey(optionRef.current.userId); if (key) window.localStorage.removeItem(key); runId.current = null; startedAt.current = null; lastPoint.current = null;
      queuePoints.current = [];
      await persistQueue();
    } catch (error) { setRun((current) => ({ ...current, isRunning: false, isSaving: false, canResume: true, error: error instanceof Error ? `${error.message} We kept this run on this device.` : "Run save paused. It is kept on this device." })); }
  }, [flushQueue, persistQueue, stopWatching]);
  const resume = useCallback(() => { if (runId.current) { setRun((current) => ({ ...current, isRunning: true, canResume: false, error: null })); beginWatch(); } else void start(); }, [beginWatch, start]);
  const discard = useCallback(() => { stopWatching(); const key = runKey(optionRef.current.userId); if (key) window.localStorage.removeItem(key); runId.current = null; startedAt.current = null; lastPoint.current = null; queuePoints.current = []; void persistQueue(); setRun(initialState); }, [persistQueue, stopWatching]);
  const dismissSummary = useCallback(() => setRun((current) => ({ ...current, summary: null })), []);

  useEffect(() => { const saved = safeRead(runKey(options.userId)); if (saved && !runId.current) { runId.current = saved.runId; startedAt.current = saved.startedAt; lastPoint.current = saved.path.at(-1) ?? null; setRun({ ...initialState, canResume: true, durationSeconds: Math.max(0, Math.floor((Date.now() - saved.startedAt) / 1000)), distanceMeters: saved.distanceMeters, path: saved.path, claimed: saved.claimed, enclosed: saved.enclosed, error: "Your last run is ready to continue or save." }); } }, [options.userId]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    queueLoaded.current = false;
    queuePoints.current = [];
    queueKey.current = null;
    syncQueueState();
    void flushQueue().catch(() => undefined);
    const replay = () => { void flushQueue().catch(() => undefined); };
    window.addEventListener("online", replay);
    return () => window.removeEventListener("online", replay);
  }, [flushQueue, syncQueueState, options.userId]);
  useEffect(() => () => stopWatching(), [stopWatching]);
  useEffect(() => { const refreshWake = () => { if (document.visibilityState === "visible" && stateRef.current.isRunning) void acquireWakeLock(); }; document.addEventListener("visibilitychange", refreshWake); return () => document.removeEventListener("visibilitychange", refreshWake); }, [acquireWakeLock]);
  return { run, start, stop, resume, discard, dismissSummary };
}

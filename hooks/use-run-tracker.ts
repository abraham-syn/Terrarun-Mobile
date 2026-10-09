"use client";

import { useCallback, useRef, useState } from "react";
import { type Coordinate, distanceInMeters, isPlausibleSegment } from "@/lib/distance";

export type RunState = {
  isRunning: boolean;
  durationSeconds: number;
  distanceMeters: number;
  path: Coordinate[];
  error: string | null;
  claimed: number;
  enclosed: number;
};

type TrackerOptions = { accessToken?: string; onPosition?: (position: GeolocationPosition) => void; onTerritoryChange?: () => void; onTerritoryEvent?: (event: { claimed: number; enclosed: number }) => void };
const initialState: RunState = { isRunning: false, durationSeconds: 0, distanceMeters: 0, path: [], error: null, claimed: 0, enclosed: 0 };
const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

export function useRunTracker({ accessToken, onPosition, onTerritoryChange, onTerritoryEvent }: TrackerOptions = {}) {
  const [run, setRun] = useState<RunState>(initialState);
  const watchId = useRef<number | null>(null);
  const timerId = useRef<number | null>(null);
  const runId = useRef<string | null>(null);
  const lastPoint = useRef<Coordinate | null>(null);
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;

  const finishLocalRun = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    if (timerId.current !== null) window.clearInterval(timerId.current);
    watchId.current = null;
    timerId.current = null;
    setRun((current) => ({ ...current, isRunning: false }));
  }, []);

  const stop = useCallback(async () => {
    const currentRunId = runId.current;
    finishLocalRun();
    runId.current = null;
    lastPoint.current = null;
    if (currentRunId && apiBaseUrl && tokenRef.current) {
      try {
        await fetch(`${apiBaseUrl}/api/runs/${currentRunId}/stop`, { method: "POST", headers: { Authorization: `Bearer ${tokenRef.current}` } });
      } catch {
        // The local run still stops safely if the network has dropped.
      }
    }
  }, [finishLocalRun]);

  const sendLocation = useCallback(async (position: GeolocationPosition) => {
    if (!apiBaseUrl || !runId.current || !tokenRef.current) return;
    const response = await fetch(`${apiBaseUrl}/api/runs/${runId.current}/location`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenRef.current}` },
      body: JSON.stringify({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        speed: position.coords.speed,
        timestamp: new Date(position.timestamp).toISOString(),
      }),
    });
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).detail ?? "This GPS point could not be verified.");
    const result = await response.json() as { claimed?: number; enclosed?: number };
    if (result.claimed || result.enclosed) {
      setRun((current) => ({ ...current, claimed: current.claimed + (result.claimed ?? 0), enclosed: current.enclosed + (result.enclosed ?? 0) }));
      onTerritoryEvent?.({ claimed: result.claimed ?? 0, enclosed: result.enclosed ?? 0 });
      onTerritoryChange?.();
    }
  }, [onTerritoryChange, onTerritoryEvent]);

  const start = useCallback(async () => {
    if (!tokenRef.current) {
      setRun((current) => ({ ...current, error: "Create your runner before claiming territory." }));
      return;
    }
    if (!("geolocation" in navigator)) {
      setRun((current) => ({ ...current, error: "This browser does not support location tracking." }));
      return;
    }
    if (!apiBaseUrl) {
      setRun((current) => ({ ...current, error: "The game service is not configured yet." }));
      return;
    }
    try {
      const response = await fetch(`${apiBaseUrl}/api/runs/start`, { method: "POST", headers: { Authorization: `Bearer ${tokenRef.current}` } });
      if (!response.ok) throw new Error("Could not start a verified run.");
      runId.current = (await response.json() as { id: string }).id;
      lastPoint.current = null;
      setRun({ ...initialState, isRunning: true });
      timerId.current = window.setInterval(() => setRun((current) => current.isRunning ? { ...current, durationSeconds: current.durationSeconds + 1 } : current), 1000);
      watchId.current = navigator.geolocation.watchPosition(
        (position) => {
          const next: Coordinate = { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy, timestamp: position.timestamp };
          const previous = lastPoint.current;
          if (previous && !isPlausibleSegment(previous, next)) return;
          lastPoint.current = next;
          onPosition?.(position);
          void sendLocation(position).catch((error: Error) => setRun((state) => ({ ...state, error: error.message })));
          setRun((current) => ({ ...current, path: [...current.path, next], distanceMeters: previous ? current.distanceMeters + distanceInMeters(previous, next) : 0, error: null }));
        },
        (error) => setRun((current) => ({ ...current, error: error.message })),
        { enableHighAccuracy: true, maximumAge: 2_000, timeout: 15_000 },
      );
    } catch (error) {
      setRun((current) => ({ ...current, error: error instanceof Error ? error.message : "Could not start your run." }));
    }
  }, [onPosition, sendLocation]);

  return { run, start, stop };
}

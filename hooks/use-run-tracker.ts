"use client";

import { useCallback, useRef, useState } from "react";
import { Coordinate, distanceInMeters, isPlausibleSegment } from "@/lib/distance";

export type RunState = {
  isRunning: boolean;
  durationSeconds: number;
  distanceMeters: number;
  path: Coordinate[];
  error: string | null;
};

const initialState: RunState = { isRunning: false, durationSeconds: 0, distanceMeters: 0, path: [], error: null };

export function useRunTracker() {
  const [run, setRun] = useState<RunState>(initialState);
  const watchId = useRef<number | null>(null);
  const timerId = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    if (timerId.current !== null) window.clearInterval(timerId.current);
    watchId.current = null;
    timerId.current = null;
    setRun((current) => ({ ...current, isRunning: false }));
  }, []);

  const start = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setRun((current) => ({ ...current, error: "This browser does not support location tracking." }));
      return;
    }

    setRun({ ...initialState, isRunning: true });
    timerId.current = window.setInterval(() => {
      setRun((current) => (current.isRunning ? { ...current, durationSeconds: current.durationSeconds + 1 } : current));
    }, 1000);

    watchId.current = navigator.geolocation.watchPosition(
      (position) => {
        const next: Coordinate = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp,
        };
        setRun((current) => {
          const previous = current.path.at(-1);
          const accepted = !previous || isPlausibleSegment(previous, next);
          return accepted
            ? { ...current, path: [...current.path, next], distanceMeters: previous ? current.distanceMeters + distanceInMeters(previous, next) : 0 }
            : current;
        });
      },
      (error) => setRun((current) => ({ ...current, error: error.message })),
      { enableHighAccuracy: true, maximumAge: 2_000, timeout: 15_000 },
    );
  }, []);

  return { run, start, stop };
}

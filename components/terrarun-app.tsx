"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthControls } from "@/components/auth-controls";
import { ClaimSparkle } from "@/components/claim-sparkle";
import { RunnerAvatar } from "@/components/runner-avatar";
import { TerritoryMap, type TerritoryTile } from "@/components/territory-map";
import { useRunTracker } from "@/hooks/use-run-tracker";

const tips = [
  "Take the well-lit route today.",
  "Recovery is part of the streak.",
  "Water first, then the extra block.",
];

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;
const formatDuration = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function TerraRunApp() {
  const { run, start, stop } = useRunTracker();
  const [location, setLocation] = useState<GeolocationPosition | null>(null);
  const [tiles, setTiles] = useState<TerritoryTile[]>([]);
  const [tip, setTip] = useState(tips[0]);
  const [loading, setLoading] = useState(true);

  const refreshTerritory = useCallback(async (position: GeolocationPosition) => {
    if (!API_BASE_URL) return;

    const params = new URLSearchParams({
      lat: String(position.coords.latitude),
      lon: String(position.coords.longitude),
    });

    try {
      const response = await fetch(`${API_BASE_URL}/api/territory/map?${params}`);
      if (!response.ok) return;
      const territory = (await response.json()) as TerritoryTile[];
      setTiles(territory);
    } catch {
      // The map remains useful offline or while the game service warms up.
    }
  }, []);

  useEffect(() => {
    const onLocation = (position: GeolocationPosition) => {
      setLocation(position);
      void refreshTerritory(position);
    };

    navigator.geolocation?.getCurrentPosition(onLocation, () => undefined, {
      enableHighAccuracy: true,
    });
    const splashTimer = window.setTimeout(() => setLoading(false), 650);
    const tipTimer = window.setTimeout(() => setTip(tips[1]), 1300);
    return () => {
      window.clearTimeout(splashTimer);
      window.clearTimeout(tipTimer);
    };
  }, [refreshTerritory]);

  // Deliberately depend on the current location: this avoids polling with the
  // initial null value after permission has been granted.
  useEffect(() => {
    if (!location) return;
    const poller = window.setInterval(() => void refreshTerritory(location), 5_000);
    return () => window.clearInterval(poller);
  }, [location, refreshTerritory]);

  const distance = useMemo(() => (run.distanceMeters / 1000).toFixed(2), [run.distanceMeters]);

  const locateMe = () => {
    navigator.geolocation?.getCurrentPosition(
      (position) => {
        setLocation(position);
        void refreshTerritory(position);
      },
      () => undefined,
      { enableHighAccuracy: true },
    );
  };

  if (loading) {
    return (
      <main className="splash">
        <div className="splash-mark">T</div>
        <p>Finding your next block…</p>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header>
        <a className="wordmark" href="/">terra<span>run</span></a>
        <div className="header-right">
          <span className="streak">🔥 4 day spark</span>
          <RunnerAvatar seed="terrarun-runner" size={34} />
          <AuthControls />
        </div>
      </header>

      <section className="map-stage">
        <TerritoryMap location={location} path={run.path} tiles={tiles} />
        <div className="map-top">
          <span className="city-pill">⌖ Lagos Island</span>
          <button className="locate" onClick={locateMe} aria-label="Locate me">◎</button>
        </div>
        <div className="claim-bubble">
          <span className="orb">✦</span>
          <div>
            <b>3 blocks left</b>
            <small>to unlock Sunset Trail</small>
          </div>
          <ClaimSparkle active={run.isRunning} />
        </div>
        <div className="run-dock">
          <div className="run-stat"><b>{distance}</b><span>km</span></div>
          <div className="run-stat">
            <b>{run.isRunning ? formatDuration(run.durationSeconds) : "Ready"}</b>
            <span>{run.isRunning ? "elapsed" : "to explore"}</span>
          </div>
          <button className={run.isRunning ? "finish-run" : "start-run"} onClick={run.isRunning ? stop : start}>
            {run.isRunning ? "Finish run" : "Start a run"}<span>→</span>
          </button>
        </div>
        {run.error && <p className="run-error">{run.error}</p>}
      </section>

      <section className="mission-row">
        <article className="mission-card">
          <div className="mission-icon">⚡</div>
          <div><p className="kicker">TODAY’S QUEST</p><h2>Scout 3 new blocks</h2><p>+120 XP · Sunset Trail ribbon</p></div>
          <span className="progress">0/3</span>
        </article>
        <article className="mini-card"><p className="kicker">CITY RANK</p><h2>#12 <span>↑ 3</span></h2><p>340 XP to Top 10</p></article>
        <article className="mini-card tip"><p className="kicker">RUN SMART</p><h2>{tip}</h2></article>
      </section>

      <section className="feed">
        <div><p className="kicker">NEIGHBOURHOOD PULSE</p><h2>Good routes make good stories.</h2></div>
        <button className="text-button">See city board →</button>
      </section>
    </main>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthControls } from "@/components/auth-controls";
import { ClaimSparkle } from "@/components/claim-sparkle";
import { GameHub } from "@/components/game-hub";
import { RunnerAvatar } from "@/components/runner-avatar";
import { TerritoryMap, type TerritoryTile } from "@/components/territory-map";
import { useAuthSession } from "@/hooks/use-auth-session";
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
  const [location, setLocation] = useState<GeolocationPosition | null>(null);
  const [locationState, setLocationState] = useState<"finding" | "ready" | "blocked" | "idle">("finding");
  const [tiles, setTiles] = useState<TerritoryTile[]>([]);
  const [tip, setTip] = useState(tips[0]);
  const [loading, setLoading] = useState(true);
  const [questProgress, setQuestProgress] = useState(0);
  const [cityRank, setCityRank] = useState<number | null>(null);
  const { session } = useAuthSession();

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

  const refreshGame = useCallback(async () => {
    if (!API_BASE_URL || !session) return;
    const headers = { Authorization: `Bearer ${session.access_token}` };
    const [quests, stats] = await Promise.all([
      fetch(`${API_BASE_URL}/api/game/quests`, { headers }),
      fetch(`${API_BASE_URL}/api/territory/stats`, { headers }),
    ]);
    if (quests.ok) {
      const data = await quests.json() as { daily: Array<{ id: string; progress: number }> };
      setQuestProgress(data.daily.find((quest) => quest.id === "claim-three")?.progress ?? 0);
    }
    if (stats.ok) setCityRank((await stats.json() as { city_rank: number }).city_rank);
  }, [session]);

  const { run, start, stop } = useRunTracker({
    accessToken: session?.access_token,
    onTerritoryChange: () => { if (location) void refreshTerritory(location); void refreshGame(); },
  });

  const locateMe = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationState("blocked");
      return;
    }
    setLocationState("finding");
    navigator.geolocation.getCurrentPosition((position) => {
      setLocation(position);
      setLocationState("ready");
      void refreshTerritory(position);
    }, () => setLocationState("blocked"), {
      enableHighAccuracy: true,
      maximumAge: 10_000,
      timeout: 12_000,
    });
  }, [refreshTerritory]);

  useEffect(() => {
    locateMe();
    const splashTimer = window.setTimeout(() => setLoading(false), 650);
    const tipTimer = window.setTimeout(() => setTip(tips[1]), 1300);
    return () => {
      window.clearTimeout(splashTimer);
      window.clearTimeout(tipTimer);
    };
  }, [locateMe]);

  // Deliberately depend on the current location: this avoids polling with the
  // initial null value after permission has been granted.
  useEffect(() => {
    if (!location) return;
    const poller = window.setInterval(() => void refreshTerritory(location), 5_000);
    return () => window.clearInterval(poller);
  }, [location, refreshTerritory]);

  useEffect(() => { void refreshGame(); }, [refreshGame]);

  const distance = useMemo(() => (run.distanceMeters / 1000).toFixed(2), [run.distanceMeters]);

  if (loading) {
    return (
      <main className="game-splash">
        <div className="splash-orb">✦</div>
        <p className="kicker">TERRARUN / CLAIM THE CITY</p>
        <h1>Loading the city…</h1>
        <div className="loading-track"><span /></div>
      </main>
    );
  }

  return (
    <main className="game-shell">
      <section className="game-world" aria-label="TerraRun game map">
        <TerritoryMap location={location} path={run.path} tiles={tiles} runnerName={session?.user.username ?? "Scout"} currentUserId={session?.user.id} />
        <div className="map-vignette" aria-hidden="true" />

        <header className="game-hud">
          <a className="wordmark" href="/">terra<span>run</span></a>
          <div className="hud-actions">
            <span className="xp-chip">✦ {questProgress * 40}<small> XP</small></span>
            <RunnerAvatar seed={session?.user.username ?? "terrarun-runner"} size={38} />
            <AuthControls />
          </div>
        </header>

        <aside className="mission-hud">
          <div className="mission-hud__eyebrow"><span className="pulse-dot" /> LIVE CITY QUEST</div>
          <h1>{location ? "Paint your path." : "Find your flag."}</h1>
          <p>{location ? `${Math.max(0, 3 - questProgress)} blocks until today’s reward.` : "Enable precise location to enter the map."}</p>
          <div className="mission-hud__progress"><span style={{ width: `${Math.min(100, questProgress / 3 * 100)}%` }} /></div>
          <small>{questProgress}/3 claimed · +120 XP</small>
          <ClaimSparkle active={run.isRunning} />
        </aside>

        <div className="map-controls">
          <button className="round-control" onClick={locateMe} aria-label="Find my location">◎</button>
          <div className={`gps-pill gps-pill--${locationState}`}>
            <span /> {locationState === "ready" ? "GPS locked" : locationState === "blocked" ? "Tap to enable GPS" : "Finding GPS"}
          </div>
        </div>

        <section className="run-console" aria-label="Run controls">
          <div className="run-console__metric"><b>{distance}</b><span>KM CLAIMED</span></div>
          <div className="run-console__metric"><b>{run.isRunning ? formatDuration(run.durationSeconds) : cityRank ? `#${cityRank}` : "—"}</b><span>{run.isRunning ? "ON THE MOVE" : "CITY RANK"}</span></div>
          <button className={run.isRunning ? "finish-run" : "start-run"} onClick={() => void (run.isRunning ? stop() : start())}>
            <span className="run-button-icon">{run.isRunning ? "■" : "▶"}</span>{run.isRunning ? "Bank territory" : "Begin a run"}
          </button>
        </section>
        {run.error && <p className="run-error">{run.error}</p>}
        <div className="smart-tip">✦ {tip}</div>
      </section>
      <GameHub accessToken={session?.access_token} />
    </main>
  );
}

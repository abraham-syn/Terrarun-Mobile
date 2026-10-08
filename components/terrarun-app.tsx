"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRunTracker } from "@/hooks/use-run-tracker";
import { TerritoryMap } from "@/components/territory-map";

type Squad = { id: string; name: string; handle: string; description: string; members: string[] };

const healthTips = [
  "Warm up gently before a faster effort.",
  "Choose lit, public routes and stay alert at crossings.",
  "A recovery day is training too. Listen to your body.",
  "Hydrate for your conditions, not because a streak says so.",
];

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function TerraRunApp() {
  const { run, start, stop } = useRunTracker();
  const [location, setLocation] = useState<GeolocationPosition | null>(null);
  const [tip, setTip] = useState(healthTips[0]);
  const [search, setSearch] = useState("");
  const [squads, setSquads] = useState<Squad[]>([]);
  const [loading, setLoading] = useState(true);
  const [backendStatus, setBackendStatus] = useState("Connecting");

  useEffect(() => {
    const getInitialLocation = () => navigator.geolocation?.getCurrentPosition(setLocation, () => undefined, { enableHighAccuracy: true });
    getInitialLocation();
    const healthTimer = window.setTimeout(() => setTip(healthTips[Math.floor(Math.random() * healthTips.length)]), 900);
    const finishLoader = window.setTimeout(() => setLoading(false), 700);
    return () => {
      window.clearTimeout(healthTimer);
      window.clearTimeout(finishLoader);
    };
  }, []);

  useEffect(() => {
    if (!apiBaseUrl) {
      setBackendStatus("Demo mode");
      return;
    }
    const controller = new AbortController();
    fetch(`${apiBaseUrl}/health`, { signal: controller.signal })
      .then((response) => setBackendStatus(response.ok ? "Online" : "Unavailable"))
      .catch(() => setBackendStatus("Unavailable"));
    return () => controller.abort();
  }, []);

  // The interval is recreated when coordinates change, avoiding the old stale-null-location closure.
  useEffect(() => {
    if (!apiBaseUrl || !location) return;
    const refreshTerritory = () => {
      const { latitude, longitude } = location.coords;
      fetch(`${apiBaseUrl}/api/territory/map?lat=${latitude}&lon=${longitude}`).catch(() => undefined);
    };
    refreshTerritory();
    const interval = window.setInterval(refreshTerritory, 5_000);
    return () => window.clearInterval(interval);
  }, [location]);

  const runSummary = useMemo(() => ({
    distance: (run.distanceMeters / 1000).toFixed(2),
    pace: run.distanceMeters > 0 ? `${Math.round((run.durationSeconds / 60) / (run.distanceMeters / 1000))}:00` : "--:--",
  }), [run.distanceMeters, run.durationSeconds]);

  async function searchSquads(event: FormEvent) {
    event.preventDefault();
    if (!apiBaseUrl || !search.trim()) return;
    const response = await fetch(`${apiBaseUrl}/api/squads/search?q=${encodeURIComponent(search)}`);
    if (response.ok) setSquads(await response.json());
  }

  if (loading) {
    return (
      <main className="briefing" aria-busy="true">
        <p className="eyebrow">TERRARUN · RUN BRIEFING</p>
        <h1>Loading your city</h1>
        <div className="loading-grid"><span /><span /><span /></div>
        <p>Today’s reward: District Scout badge · Lagos Island board loads next</p>
      </main>
    );
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div><p className="eyebrow">TERRARUN</p><h1>Claim your city safely.</h1></div>
        <a className="auth-button" href="/handler/signin?after_auth_return_to=/">Sign in with OAuth</a>
      </header>

      <section className="briefing-card" aria-label="Daily run briefing">
        <div><p className="eyebrow">TODAY’S MISSION</p><strong>Scout 3 public blocks</strong><span> +120 XP · Sunset Trail cosmetic</span></div>
        <div><p className="eyebrow">CITY BOARD</p><strong>#12 in Lagos Island</strong><span> Your squad is 340 XP from top 10</span></div>
        <div><p className="eyebrow">HEALTH CHECK</p><strong>{tip}</strong><span>Tips are optional and never medical advice.</span></div>
      </section>

      <section className="game-grid">
        <div className="map-panel">
          <TerritoryMap location={location} path={run.path} />
          <div className="map-label">{location ? "GPS ready · territory sync active" : "Allow location to place your runner"}</div>
          {run.path.length > 1 && <div className="route-label">Live route · {run.path.length} verified points</div>}
        </div>

        <aside className="run-panel">
          <p className="eyebrow">LIVE RUN</p>
          <div className="metrics"><div><span>Distance</span><strong>{runSummary.distance} km</strong></div><div><span>Time</span><strong>{formatDuration(run.durationSeconds)}</strong></div><div><span>Pace</span><strong>{runSummary.pace}</strong></div></div>
          <button className={run.isRunning ? "stop" : "run"} onClick={run.isRunning ? stop : start}>{run.isRunning ? "Finish run" : "Start run"}</button>
          <p className="fine-print">Browser runs track while this app is open. Install the native companion for background tracking.</p>
          {run.error && <p className="error">{run.error}</p>}
        </aside>
      </section>

      <section className="lower-grid">
        <article className="card"><p className="eyebrow">LEADERBOARD</p><ol><li><span>1 · @marina-movers</span><b>4,820 XP</b></li><li><span>2 · @surulere-striders</span><b>4,510 XP</b></li><li><span>12 · You</span><b>2,460 XP</b></li></ol></article>
        <article className="card"><p className="eyebrow">SQUAD FINDER</p><form onSubmit={searchSquads}><input aria-label="Search squads" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search @handle or squad" /><button>Search</button></form>{squads.map((squad) => <div className="squad-result" key={squad.id}><span><b>{squad.name}</b> @{squad.handle}</span><small>{squad.members.length} runners</small></div>)}<a href="#create-squad">Create a squad</a></article>
        <article className="card"><p className="eyebrow">SYSTEM</p><strong>Backend: {backendStatus}</strong><p>Territory is fictional. Keep routes public, respect your surroundings, and pause any time you feel unwell.</p></article>
      </section>
    </main>
  );
}

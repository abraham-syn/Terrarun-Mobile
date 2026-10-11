"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AuthControls } from "@/components/auth-controls";
import { ClaimSparkle } from "@/components/claim-sparkle";
import { CityPulse, type GameNotice } from "@/components/city-pulse";
import { GameKickoff } from "@/components/game-kickoff";
import { GameHub } from "@/components/game-hub";
import { RunnerAvatar } from "@/components/runner-avatar";
import { TerritoryMap, type MapRival, type TerritoryTile } from "@/components/territory-map";
import { useAuthSession } from "@/hooks/use-auth-session";
import { useRunTracker } from "@/hooks/use-run-tracker";
import { useTerraRunAnalytics } from "@/hooks/use-terrarun-analytics";

const tips = [
  "Take the well-lit route today.",
  "Recovery is part of the streak.",
  "Water first, then the extra block.",
];
const splashLessons = [
  { icon: "①", title: "Move to paint your path.", body: "Every honest step traces a trail through the city." },
  { icon: "②", title: "Close a loop. Claim inside it.", body: "Run a circle to turn the blocks inside into your territory." },
  { icon: "③", title: "Defend your colour together.", body: "Climb the board, join a squad, and protect what you earn." },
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
  const [splashStep, setSplashStep] = useState(0);
  const [questProgress, setQuestProgress] = useState(0);
  const [cityRank, setCityRank] = useState<number | null>(null);
  const [selectedRival, setSelectedRival] = useState<MapRival | null>(null);
  const [celebration, setCelebration] = useState<GameNotice | null>(null);
  const [showCityDrop, setShowCityDrop] = useState(false);
  const locationWatchId = useRef<number | null>(null);
  const locationRef = useRef<GeolocationPosition | null>(null);
  const { session } = useAuthSession();
  const trackMilestone = useTerraRunAnalytics(session?.access_token);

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
    onPosition: setLocation,
    onTerritoryChange: () => { if (location) void refreshTerritory(location); void refreshGame(); },
    onTerritoryEvent: ({ claimed, enclosed }) => {
      if (claimed) trackMilestone("first_claimed_block");
      if (enclosed) trackMilestone("first_loop");
      setCelebration({
        id: `run-${Date.now()}`,
        title: enclosed ? "LOOP SEALED!" : claimed > 1 ? "TERRITORY COMBO!" : "BLOCK CLAIMED!",
        body: enclosed ? `${enclosed} enclosed blocks are now in your colour.` : claimed > 1 ? `${claimed} fresh blocks joined your violet zone.` : "First steps become first territory.",
        tone: enclosed ? "prize" : "claim",
        xp: enclosed * 20 + claimed * 10,
      });
    },
  });

  const signalRival = useCallback(async (kind: "HYPE" | "CHALLENGE" | "DEFEND") => {
    if (!selectedRival) return;
    if (!session || !API_BASE_URL) {
      setCelebration({ id: `join-${Date.now()}`, title: "BUILD YOUR RUNNER", body: "Create a runner before you can ping the city.", tone: "challenge" });
      return;
    }
    const response = await fetch(`${API_BASE_URL}/api/game/signals`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ target_user_id: selectedRival.id, kind }),
    });
    setCelebration({
      id: `signal-${Date.now()}`,
      title: response.ok ? kind === "HYPE" ? "GOOD ENERGY SENT" : kind === "CHALLENGE" ? "CHALLENGE THROWN" : "TERRITORY WARNED" : "PING MISSED",
      body: response.ok ? kind === "HYPE" ? `${selectedRival.username} got your thumbs-up.` : kind === "CHALLENGE" ? `${selectedRival.username} knows you are coming.` : `${selectedRival.username} has been warned to stay off your colour.` : "Try that move again in a moment.",
      tone: kind === "HYPE" ? "prize" : "challenge",
    });
    if (response.ok) setSelectedRival(null);
  }, [selectedRival, session]);

  const locateMe = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationState("blocked");
      return;
    }
    setLocationState("finding");
    const updateLocation = (position: GeolocationPosition) => {
      setLocation(position);
      setLocationState("ready");
      trackMilestone("first_gps_fix");
    };
    const onLocationError = () => setLocationState("blocked");
    const options = {
      enableHighAccuracy: true,
      maximumAge: 10_000,
      timeout: 12_000,
    };
    navigator.geolocation.getCurrentPosition((position) => {
      updateLocation(position);
      void refreshTerritory(position);
      if (locationWatchId.current === null) locationWatchId.current = navigator.geolocation.watchPosition(updateLocation, onLocationError, options);
    }, onLocationError, options);
  }, [refreshTerritory, trackMilestone]);

  useEffect(() => {
    const lessonTimers = [650, 1300].map((delay, index) => window.setTimeout(() => setSplashStep(index + 1), delay));
    const splashTimer = window.setTimeout(() => {
      setLoading(false);
      trackMilestone("onboarding_completed");
      locateMe();
      window.setTimeout(() => setShowCityDrop(true), 340);
    }, 2_000);
    const tipTimer = window.setTimeout(() => setTip(tips[1]), 1300);
    return () => {
      lessonTimers.forEach(window.clearTimeout);
      window.clearTimeout(splashTimer);
      window.clearTimeout(tipTimer);
    };
  }, [locateMe, trackMilestone]);

  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  // Read the latest position through a ref, instead of capturing the original
  // null position in this timer's closure.
  useEffect(() => {
    const poller = window.setInterval(() => {
      if (locationRef.current) void refreshTerritory(locationRef.current);
    }, 5_000);
    return () => window.clearInterval(poller);
  }, [refreshTerritory]);

  useEffect(() => () => {
    if (locationWatchId.current !== null) navigator.geolocation.clearWatch(locationWatchId.current);
  }, []);

  useEffect(() => { void refreshGame(); }, [refreshGame]);

  const distance = useMemo(() => (run.distanceMeters / 1000).toFixed(2), [run.distanceMeters]);

  if (loading) {
    const lesson = splashLessons[splashStep];
    return (
      <main className="game-splash">
        <div className="splash-orb">✦</div>
        <section className="splash-lesson" aria-live="polite">
          <span className="splash-lesson__number">{lesson.icon}</span>
          <p className="kicker">HOW TERRARUN WORKS · {splashStep + 1}/3</p>
          <h1>{lesson.title}</h1>
          <p>{lesson.body}</p>
        </section>
        <div className="loading-track" aria-label="Preparing city map"><span style={{ width: `${(splashStep + 1) / splashLessons.length * 100}%` }} /></div>
        <small className="splash-status">Surveying the city board…</small>
      </main>
    );
  }

  return (
    <main className="game-shell">
      <section className="game-world" aria-label="TerraRun game map">
        <TerritoryMap location={location} path={run.path} tiles={tiles} runnerName={session?.user.username ?? "Scout"} currentUserId={session?.user.id} onRivalSelect={setSelectedRival} />
        <div className="map-vignette" aria-hidden="true" />

        <header className="game-hud">
          <Link className="wordmark" href="/"><span className="wordmark__mark">✦</span>terra<span>run</span></Link>
          <div className="hud-actions">
            <span className="xp-chip"><b>LVL 01</b> ✦ {questProgress * 40}<small> XP</small></span>
            <RunnerAvatar seed={session?.user.username ?? "terrarun-runner"} size={38} />
            <AuthControls />
          </div>
        </header>

        <aside className="mission-hud">
          <div className="mission-hud__eyebrow"><span className="pulse-dot" /> DAILY CITY DROP <b>+120 XP</b></div>
          <h1>{location ? "Paint. Loop. Own." : "Find your flag."}</h1>
          <p>{location ? `${Math.max(0, 3 - questProgress)} blocks until your claim crate unlocks.` : "Enable precise location to enter the map."}</p>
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

        <aside className="city-heat" aria-label="Live city activity">
          <span className="city-heat__bolt">⚡</span>
          <p><b>YABA IS HEATING UP</b><small>84 blocks changed colour this week</small></p>
          <span className="city-heat__live">LIVE</span>
        </aside>

        <section className="run-console" aria-label="Run controls">
          <div className="run-console__metric"><b>{distance}</b><span>KM CLAIMED</span></div>
          <div className="run-console__metric"><b>{run.isRunning ? formatDuration(run.durationSeconds) : cityRank ? `#${cityRank}` : "—"}</b><span>{run.isRunning ? "ON THE MOVE" : "CITY RANK"}</span></div>
          <button className={run.isRunning ? "finish-run" : "start-run"} onClick={() => {
            if (!run.isRunning && !session) {
              window.dispatchEvent(new Event("terrarun-open-signup"));
              return;
            }
            void (run.isRunning ? stop() : start());
          }}>
            <span className="run-button-icon">{run.isRunning ? "■" : "▶"}</span>{run.isRunning ? "Bank territory" : "Begin a run"}
          </button>
        </section>
        {run.error && <p className="run-error">{run.error}</p>}
        <div className="smart-tip">✦ {tip}</div>
        {selectedRival && <aside className="rival-card" aria-label={`${selectedRival.username} actions`}>
          <button className="rival-card__close" onClick={() => setSelectedRival(null)} aria-label="Close runner actions">×</button>
          <RunnerAvatar seed={selectedRival.username} size={48} />
          <div><p>RIVAL RUNNER</p><h2>{selectedRival.username}</h2><small>Holding a {selectedRival.strength}% strong block nearby</small></div>
          <div className="rival-card__actions"><button onClick={() => void signalRival("HYPE")}>👏 Hype</button><button onClick={() => void signalRival("CHALLENGE")}>⚡ I&apos;m coming</button><button onClick={() => void signalRival("DEFEND")}>🛡 Back off</button></div>
        </aside>}
        <CityPulse accessToken={session?.access_token} notice={celebration} onDismiss={() => setCelebration(null)} />
        {showCityDrop && <GameKickoff
          runnerName={session?.user.username ?? "scout"}
          rank={cityRank}
          onDismiss={() => setShowCityDrop(false)}
          onPlay={() => {
            setShowCityDrop(false);
            if (!session) window.dispatchEvent(new Event("terrarun-open-signup"));
            else if (!run.isRunning) void start();
          }}
        />}
        <GameHub accessToken={session?.access_token} onSquadInteraction={() => trackMilestone("first_squad_interaction")} />
      </section>
    </main>
  );
}

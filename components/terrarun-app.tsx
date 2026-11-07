"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Flame,
  Footprints,
  LocateFixed,
  Navigation,
  Play,
  Route,
  Shield,
  Sparkles,
  Square,
  Target,
  ThumbsUp,
  Trophy,
  Vibrate,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { AuthControls } from "@/components/auth-controls";
import { ClaimSparkle } from "@/components/claim-sparkle";
import { CityPulse, type GameNotice } from "@/components/city-pulse";
import { GameKickoff } from "@/components/game-kickoff";
import { GameHub } from "@/components/game-hub";
import { RunnerAvatar } from "@/components/runner-avatar";
import { PwaControls } from "@/components/pwa-controls";
import { SupportDesk } from "@/components/support-desk";
import { TerritoryMap, type MapRival, type TerritoryTile } from "@/components/territory-map";
import { useAuthSession } from "@/hooks/use-auth-session";
import { useRunTracker } from "@/hooks/use-run-tracker";
import { useTerraRunAnalytics } from "@/hooks/use-terrarun-analytics";
import { useGameFeedback } from "@/hooks/use-game-feedback";
import { useDeviceBudget } from "@/hooks/use-performance-budget";
import { gameCopy } from "@/lib/game-copy";
import { freezeAction } from "@/lib/streak-offer";
import { COSMETIC_EVENT, readCosmetics, type CosmeticPreferences } from "@/lib/cosmetics";
import { rewardCascade } from "@/lib/reward-cascade";

const tips = [
  "Take the well-lit route today.",
  "Recovery is part of the streak.",
  "Water first, then the extra block.",
];
const splashLessons = [
  { Icon: Footprints, title: "Move to paint your path.", body: "Every honest step traces a trail through the city." },
  { Icon: Route, title: "Close a loop. Claim inside it.", body: "Run a circle to turn the blocks inside into your territory." },
  { Icon: Shield, title: "Defend your colour together.", body: "Climb the board, join a squad, and protect what you earn." },
];

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;
const formatDuration = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

type DailyQuest = { id: string; label: string; progress: number; target: number; xp: number; done: boolean };

export function TerraRunApp() {
  const [location, setLocation] = useState<GeolocationPosition | null>(null);
  const [locationState, setLocationState] = useState<"finding" | "ready" | "blocked" | "idle">("finding");
  const [tiles, setTiles] = useState<TerritoryTile[]>([]);
  const [charted, setCharted] = useState<string[] | null>(null);
  const [tip, setTip] = useState(tips[0]);
  const [loading, setLoading] = useState(true);
  const [splashStep, setSplashStep] = useState(0);
  const [quests, setQuests] = useState<DailyQuest[]>([]);
  const [cityRank, setCityRank] = useState<number | null>(null);
  const [streak, setStreak] = useState<{ days: number; best: number; today: boolean; atRisk: boolean; freezePrice: number | null } | null>(null);
  const [tokens, setTokens] = useState<number | null>(null);
  const [streakNotice, setStreakNotice] = useState("");
  const [defence, setDefence] = useState<{ days: number; best: number; today: boolean } | null>(null);
  const [consistency, setConsistency] = useState<number | null>(null);
  const [level, setLevel] = useState<{ level: number; level_xp: number; next_level_xp: number } | null>(null);
  const [currentSquadId, setCurrentSquadId] = useState<string | null>(null);
  const [selectedRival, setSelectedRival] = useState<MapRival | null>(null);
  const [celebration, setCelebration] = useState<GameNotice | null>(null);
  const [cascade, setCascade] = useState<GameNotice[]>([]);
  const [showCityDrop, setShowCityDrop] = useState(false);
  const [focusSignal, setFocusSignal] = useState(0);
  const [cosmetics, setCosmetics] = useState<CosmeticPreferences>({ trailSku: "trail_default", avatarSku: null });
  const locationWatchId = useRef<number | null>(null);
  const locationRef = useRef<GeolocationPosition | null>(null);
  const gpsWelcomeRef = useRef(false);
  const { session } = useAuthSession();
  const trackMilestone = useTerraRunAnalytics(session?.access_token, session?.user.id);

  useEffect(() => {
    if (!session?.access_token || !API_BASE_URL) {
      setCurrentSquadId(null);
      return;
    }
    let cancelled = false;
    fetch(`${API_BASE_URL}/api/squads`, { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then((response) => response.ok ? response.json() : [])
      .then((squads: Array<{ id?: string }>) => {
        if (!cancelled) setCurrentSquadId(squads[0]?.id ?? null);
      })
      .catch(() => { if (!cancelled) setCurrentSquadId(null); });
    return () => { cancelled = true; };
  }, [session?.access_token]);
  const { soundOn, hapticsOn, toggle: toggleSound, toggleHaptics, arm: armFeedback, play: playFeedback } = useGameFeedback();
  // A looping Lottie is a permanent frame tax, so the phone that cannot pay it
  // does not see the sparkle at all.
  const { budget: streetBudget } = useDeviceBudget();

  // `play` gets a new identity whenever the sound preference flips. Reading it
  // through a ref keeps that flip from re-arming the splash timer, which would
  // otherwise re-open the onboarding card every time the player taps the
  // speaker button.
  const playFeedbackRef = useRef(playFeedback);
  useEffect(() => { playFeedbackRef.current = playFeedback; }, [playFeedback]);

  useEffect(() => {
    const update = (event?: Event) => {
      const detail = event instanceof CustomEvent ? event.detail as CosmeticPreferences : null;
      setCosmetics(detail ?? readCosmetics());
    };
    update();
    window.addEventListener(COSMETIC_EVENT, update);
    return () => window.removeEventListener(COSMETIC_EVENT, update);
  }, []);

  const refreshTerritory = useCallback(async (position: GeolocationPosition) => {
    if (!API_BASE_URL) return;

    const params = new URLSearchParams({
      lat: String(position.coords.latitude),
      lon: String(position.coords.longitude),
      // The API caps this server-side. Ask for the widest supported local view
      // so ownership colour remains visible around the runner.
      radius: "0.08",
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

  // Fog is lifted server-side as GPS samples arrive, so the map polls the
  // charted set on the same gentle cadence as territory.
  const accessToken = session?.access_token;
  const refreshExploration = useCallback(async (position: GeolocationPosition) => {
    if (!API_BASE_URL || !accessToken) return;
    const params = new URLSearchParams({
      lat: String(position.coords.latitude),
      lon: String(position.coords.longitude),
      rings: "4",
    });
    try {
      const response = await fetch(`${API_BASE_URL}/api/exploration?${params}`, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) return;
      const data = (await response.json()) as { cells?: string[] };
      setCharted(data.cells ?? []);
    } catch {
      // The last charted view stays on screen until the next sample.
    }
  }, [accessToken]);

  useEffect(() => {
    if (!session?.access_token) setCharted(null);
  }, [session?.access_token]);

  const refreshGame = useCallback(async () => {
    if (!API_BASE_URL || !session) return;
    const headers = { Authorization: `Bearer ${session.access_token}` };
    const [questBoard, stats, bank] = await Promise.all([
      fetch(`${API_BASE_URL}/api/game/quests`, { headers }),
      fetch(`${API_BASE_URL}/api/territory/stats`, { headers }),
      fetch(`${API_BASE_URL}/api/store/me`, { headers }),
    ]);
    if (questBoard.ok) {
      const data = await questBoard.json() as { daily: DailyQuest[] };
      setQuests(data.daily);
    }
    if (bank.ok) {
      const data = await bank.json() as { tokens?: number };
      setTokens(data.tokens ?? 0);
    }
    if (stats.ok) {
      const data = await stats.json() as {
        city_rank: number; streak_days?: number; streak_best?: number; streak_today?: boolean; streak_at_risk?: boolean;
        streak_freeze_price?: number | null;
        defence_days?: number; defence_best?: number; defence_today?: boolean; consistency?: number;
        level?: number; level_xp?: number; next_level_xp?: number;
      };
      setCityRank(data.city_rank);
      setStreak({
        days: data.streak_days ?? 0,
        best: data.streak_best ?? 0,
        today: data.streak_today ?? false,
        atRisk: data.streak_at_risk ?? false,
        freezePrice: data.streak_freeze_price ?? null,
      });
      setDefence({
        days: data.defence_days ?? 0,
        best: data.defence_best ?? 0,
        today: data.defence_today ?? false,
      });
      setConsistency(data.consistency ?? 0);
      setLevel({ level: data.level ?? 1, level_xp: data.level_xp ?? 0, next_level_xp: data.next_level_xp ?? 500 });
    }
  }, [session]);

  const { run, start, stop, resume, discard, dismissSummary } = useRunTracker({
    accessToken: session?.access_token,
    userId: session?.user.id,
    onPosition: setLocation,
    onTerritoryChange: () => {
      if (locationRef.current) {
        void refreshTerritory(locationRef.current);
        void refreshExploration(locationRef.current);
      }
      void refreshGame();
    },
    onTerritoryEvent: ({ claimed, enclosed }) => {
      if (claimed) trackMilestone("first_claimed_block");
      if (enclosed) trackMilestone("first_loop");
      playFeedback(enclosed ? "loop" : "claim");
      const message = enclosed ? gameCopy.loop : claimed > 1 ? gameCopy.combo : gameCopy.first_claim;
      setCelebration({
        id: `run-${Date.now()}`,
        title: message.title,
        body: enclosed ? `${enclosed} enclosed blocks are now yours.` : claimed > 1 ? `${claimed} fresh blocks joined your territory.` : message.body,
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

  const handleNotice = useCallback((notice: GameNotice) => {
    playFeedback(notice.tone === "warning" ? "warning" : notice.tone === "prize" ? "reward" : "tap");
  }, [playFeedback]);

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
      if (!gpsWelcomeRef.current) {
        gpsWelcomeRef.current = true;
        setFocusSignal((value) => value + 1);
        playFeedbackRef.current("gps");
        setCelebration({ id: `gps-${Date.now()}`, title: gameCopy.first_fix.title, body: gameCopy.first_fix.body, tone: "challenge" });
      }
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
      if (!locationRef.current) return;
      void refreshTerritory(locationRef.current);
      void refreshExploration(locationRef.current);
    }, 5_000);
    return () => window.clearInterval(poller);
  }, [refreshExploration, refreshTerritory]);

  useEffect(() => () => {
    if (locationWatchId.current !== null) navigator.geolocation.clearWatch(locationWatchId.current);
  }, []);

  useEffect(() => { void refreshGame(); }, [refreshGame]);

  useEffect(() => {
    if (!run.summary) return;
    playFeedback("finish");
    void refreshGame();
    const blocks = run.summary.claimed + run.summary.enclosed;
    setCascade(rewardCascade(
      (run.summary.rewards ?? []).map((reward) => ({ title: reward.title, body: reward.body, xp: reward.xp ?? 0, tone: reward.tone })),
      {
        title: gameCopy.saved.title,
        body: blocks ? `${blocks} blocks changed colour.` : gameCopy.saved.body,
        xp: run.summary.xp,
        held: run.summary.rewards_held,
      },
    ));
  }, [playFeedback, refreshGame, run.summary]);

  const distance = useMemo(() => (run.distanceMeters / 1000).toFixed(2), [run.distanceMeters]);
  const nextQuest = quests.find((quest) => !quest.done) ?? null;
  const shownQuest = nextQuest ?? quests[0] ?? null;
  const questXp = quests.reduce((total, quest) => total + (quest.done ? quest.xp : 0), 0);
  const freeze = streak
    ? freezeAction({ days: streak.days, todayRan: streak.today, price: streak.freezePrice, tokens: tokens ?? 0 })
    : { visible: false, label: "", disabled: true, hint: "" };

  const holdStreak = useCallback(async () => {
    if (!session || !API_BASE_URL) return;
    const response = await fetch(`${API_BASE_URL}/api/store/streak-freeze`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
    });
    const data = await response.json().catch(() => ({})) as {
      detail?: string; streak_days?: number; wallet?: { tokens?: number };
    };
    if (!response.ok) {
      setStreakNotice(data.detail ?? "The city could not hold today. Try again in a moment.");
      return;
    }
    armFeedback();
    playFeedback("reward");
    setTokens(data.wallet?.tokens ?? null);
    setStreakNotice(`Today is held. ${data.streak_days ?? streak?.days ?? 0} days survive the miss.`);
    void refreshGame();
  }, [armFeedback, playFeedback, refreshGame, session, streak?.days]);

  if (loading) {
    const lesson = splashLessons[splashStep];
    const LessonIcon = lesson.Icon;
    return (
      <main className="game-splash">
        <div className="splash-route" aria-hidden="true"><i /><i /><i /></div>
        <header className="splash-brand"><Footprints size={20} strokeWidth={2.2} /><span>TERRA<em>RUN</em></span></header>
        <section className="splash-lesson" aria-live="polite">
          <span className="splash-lesson__icon"><LessonIcon size={22} /></span>
          <p className="kicker">THE CITY IS THE COURSE · {splashStep + 1}/3</p>
          <h1>{lesson.title}</h1>
          <p>{lesson.body}</p>
        </section>
        <ol className="splash-steps" aria-hidden="true">
          {splashLessons.map((item, index) => <li key={item.title} className={index <= splashStep ? "is-on" : ""} />)}
        </ol>
        <small className="splash-status">Surveying the city board…</small>
      </main>
    );
  }

  return (
    <main className="game-shell">
      <section className="game-world" aria-label="TerraRun game map">
        <TerritoryMap location={location} path={run.path} tiles={tiles} charted={charted} runnerName={session?.user.username ?? "Scout"} currentUserId={session?.user.id} currentSquadId={currentSquadId} follow={run.isRunning} focusSignal={focusSignal} trailSku={cosmetics.trailSku} avatarSku={cosmetics.avatarSku} onRivalSelect={setSelectedRival} />
        <div className="map-atmosphere" aria-hidden="true"><i /><i /><i /></div>
        <div className="map-vignette" aria-hidden="true" />

        <header className="game-hud">
          <Link className="wordmark" href="/"><span className="wordmark__mark"><Footprints size={14} strokeWidth={2.4} /></span>terra<span>run</span></Link>
          <div className="hud-actions">
            <span className="xp-chip" title="XP banked from today's quests"><Sparkles size={13} strokeWidth={2.2} /><b>{questXp}</b><small>QUEST XP</small></span>
            {streak && (streak.days > 0 || streak.best > 0) && (
              <span
                className={`streak-chip${streak.days === 0 ? " streak-chip--lapsed" : streak.atRisk ? " streak-chip--risk" : ""}`}
                title={`${streak.days === 0 ? gameCopy.streak_broken.title : streak.atRisk ? gameCopy.streak_risk.title : `${streak.days}-day streak.`} Best: ${streak.best}.`}
              >
                <b><Flame size={12} strokeWidth={2.6} /></b>{streak.days > 0 && <span>{streak.days}</span>}<small>{streak.days === 0 ? "START AGAIN" : streak.atRisk ? "RUN TODAY" : "DAY STREAK"}</small>
                {freeze.visible && <button
                  type="button"
                  className="streak-freeze__button"
                  onClick={() => { if (streakNotice) setStreakNotice(""); void holdStreak(); }}
                  disabled={freeze.disabled}
                  title={freeze.hint}
                >{freeze.label}</button>}
              </span>
            )}
            <RunnerAvatar seed={session?.user.username ?? "terrarun-runner"} size={38} />
            <AuthControls />
          </div>
        </header>

        <aside className="mission-hud">
          <div className="mission-hud__eyebrow"><span className="pulse-dot" /><Target size={13} strokeWidth={2.4} /> TODAY&apos;S QUEST {nextQuest ? <b>+{nextQuest.xp} XP</b> : quests.length ? <b>BOARD CLEARED</b> : null}</div>
          <h1>{!location ? "Find yourself." : nextQuest ? nextQuest.label : quests.length ? "Today is cleared." : "Loading today's board."}</h1>
          <p>{!location ? "Turn on location." : nextQuest ? `${Math.max(0, nextQuest.target - nextQuest.progress)} more to go.` : "Every quest is banked. A fresh board lands tomorrow."}</p>
          <div className="mission-hud__progress"><span style={{ width: `${shownQuest ? Math.min(100, shownQuest.progress / shownQuest.target * 100) : 0}%` }} /></div>
          <small>{shownQuest ? `${shownQuest.progress}/${shownQuest.target} · +${shownQuest.xp} XP${shownQuest.done ? " banked" : ""}` : "Board syncing…"}</small>
          <div className="mission-hud__quests" aria-label="Today's quests">
            {quests.map((quest) => <span key={quest.id} className={quest.done ? "is-done" : quest.id === nextQuest?.id ? "is-active" : ""} title={quest.label} />)}
          </div>
          <ClaimSparkle active={run.isRunning && streetBudget.effects} />
        </aside>

        <div className="map-controls">
          <button className="round-control" onClick={() => { armFeedback(); playFeedback("tap"); setFocusSignal((value) => value + 1); locateMe(); }} aria-label="Find my location"><LocateFixed size={20} strokeWidth={2.1} /></button>
          <div className={`gps-pill gps-pill--${locationState}`}>
            <span /> {locationState === "ready" ? "GPS locked" : locationState === "blocked" ? "Tap to enable GPS" : "Finding GPS"}
          </div>
        </div>

        <section className={`run-dock${run.isRunning ? " is-live" : ""}`} aria-label="Run controls">
          <div className="run-dock__stats">
            <div><b>{distance}</b><span>KM MOVED</span></div>
            <div><b>{run.isRunning ? formatDuration(run.durationSeconds) : cityRank ? `#${cityRank}` : "—"}</b><span>{run.isRunning ? "ELAPSED" : "CITY RANK"}</span></div>
            <div><b>{streak?.days ?? 0}</b><span>DAY STREAK</span></div>
          </div>
          <div className="run-dock__row">
            <button type="button" className="dock-key" onClick={() => { armFeedback(); toggleHaptics(); }} aria-pressed={hapticsOn} aria-label={hapticsOn ? "Turn vibrations off" : "Turn vibrations on"}>
              <Vibrate size={20} strokeWidth={2} /><span>{hapticsOn ? "Haptics" : "Silent"}</span>
            </button>
            <button
              type="button"
              disabled={run.isStarting || run.isSaving}
              className={`run-disc${run.isRunning ? " is-live" : ""}`}
              onClick={() => {
                armFeedback();
                if (!run.isRunning && !session) {
                  window.dispatchEvent(new Event("terrarun-open-signup"));
                  return;
                }
                if (run.canResume) { playFeedback("tap"); void resume(); return; }
                if (run.isRunning) { playFeedback("tap"); void stop(); } else { playFeedback("start"); void start(); }
              }}
              aria-label={run.isRunning ? "Finish run" : "Start run"}
            >
              <span className="run-disc__icon">{run.isRunning ? <Square size={22} strokeWidth={2.4} fill="currentColor" /> : <Play size={26} strokeWidth={2.2} fill="currentColor" />}</span>
              <span className="run-disc__label">{run.isSaving ? "Saving" : run.canResume ? "Continue" : run.isStarting ? "Starting" : run.isRunning ? "Finish" : "Start run"}</span>
            </button>
            <button type="button" className="dock-key" onClick={() => { armFeedback(); toggleSound(); }} aria-pressed={soundOn} aria-label={soundOn ? "Turn game sounds off" : "Turn game sounds on"}>
              {soundOn ? <Volume2 size={20} strokeWidth={2} /> : <VolumeX size={20} strokeWidth={2} />}<span>{soundOn ? "Audio on" : "Muted"}</span>
            </button>
          </div>
        </section>
        {location && !run.isRunning && !showCityDrop && !run.error && <aside className="map-waiting" aria-live="polite">
          <span className="map-waiting__finger" aria-hidden="true"><Navigation size={20} strokeWidth={2.2} /></span>
          <div><p>YOUR MAP IS READY</p><b>It&apos;s waiting for you.</b><small>Tap Start run. Move. Claim purple.</small></div>
        </aside>}
        {run.error && <p className="run-error">{run.error}{run.canResume && <button onClick={discard}>Discard saved run</button>}</p>}
        {streakNotice && <p className="streak-notice" aria-live="polite">{streakNotice}<button onClick={() => setStreakNotice("")} aria-label="Dismiss streak message">×</button></p>}
        {run.queued > 0 && <p className="run-queued" aria-live="polite">{run.queued} GPS point{run.queued === 1 ? "" : "s"} saved on this device. They sync when you are back online.</p>}
        {run.summary && <aside className="run-recap" aria-live="polite"><span><Trophy size={20} strokeWidth={2.2} /></span><div><p>RUN SAVED</p><b>{run.summary.claimed + run.summary.enclosed} blocks · {Math.round(run.distanceMeters)}m</b><small>{run.summary.rewards_held ? "GPS check held this run's rewards. The run stays in your history." : run.summary.rewards?.length ? `+${run.summary.xp} XP · ${run.summary.rewards.length} reward${run.summary.rewards.length === 1 ? "" : "s"} banked` : `+${run.summary.xp} XP · saved to your city history`}</small></div><button onClick={dismissSummary} aria-label="Close run recap">×</button></aside>}
        <div className="territory-legend" aria-label="Territory colours"><span><i className="mine" /> Yours</span><span><i className="rival" /> Rival</span><span><i className="open" /> Open</span>{charted && <span><i className="fog" /> Fog</span>}</div>
        <div className="smart-tip">✦ {tip}</div>
        {selectedRival && <aside className="rival-card" aria-label={`${selectedRival.username} actions`}>
          <button className="rival-card__close" onClick={() => setSelectedRival(null)} aria-label="Close runner actions">×</button>
          <RunnerAvatar seed={selectedRival.username} size={48} />
          <div><p>RIVAL RUNNER</p><h2>{selectedRival.username}</h2><small>Holding a {selectedRival.strength}% strong block nearby</small></div>
          <div className="rival-card__actions"><button onClick={() => void signalRival("HYPE")}><ThumbsUp size={14} /> Hype</button><button onClick={() => void signalRival("CHALLENGE")}><Zap size={14} /> I&apos;m coming</button><button onClick={() => void signalRival("DEFEND")}><Shield size={14} /> Back off</button></div>
        </aside>}
        <CityPulse accessToken={session?.access_token} userId={session?.user.id} notice={celebration} queue={cascade} onDismiss={() => { if (cascade.length) setCascade((current) => current.slice(1)); else setCelebration(null); }} onAppear={handleNotice} />
        {showCityDrop && <GameKickoff
          rank={cityRank}
          onDismiss={() => { trackMilestone("onboarding_completed"); setShowCityDrop(false); }}
          onPlay={() => {
            armFeedback(); playFeedback("start"); trackMilestone("onboarding_completed");
            setShowCityDrop(false);
            if (!session) window.dispatchEvent(new Event("terrarun-open-signup"));
            else if (!run.isRunning) void start();
          }}
        />}
        <GameHub accessToken={session?.access_token} userId={session?.user.id} currentSquadId={currentSquadId} latestRun={run.summary ? { claimed: run.summary.claimed, enclosed: run.summary.enclosed, distanceMeters: run.distanceMeters, username: session?.user.username } : null} defence={defence} consistency={consistency} level={level} onSquadInteraction={() => trackMilestone("first_squad_interaction")} />
        <PwaControls accessToken={session?.access_token} compact />
        <SupportDesk accessToken={session?.access_token} />
      </section>
    </main>
  );
}

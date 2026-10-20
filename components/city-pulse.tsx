"use client";

import { useCallback, useEffect, useState } from "react";

export type GameNotice = {
  id: string;
  title: string;
  body: string;
  tone: "prize" | "claim" | "warning" | "challenge";
  xp?: number;
};

const api = process.env.NEXT_PUBLIC_API_BASE_URL;
const seenKey = (userId?: string) => `terrarun.pulse.seen.v2.${userId ?? "guest"}`;

export function CityPulse({ accessToken, userId, notice, onDismiss, onAppear }: { accessToken?: string; userId?: string; notice?: GameNotice | null; onDismiss?: () => void; onAppear?: (notice: GameNotice) => void }) {
  const [inbox, setInbox] = useState<GameNotice[]>([]);
  const active = notice ?? inbox[0];

  const loadPulse = useCallback(async () => {
    if (!api || !accessToken) return;
    const response = await fetch(`${api}/api/game/pulse`, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!response.ok) return;
    const events = await response.json() as GameNotice[];
    let seen: Set<string>;
    try { seen = new Set<string>(JSON.parse(window.localStorage.getItem(seenKey(userId)) ?? "[]")); } catch { seen = new Set(); }
    const queued = new Set(inbox.map((event) => event.id));
    const fresh = events.filter((event) => !seen.has(event.id) && !queued.has(event.id)).reverse();
    if (!fresh.length) return;
    setInbox((current) => [...current, ...fresh].slice(0, 12));
  }, [accessToken, inbox, userId]);

  useEffect(() => {
    void loadPulse();
    const interval = window.setInterval(() => void loadPulse(), 20_000);
    return () => window.clearInterval(interval);
  }, [loadPulse]);

  useEffect(() => { if (active) onAppear?.(active); }, [active?.id, onAppear]);

  if (!active) return null;
  const bigMoment = active.tone === "prize" && Boolean(active.xp && active.xp >= 20);
  const dismiss = () => {
    if (notice) onDismiss?.();
    else {
      try {
        const existing = JSON.parse(window.localStorage.getItem(seenKey(userId)) ?? "[]") as string[];
        window.localStorage.setItem(seenKey(userId), JSON.stringify([...new Set([...existing, active.id])].slice(-150)));
      } catch { /* Seeing a notice is still useful if storage is unavailable. */ }
      setInbox((current) => current.slice(1));
    }
  };

  const card = <aside key={active.id} className={`city-pulse city-pulse--${active.tone}${bigMoment ? " city-pulse--big" : ""}`} aria-live="polite">
    <div className="city-pulse__confetti" aria-hidden="true">{Array.from({ length: 9 }, (_, index) => <i key={index} />)}</div>
    <div className="city-pulse__burst">{active.tone === "warning" ? "⚠" : active.tone === "challenge" ? "⚡" : "✦"}</div>
    <div><p>{active.title}</p><b>{active.body}</b>{active.xp ? <small>+{active.xp} XP banked</small> : null}</div>
    <button className={bigMoment ? "city-pulse__cta" : undefined} onClick={dismiss} aria-label={bigMoment ? "Collect reward" : "Dismiss city update"}>{bigMoment ? "Nice!" : "×"}</button>
  </aside>;
  return bigMoment ? <div className="city-pulse-scrim">{card}</div> : card;
}

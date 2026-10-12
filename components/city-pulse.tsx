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
const seenKey = "terrarun.pulse.seen.v1";

export function CityPulse({ accessToken, notice, onDismiss }: { accessToken?: string; notice?: GameNotice | null; onDismiss?: () => void }) {
  const [inbox, setInbox] = useState<GameNotice[]>([]);
  const active = notice ?? inbox[0];

  const loadPulse = useCallback(async () => {
    if (!api || !accessToken) return;
    const response = await fetch(`${api}/api/game/pulse`, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!response.ok) return;
    const events = await response.json() as GameNotice[];
    const seen = new Set<string>(JSON.parse(window.localStorage.getItem(seenKey) ?? "[]"));
    const fresh = events.filter((event) => !seen.has(event.id)).reverse();
    if (!fresh.length) return;
    fresh.forEach((event) => seen.add(event.id));
    window.localStorage.setItem(seenKey, JSON.stringify([...seen].slice(-100)));
    setInbox((current) => [...current, ...fresh].slice(-5));
  }, [accessToken]);

  useEffect(() => {
    void loadPulse();
    const interval = window.setInterval(() => void loadPulse(), 20_000);
    return () => window.clearInterval(interval);
  }, [loadPulse]);

  if (!active) return null;
  const dismiss = () => {
    if (notice) onDismiss?.();
    else setInbox((current) => current.slice(1));
  };

  return <aside className={`city-pulse city-pulse--${active.tone}`} aria-live="polite">
    <div className="city-pulse__confetti" aria-hidden="true">{Array.from({ length: 9 }, (_, index) => <i key={index} />)}</div>
    <div className="city-pulse__burst">{active.tone === "warning" ? "⚠" : active.tone === "challenge" ? "⚡" : "✦"}</div>
    <div><p>{active.title}</p><b>{active.body}</b>{active.xp ? <small>+{active.xp} XP banked</small> : null}</div>
    <button onClick={dismiss} aria-label="Dismiss city update">×</button>
  </aside>;
}

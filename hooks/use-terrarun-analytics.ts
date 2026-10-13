"use client";

import { useCallback, useEffect } from "react";

const api = process.env.NEXT_PUBLIC_API_BASE_URL;
const visitorKey = "terrarun.analytics.visitor.v2";
const queueKey = "terrarun.analytics.queue.v2";
type Milestone = "onboarding_completed" | "first_gps_fix" | "first_claimed_block" | "first_loop" | "first_squad_interaction" | "week_one_return" | "session_started" | "run_started" | "run_completed" | "run_recovered" | "gps_denied" | "reward_viewed";
type QueuedEvent = { eventType: Milestone; visitorId: string };

function visitorId() { let id = window.localStorage.getItem(visitorKey); if (!id) { id = crypto.randomUUID(); window.localStorage.setItem(visitorKey, id); } return id; }
function readQueue(): QueuedEvent[] { try { return JSON.parse(window.localStorage.getItem(queueKey) ?? "[]") as QueuedEvent[]; } catch { return []; } }
function saveQueue(events: QueuedEvent[]) { window.localStorage.setItem(queueKey, JSON.stringify(events.slice(-30))); }
function sentKey(userId?: string) { return `terrarun.analytics.milestones.v2.${userId ?? visitorId()}`; }
function sent(userId?: string) { try { return new Set<Milestone>(JSON.parse(window.localStorage.getItem(sentKey(userId)) ?? "[]") as Milestone[]); } catch { return new Set<Milestone>(); } }
function markSent(eventType: Milestone, userId?: string) { const current = sent(userId); current.add(eventType); window.localStorage.setItem(sentKey(userId), JSON.stringify([...current])); }

async function flushQueue(accessToken?: string, userId?: string) {
  if (!api || !navigator.onLine) return;
  const pending = readQueue(); const retry: QueuedEvent[] = [];
  for (const event of pending) {
    try {
      const response = await fetch(`${api}/api/analytics/events`, { method: "POST", headers: { "Content-Type": "application/json", ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) }, body: JSON.stringify({ event_type: event.eventType, visitor_id: event.visitorId }) });
      if (!response.ok) throw new Error("analytics rejected");
      markSent(event.eventType, userId);
    } catch { retry.push(event); }
  }
  saveQueue(retry);
}

export function useTerraRunAnalytics(accessToken?: string, userId?: string) {
  useEffect(() => { void flushQueue(accessToken, userId); const retry = () => void flushQueue(accessToken, userId); window.addEventListener("online", retry); return () => window.removeEventListener("online", retry); }, [accessToken, userId]);
  return useCallback((eventType: Milestone) => {
    if (!api || sent(userId).has(eventType) || readQueue().some((event) => event.eventType === eventType)) return;
    saveQueue([...readQueue(), { eventType, visitorId: visitorId() }]);
    void flushQueue(accessToken, userId);
  }, [accessToken, userId]);
}

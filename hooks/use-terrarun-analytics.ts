"use client";

import { useCallback, useEffect } from "react";

const api = process.env.NEXT_PUBLIC_API_BASE_URL;
const visitorKey = "terrarun.analytics.visitor.v1";
const sentKey = "terrarun.analytics.milestones.v1";
const queueKey = "terrarun.analytics.queue.v1";
type Milestone = "onboarding_completed" | "first_gps_fix" | "first_claimed_block" | "first_loop" | "first_squad_interaction" | "week_one_return";
type QueuedEvent = { eventType: Milestone; visitorId: string; token?: string };

function visitorId() { let id = window.localStorage.getItem(visitorKey); if (!id) { id = crypto.randomUUID(); window.localStorage.setItem(visitorKey, id); } return id; }
function queued(): QueuedEvent[] { try { return JSON.parse(window.localStorage.getItem(queueKey) ?? "[]"); } catch { return []; } }
function saveQueue(events: QueuedEvent[]) { window.localStorage.setItem(queueKey, JSON.stringify(events)); }
function sent() { try { return new Set<Milestone>(JSON.parse(window.localStorage.getItem(sentKey) ?? "[]")); } catch { return new Set<Milestone>(); } }
function markSent(eventType: Milestone) { const current = sent(); current.add(eventType); window.localStorage.setItem(sentKey, JSON.stringify([...current])); }

async function flushQueue() {
  if (!api || !navigator.onLine) return;
  const pending = queued(); const retry: QueuedEvent[] = [];
  for (const event of pending) {
    try {
      const response = await fetch(`${api}/api/analytics/events`, { method: "POST", headers: { "Content-Type": "application/json", ...(event.token ? { Authorization: `Bearer ${event.token}` } : {}) }, body: JSON.stringify({ event_type: event.eventType, visitor_id: event.visitorId }) });
      if (!response.ok) throw new Error("analytics rejected");
      markSent(event.eventType);
    } catch { retry.push(event); }
  }
  saveQueue(retry);
}

export function useTerraRunAnalytics(accessToken?: string) {
  useEffect(() => { void flushQueue(); const retry = () => void flushQueue(); window.addEventListener("online", retry); return () => window.removeEventListener("online", retry); }, [accessToken]);
  return useCallback((eventType: Milestone) => {
    if (!api || sent().has(eventType) || queued().some((event) => event.eventType === eventType)) return;
    saveQueue([...queued(), { eventType, visitorId: visitorId(), token: accessToken }]);
    void flushQueue();
  }, [accessToken]);
}

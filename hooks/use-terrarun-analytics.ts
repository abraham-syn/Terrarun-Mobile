"use client";

import { useCallback } from "react";

const api = process.env.NEXT_PUBLIC_API_BASE_URL;
const visitorKey = "terrarun.analytics.visitor.v1";
const sentKey = "terrarun.analytics.milestones.v1";

function visitorId() {
  let id = window.localStorage.getItem(visitorKey);
  if (!id) {
    id = crypto.randomUUID();
    window.localStorage.setItem(visitorKey, id);
  }
  return id;
}

export function useTerraRunAnalytics(accessToken?: string) {
  return useCallback((eventType: "onboarding_completed" | "first_gps_fix" | "first_claimed_block" | "first_loop" | "first_squad_interaction" | "week_one_return") => {
    if (!api) return;
    const sent = new Set<string>(JSON.parse(window.localStorage.getItem(sentKey) ?? "[]"));
    if (sent.has(eventType)) return;
    sent.add(eventType);
    window.localStorage.setItem(sentKey, JSON.stringify([...sent]));
    const body = JSON.stringify({ event_type: eventType, visitor_id: visitorId() });
    void fetch(`${api}/api/analytics/events`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      body,
    }).catch(() => undefined);
  }, [accessToken]);
}

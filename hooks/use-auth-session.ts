"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "terrarun.session.v1";
const SESSION_EVENT = "terrarun-session-change";

export type TerraRunSession = {
  access_token: string;
  user: { id: string; username: string };
};

function readSession(): TerraRunSession | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) as TerraRunSession : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(session: TerraRunSession) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function clearAuthSession() {
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function useAuthSession() {
  const [session, setSession] = useState<TerraRunSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const refresh = () => setSession(readSession());
    refresh();
    setReady(true);
    window.addEventListener(SESSION_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(SESSION_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return { session, ready };
}

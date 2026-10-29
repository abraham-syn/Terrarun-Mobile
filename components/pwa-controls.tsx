"use client";

import { useEffect, useState } from "react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const api = process.env.NEXT_PUBLIC_API_BASE_URL;
const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
let deferredInstallEvent: InstallEvent | null = null;

function vapidBytes(key: string) {
  const padded = `${key}${"=".repeat((4 - key.length % 4) % 4)}`.replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(padded);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

type Preferences = { streak_reminders: boolean; rival_alerts: boolean };

export function PwaControls({ accessToken, compact = false }: { accessToken?: string; compact?: boolean }) {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(deferredInstallEvent);
  const [online, setOnline] = useState(true);
  const [status, setStatus] = useState("");
  const [preferences, setPreferences] = useState<Preferences | null>(null);

  useEffect(() => {
    if (!api || !accessToken) { setPreferences(null); return; }
    let cancelled = false;
    fetch(`${api}/api/push/preferences`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then((response) => response.ok ? response.json() : null)
      .then((data: Preferences | null) => { if (!cancelled) setPreferences(data); })
      .catch(() => { if (!cancelled) setPreferences(null); });
    return () => { cancelled = true; };
  }, [accessToken]);

  async function savePreference(key: keyof Preferences, value: boolean) {
    if (!api || !accessToken || !preferences) return;
    const next = { ...preferences, [key]: value };
    setPreferences(next);
    const response = await fetch(`${api}/api/push/preferences`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(next),
    });
    if (!response.ok) {
      setPreferences(preferences);
      setStatus("That preference could not be saved. Try again.");
    }
  }

  useEffect(() => {
    setOnline(navigator.onLine);
    const installed = (event: Event) => { event.preventDefault(); deferredInstallEvent = event as InstallEvent; setInstallEvent(deferredInstallEvent); };
    const reconnect = () => { setOnline(true); setStatus("Back online. Your city board is reconnecting."); };
    const disconnect = () => { setOnline(false); setStatus("Offline mode: your saved map shell is still here."); };
    window.addEventListener("beforeinstallprompt", installed);
    window.addEventListener("online", reconnect);
    window.addEventListener("offline", disconnect);
    return () => {
      window.removeEventListener("beforeinstallprompt", installed);
      window.removeEventListener("online", reconnect);
      window.removeEventListener("offline", disconnect);
    };
  }, []);

  async function install() {
    if (!installEvent) return setStatus("Use your browser’s Add to Home Screen control to install TerraRun.");
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    setStatus(choice.outcome === "accepted" ? "TerraRun is installing. Your city is one tap away." : "No pressure—install whenever you want.");
    deferredInstallEvent = null; setInstallEvent(null);
  }

  async function enableAlerts() {
    if (!accessToken) return setStatus("Create your runner first, then choose the alerts you want.");
    if (!("Notification" in window) || !("serviceWorker" in navigator)) return setStatus("This browser does not support web push alerts.");
    if (!vapidKey) return setStatus("City alerts are being prepared. In-app alerts are already on.");
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return setStatus("Alerts stay off until you choose to enable them.");
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidBytes(vapidKey) });
    const response = await fetch(`${api}/api/push/subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(subscription),
    });
    setStatus(response.ok ? "Alerts on: only meaningful city moments will ping you." : "We could not save your alert choice. Try again soon.");
  }

  if (compact) return null;
  return <section className="pwa-controls" aria-label="App and alert controls">
    <div><span className={`network-dot ${online ? "network-dot--online" : ""}`} /> <b>{online ? "Live city link" : "Offline map mode"}</b><small>{online ? "Your map reconnects automatically." : "Claims wait for a reliable connection."}</small></div>
    <div className="pwa-controls__actions"><button onClick={() => void install()}>↓ Install app</button><button onClick={() => void enableAlerts()}>✦ Turn on alerts</button></div>
    {preferences && <div className="push-prefs" aria-label="Alert preferences">
      <b>What may ping you</b>
      <label><input type="checkbox" checked={preferences.streak_reminders} onChange={(event) => void savePreference("streak_reminders", event.target.checked)} /> Streak reminders</label>
      <label><input type="checkbox" checked={preferences.rival_alerts} onChange={(event) => void savePreference("rival_alerts", event.target.checked)} /> Rival alerts</label>
      <small>In-app city updates always stay on. Alerts rest between 9 pm and 7 am.</small>
    </div>}
    {status && <p>{status}</p>}
  </section>;
}

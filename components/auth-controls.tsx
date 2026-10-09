"use client";

import { FormEvent, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { clearAuthSession, saveAuthSession, type TerraRunSession, useAuthSession } from "@/hooks/use-auth-session";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;
const OPEN_SIGNUP_EVENT = "terrarun-open-signup";

export function AuthControls() {
  const [open, setOpen] = useState(false); const [username, setUsername] = useState(""); const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false); const [message, setMessage] = useState(""); const [mounted, setMounted] = useState(false); const { session } = useAuthSession();
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const openSignup = () => { setCreating(true); setMessage("Claim your runner name to start this run."); setOpen(true); };
    window.addEventListener(OPEN_SIGNUP_EVENT, openSignup);
    return () => window.removeEventListener(OPEN_SIGNUP_EVENT, openSignup);
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!API_BASE_URL) return setMessage("Account service is unavailable. Please try again shortly.");
    if (username.trim().length < 3) return setMessage("Choose at least 3 characters.");
    const response = await fetch(`${API_BASE_URL}/api/auth/${creating ? "signup" : "login"}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }),
    });
    const result = await response.json().catch(() => ({})) as { detail?: string; access_token?: string; user?: TerraRunSession["user"] };
    if (!response.ok || !result.access_token || !result.user) return setMessage(result.detail || "We couldn’t start your session. Please try again.");
    saveAuthSession({ access_token: result.access_token, user: result.user });
    setOpen(false); setPassword(""); setMessage("");
  }
  if (session) return <button className="profile-dot" onClick={clearAuthSession} title="Sign out">●</button>;
  const sheet = <div className="auth-scrim" role="dialog" aria-modal="true"><form className="auth-sheet" onSubmit={submit}><button type="button" className="close" onClick={() => setOpen(false)}>×</button><span className="tiny-icon">✦</span><p className="kicker">YOUR RUNNER NAME</p><h2>{creating ? "Pick your kit." : "Welcome back."}</h2><p>One tiny account. Then the city is yours.</p><input aria-label="Username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" autoComplete="username" required /><input aria-label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password" autoComplete={creating ? "new-password" : "current-password"} minLength={6} required /><button className="primary-action" type="submit">{creating ? "Start claiming" : "Enter TerraRun"} <span>→</span></button><button className="switch-auth" type="button" onClick={() => { setCreating(!creating); setMessage(""); }}>{creating ? "Already running? Sign in" : "New here? Create a runner"}</button>{message && <small className="auth-message">{message}</small>}</form></div>;
  return <><button className="join-button" onClick={() => { setCreating(true); setMessage(""); setOpen(true); }}>Join the run <span>→</span></button>{open && mounted && createPortal(sheet, document.body)}</>;
}

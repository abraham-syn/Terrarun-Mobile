"use client";

import { FormEvent, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Footprints, UserRound, X } from "lucide-react";
import { clearAuthSession, saveAuthSession, type TerraRunSession, useAuthSession } from "@/hooks/use-auth-session";
import { OPEN_SUPPORT_EVENT } from "@/lib/support-context";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;
const OPEN_SIGNUP_EVENT = "terrarun-open-signup";
const OPEN_SIGNIN_EVENT = "terrarun-open-signin";

export function AuthControls() {
  const [open, setOpen] = useState(false); const [username, setUsername] = useState(""); const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false); const [message, setMessage] = useState(""); const [mounted, setMounted] = useState(false); const [submitting, setSubmitting] = useState(false); const [profileOpen, setProfileOpen] = useState(false); const { session } = useAuthSession();
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const openSignup = () => { setCreating(true); setMessage("Claim your runner name to start this run."); setOpen(true); };
    const openSignin = () => {
      clearAuthSession();
      setCreating(false);
      setPassword("");
      setMessage("Your runner session expired. Sign in to keep claiming.");
      setOpen(true);
    };
    window.addEventListener(OPEN_SIGNUP_EVENT, openSignup);
    window.addEventListener(OPEN_SIGNIN_EVENT, openSignin);
    return () => {
      window.removeEventListener(OPEN_SIGNUP_EVENT, openSignup);
      window.removeEventListener(OPEN_SIGNIN_EVENT, openSignin);
    };
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!API_BASE_URL) return setMessage("Account service is unavailable. Please try again shortly.");
    if (username.trim().length < 3) return setMessage("Choose at least 3 characters.");
    setSubmitting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/${creating ? "signup" : "login"}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: username.trim(), password }) });
      const result = await response.json().catch(() => ({})) as { detail?: string; access_token?: string; user?: TerraRunSession["user"] };
      if (!response.ok || !result.access_token || !result.user) return setMessage(result.detail || "We couldn’t start your session. Please try again.");
      saveAuthSession({ access_token: result.access_token, user: result.user }); setOpen(false); setPassword(""); setMessage("");
    } catch { setMessage("We couldn’t reach TerraRun. Check your connection and try again."); }
    finally { setSubmitting(false); }
  }
  if (session) return <div className="profile-menu-wrap"><button className="profile-dot" onClick={() => setProfileOpen((value) => !value)} aria-expanded={profileOpen} aria-label="Open runner menu"><UserRound size={17} strokeWidth={2.3} /></button>{profileOpen && <section className="profile-menu"><b>@{session.user.username}</b><small>Your runner is signed in.</small><button onClick={() => { setProfileOpen(false); window.dispatchEvent(new Event(OPEN_SUPPORT_EVENT)); }}>Get help</button><button onClick={() => { clearAuthSession(); setProfileOpen(false); }}>Sign out</button></section>}</div>;
  const sheet = <div className="auth-scrim" role="dialog" aria-modal="true" aria-label={creating ? "Create runner" : "Sign in"}><form className="auth-sheet" onSubmit={submit}><button type="button" className="close" onClick={() => setOpen(false)} aria-label="Close"><X size={17} strokeWidth={2.2} /></button><span className="tiny-icon"><Footprints size={17} strokeWidth={2.4} /></span><p className="kicker">YOUR RUNNER NAME</p><h2>{creating ? "Pick your kit." : "Welcome back."}</h2><p>One tiny account. Then the city is yours.</p><input aria-label="Username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" autoComplete="username" maxLength={24} required /><input aria-label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password" autoComplete={creating ? "new-password" : "current-password"} minLength={6} required /><button className="primary-action" type="submit" disabled={submitting}>{submitting ? "One moment…" : creating ? "Start claiming" : "Enter TerraRun"} <ArrowRight size={17} strokeWidth={2.4} /></button><button className="switch-auth" type="button" onClick={() => { setCreating(!creating); setMessage(""); }}>{creating ? "Already running? Sign in" : "New here? Create a runner"}</button>{message && <small className="auth-message" role="status">{message}</small>}</form></div>;
  return <><button className="join-button" onClick={() => { setCreating(true); setMessage(""); setOpen(true); }}>Join the run <ArrowRight size={15} strokeWidth={2.6} /></button>{open && mounted && createPortal(sheet, document.body)}</>;
}

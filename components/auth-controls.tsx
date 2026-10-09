"use client";

import { FormEvent, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

// Supabase's password provider requires an email-shaped identifier. Keep that
// implementation detail private: runners only ever choose a username.
const addressFor = (username: string) => `${username.trim().toLowerCase().replace(/[^a-z0-9_]/g, "")}@login.terrarun.app`;

export function AuthControls() {
  const [open, setOpen] = useState(false); const [username, setUsername] = useState(""); const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false); const [signedIn, setSignedIn] = useState(false); const [message, setMessage] = useState("");
  useEffect(() => { if (!supabase) return; supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session))); const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session))); return () => data.subscription.unsubscribe(); }, []);
  async function submit(event: FormEvent) { event.preventDefault(); if (!supabase) return setMessage("Sign-in is loading. Please try again."); if (username.trim().length < 3) return setMessage("Choose at least 3 characters."); const email = addressFor(username); const result = creating ? await supabase.auth.signUp({ email, password, options: { data: { username: username.trim() } } }) : await supabase.auth.signInWithPassword({ email, password }); if (result.error) return setMessage(result.error.message); if (creating && !result.data.session) return setMessage("Your runner was created, but this Supabase project still requires email confirmation. Disable Confirm email for username-only sign-up."); setMessage(creating ? "You’re in. Let’s claim your first block." : "Welcome back, runner."); }
  if (signedIn) return <button className="profile-dot" onClick={() => supabase?.auth.signOut()} title="Sign out">●</button>;
  return <><button className="join-button" onClick={() => setOpen(true)}>Join the run <span>→</span></button>{open && <div className="auth-scrim" role="dialog" aria-modal="true"><form className="auth-sheet" onSubmit={submit}><button type="button" className="close" onClick={() => setOpen(false)}>×</button><span className="tiny-icon">✦</span><p className="kicker">YOUR RUNNER NAME</p><h2>{creating ? "Pick your kit." : "Welcome back."}</h2><p>One tiny account. Then the city is yours.</p><input aria-label="Username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" autoComplete="username" required /><input aria-label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password" autoComplete={creating ? "new-password" : "current-password"} minLength={6} required /><button className="primary-action" type="submit">{creating ? "Start claiming" : "Enter TerraRun"} <span>→</span></button><button className="switch-auth" type="button" onClick={() => { setCreating(!creating); setMessage(""); }}>{creating ? "Already running? Sign in" : "New here? Create a runner"}</button>{message && <small className="auth-message">{message}</small>}</form></div>}</>;
}

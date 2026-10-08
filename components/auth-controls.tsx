"use client";

import { FormEvent, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export function AuthControls() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session)));
    return () => listener.subscription.unsubscribe();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return setMessage("Authentication is not configured yet.");
    const result = isSignUp
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    setMessage(result.error ? result.error.message : isSignUp ? "Check your email to confirm your account." : "Signed in.");
  }

  if (signedIn) return <button className="auth-button" onClick={() => supabase?.auth.signOut()}>Sign out</button>;

  return <div className="auth-controls"><button className="auth-button" onClick={() => setIsSignUp(false)}>Sign in</button><button className="auth-button secondary" onClick={() => setIsSignUp(true)}>Create account</button><form className="auth-form" onSubmit={submit}><input aria-label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email" required /><input aria-label="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" minLength={6} required /><button className="auth-button" type="submit">{isSignUp ? "Create" : "Continue"}</button>{message && <small>{message}</small>}</form></div>;
}

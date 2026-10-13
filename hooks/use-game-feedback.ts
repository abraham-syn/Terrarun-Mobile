"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const soundKey = "terrarun.feedback.sound.v1";
type Cue = "start" | "claim" | "loop" | "reward" | "warning" | "tap";
const notes: Record<Cue, number[]> = { start: [392, 523], claim: [523, 659], loop: [523, 659, 784], reward: [659, 784, 1047], warning: [196, 165], tap: [440] };

export function useGameFeedback() {
  const [soundOn, setSoundOn] = useState(false);
  const context = useRef<AudioContext | null>(null);
  const armed = useRef(false);
  useEffect(() => setSoundOn(window.localStorage.getItem(soundKey) === "on"), []);
  const arm = useCallback(() => {
    armed.current = true;
    if (!context.current) context.current = new AudioContext();
    if (context.current.state === "suspended") void context.current.resume();
  }, []);
  const toggle = useCallback(() => setSoundOn((on) => { const next = !on; window.localStorage.setItem(soundKey, next ? "on" : "off"); if (next) arm(); return next; }), [arm]);
  const play = useCallback((cue: Cue) => {
    if (!soundOn || !armed.current || document.hidden) return;
    const audio = context.current; if (!audio) return;
    const now = audio.currentTime;
    notes[cue].forEach((frequency, index) => {
      const oscillator = audio.createOscillator(); const gain = audio.createGain();
      oscillator.type = cue === "warning" ? "square" : "sine"; oscillator.frequency.setValueAtTime(frequency, now + index * .07);
      gain.gain.setValueAtTime(.0001, now + index * .07); gain.gain.exponentialRampToValueAtTime(.045, now + index * .07 + .012); gain.gain.exponentialRampToValueAtTime(.0001, now + index * .07 + .12);
      oscillator.connect(gain).connect(audio.destination); oscillator.start(now + index * .07); oscillator.stop(now + index * .07 + .14);
    });
    if (cue === "claim" || cue === "loop" || cue === "reward") navigator.vibrate?.(cue === "loop" ? [20, 45, 35] : 20);
  }, [soundOn]);
  return { soundOn, toggle, arm, play };
}

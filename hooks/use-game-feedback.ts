"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ambientBed } from "@/lib/ambient";
import { hapticPattern, soundPack, type Cue } from "@/lib/sound-pack";

export type { Cue } from "@/lib/sound-pack";

const soundKey = "terrarun.feedback.sound.v1";
const hapticsKey = "terrarun.feedback.haptics.v1";

export function useGameFeedback() {
  const [soundOn, setSoundOn] = useState(false);
  const [hapticsOn, setHapticsOn] = useState(true);
  const context = useRef<AudioContext | null>(null);
  const armed = useRef(false);
  const lastBuzz = useRef(0);
  const soundRef = useRef(false);
  const ambient = useRef<{ stop: () => void } | null>(null);

  const stopAmbient = useCallback(() => {
    ambient.current?.stop();
    ambient.current = null;
  }, []);

  const startAmbient = useCallback(() => {
    const audio = context.current;
    if (!audio || ambient.current) return;

    const master = audio.createGain();
    master.gain.setValueAtTime(0.0001, audio.currentTime);
    master.gain.exponentialRampToValueAtTime(ambientBed.gain, audio.currentTime + 3);

    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = ambientBed.filter;
    filter.Q.value = 0.4;
    master.connect(filter).connect(audio.destination);

    const voices = ambientBed.notes.map((frequency, index) => {
      const oscillator = audio.createOscillator();
      oscillator.type = index === 0 ? "sine" : "triangle";
      oscillator.frequency.value = frequency;
      oscillator.detune.value = index % 2 === 0 ? -4 : 4;
      const voice = audio.createGain();
      voice.gain.value = 0.6 / (index + 1);
      oscillator.connect(voice).connect(master);
      oscillator.start();
      return oscillator;
    });

    // A slow gain breath keeps the pad from becoming a dead hum.
    const breath = audio.createOscillator();
    breath.frequency.value = 1 / ambientBed.period;
    const depth = audio.createGain();
    depth.gain.value = ambientBed.swell;
    breath.connect(depth).connect(master.gain);
    breath.start();

    ambient.current = {
      stop: () => {
        master.gain.cancelScheduledValues(audio.currentTime);
        master.gain.setTargetAtTime(0.0001, audio.currentTime, 0.35);
        window.setTimeout(() => {
          for (const voice of voices) voice.stop();
          breath.stop();
          master.disconnect();
        }, 900);
      },
    };
  }, []);

  useEffect(() => {
    const storedSound = window.localStorage.getItem(soundKey) === "on";
    setSoundOn(storedSound);
    soundRef.current = storedSound;
    setHapticsOn(window.localStorage.getItem(hapticsKey) !== "off");
  }, []);

  useEffect(() => {
    soundRef.current = soundOn;
    if (soundOn && armed.current) startAmbient();
    else stopAmbient();
  }, [soundOn, startAmbient, stopAmbient]);

  useEffect(() => () => stopAmbient(), [stopAmbient]);

  const arm = useCallback(() => {
    armed.current = true;
    if (!context.current) context.current = new AudioContext();
    if (context.current.state === "suspended") void context.current.resume();
    if (soundRef.current) startAmbient();
  }, [startAmbient]);

  const toggle = useCallback(() => setSoundOn((on) => {
    const next = !on;
    window.localStorage.setItem(soundKey, next ? "on" : "off");
    if (next) arm();
    return next;
  }), [arm]);

  const toggleHaptics = useCallback(() => setHapticsOn((on) => {
    const next = !on;
    window.localStorage.setItem(hapticsKey, next ? "on" : "off");
    return next;
  }), []);

  const play = useCallback((cue: Cue) => {
    if (document.hidden) return;

    // Touch and sound are separate preferences: a muted phone can still buzz.
    if (hapticsOn) {
      const now = Date.now();
      if (cue !== "tap" || now - lastBuzz.current > 60) navigator.vibrate?.(hapticPattern(cue));
      lastBuzz.current = now;
    }

    const audio = context.current;
    if (!soundOn || !armed.current || !audio) return;

    const voice = soundPack[cue];
    const start = audio.currentTime + 0.01;

    const compressor = audio.createDynamicsCompressor();
    compressor.threshold.value = -20;
    compressor.knee.value = 14;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.18;
    compressor.connect(audio.destination);

    const bus = audio.createGain();
    bus.gain.value = voice.gain;
    bus.connect(compressor);

    voice.notes.forEach((frequency, index) => {
      const at = start + index * voice.spacing;
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      oscillator.type = voice.wave;
      oscillator.frequency.setValueAtTime(frequency, at);
      envelope.gain.setValueAtTime(0.0001, at);
      envelope.gain.exponentialRampToValueAtTime(1, at + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, at + voice.length);
      oscillator.connect(envelope).connect(bus);
      oscillator.start(at);
      oscillator.stop(at + voice.length + 0.05);
    });

    if (voice.bass) {
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(voice.bass, start);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(0.7, start + 0.02);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + voice.length * 1.6);
      oscillator.connect(envelope).connect(bus);
      oscillator.start(start);
      oscillator.stop(start + voice.length * 1.6 + 0.05);
    }

    if (voice.noise) {
      const frames = Math.max(1, Math.floor(audio.sampleRate * 0.24));
      const buffer = audio.createBuffer(1, frames, audio.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let index = 0; index < frames; index += 1) samples[index] = Math.random() * 2 - 1;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      const filter = audio.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 0.9;
      filter.frequency.setValueAtTime(voice.noise.from, start);
      filter.frequency.exponentialRampToValueAtTime(voice.noise.to, start + 0.2);
      const envelope = audio.createGain();
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(1, start + 0.03);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
      const level = audio.createGain();
      level.gain.value = voice.noise.gain;
      source.connect(filter).connect(envelope).connect(level).connect(compressor);
      source.start(start);
      source.stop(start + 0.26);
    }
  }, [hapticsOn, soundOn]);

  return { soundOn, hapticsOn, toggle, toggleHaptics, arm, play };
}

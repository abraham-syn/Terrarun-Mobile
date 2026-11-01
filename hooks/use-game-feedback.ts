"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ambientBed } from "@/lib/ambient";
import { ambientGain, audibleVoices, judgeCue, noiseTailMs, voiceLengthMs } from "@/lib/audio-mix";
import { hapticPattern, soundPack, type Cue } from "@/lib/sound-pack";

export type { Cue } from "@/lib/sound-pack";

const soundKey = "terrarun.feedback.sound.v1";
const hapticsKey = "terrarun.feedback.haptics.v1";

type Voice = { cue: Cue; startedAt: number; stop: () => void };

/**
 * One Web Audio graph for the whole app.
 *
 * Everything — the street bed and every cue — lands on the same compressor, so
 * the mix has one ceiling instead of one per sound, and the bed ducks while a cue
 * is ringing rather than being shouted over.
 */
export function useGameFeedback() {
  const [soundOn, setSoundOn] = useState(false);
  const [hapticsOn, setHapticsOn] = useState(true);
  const context = useRef<AudioContext | null>(null);
  const mix = useRef<DynamicsCompressorNode | null>(null);
  const armed = useRef(false);
  const lastBuzz = useRef(0);
  const soundRef = useRef(false);
  const bed = useRef<{ gain: GainNode; stop: () => void } | null>(null);
  const sounding = useRef<Voice[]>([]);
  const lastPlayed = useRef<Partial<Record<Cue, number>>>({});

  const duckBed = useCallback(() => {
    const audio = context.current;
    if (!audio || !bed.current) return;
    const active = audibleVoices(Date.now(), sounding.current).length;
    bed.current.gain.gain.setTargetAtTime(ambientGain(active), audio.currentTime, 0.12);
  }, []);

  const stopBed = useCallback(() => {
    const current = bed.current;
    if (!current) return;
    bed.current = null;
    current.stop();
  }, []);

  const startBed = useCallback(() => {
    const audio = context.current;
    if (!audio || bed.current) return;

    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = ambientBed.filter;
    filter.Q.value = 0.4;

    const output = audio.createGain();
    output.gain.setValueAtTime(0.0001, audio.currentTime);
    output.gain.exponentialRampToValueAtTime(ambientBed.gain, audio.currentTime + 3);
    filter.connect(output).connect(mix.current ?? audio.destination);

    const voices = ambientBed.notes.map((frequency, index) => {
      const oscillator = audio.createOscillator();
      oscillator.type = index === 0 ? "sine" : "triangle";
      oscillator.frequency.value = frequency;
      oscillator.detune.value = index % 2 === 0 ? -4 : 4;
      const voice = audio.createGain();
      voice.gain.value = 0.6 / (index + 1);
      oscillator.connect(voice).connect(filter);
      oscillator.start();
      return oscillator;
    });

    // A slow gain breath keeps the pad from becoming a dead hum.
    const breath = audio.createOscillator();
    breath.frequency.value = 1 / ambientBed.period;
    const depth = audio.createGain();
    depth.gain.value = ambientBed.swell;
    breath.connect(depth).connect(output.gain);
    breath.start();

    bed.current = {
      gain: output,
      stop: () => {
        output.gain.cancelScheduledValues(audio.currentTime);
        output.gain.setTargetAtTime(0.0001, audio.currentTime, 0.35);
        window.setTimeout(() => {
          for (const voice of voices) voice.stop();
          breath.stop();
          filter.disconnect();
          output.disconnect();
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
    if (soundOn && armed.current) startBed();
    else stopBed();
  }, [soundOn, startBed, stopBed]);

  useEffect(() => () => stopBed(), [stopBed]);

  const arm = useCallback(() => {
    armed.current = true;
    if (!context.current) {
      const audio = new AudioContext();
      const compressor = audio.createDynamicsCompressor();
      compressor.threshold.value = -20;
      compressor.knee.value = 14;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.18;
      compressor.connect(audio.destination);
      context.current = audio;
      mix.current = compressor;
    }
    if (context.current.state === "suspended") void context.current.resume();
    if (soundRef.current) startBed();
  }, [startBed]);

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

  const silence = useCallback((cue: Cue) => {
    const voice = sounding.current.find((entry) => entry.cue === cue);
    if (!voice) return;
    sounding.current = sounding.current.filter((entry) => entry !== voice);
    voice.stop();
  }, []);

  const play = useCallback((cue: Cue) => {
    if (document.hidden) return;

    const now = Date.now();
    const decision = judgeCue(cue, now, { lastPlayed: lastPlayed.current, sounding: sounding.current });
    if (decision.verdict === "repeat" || decision.verdict === "crowded" || decision.verdict === "masked") return;
    if (decision.verdict === "preempt") silence(decision.cue);
    lastPlayed.current[cue] = now;

    // Touch and sound are separate preferences: a muted phone can still buzz.
    if (hapticsOn) {
      if (cue !== "tap" || now - lastBuzz.current > 60) navigator.vibrate?.(hapticPattern(cue));
      lastBuzz.current = now;
    }

    const audio = context.current;
    if (!soundOn || !armed.current || !audio) return;

    const voice = soundPack[cue];
    const start = audio.currentTime + 0.01;
    const nodes: OscillatorNode[] = [];

    const bus = audio.createGain();
    bus.gain.value = voice.gain;
    bus.connect(mix.current ?? audio.destination);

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
      nodes.push(oscillator);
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
      nodes.push(oscillator);
    }

    let source: AudioBufferSourceNode | null = null;
    if (voice.noise) {
      const tail = noiseTailMs / 1_000;
      const frames = Math.max(1, Math.floor(audio.sampleRate * tail));
      const buffer = audio.createBuffer(1, frames, audio.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let index = 0; index < frames; index += 1) samples[index] = Math.random() * 2 - 1;
      source = audio.createBufferSource();
      source.buffer = buffer;
      const filter = audio.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 0.9;
      filter.frequency.setValueAtTime(voice.noise.from, start);
      filter.frequency.exponentialRampToValueAtTime(voice.noise.to, start + tail - 0.04);
      const envelope = audio.createGain();
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(1, start + 0.03);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + tail);
      const level = audio.createGain();
      level.gain.value = voice.noise.gain;
      source.connect(filter).connect(envelope).connect(level).connect(bus);
      source.start(start);
      source.stop(start + tail + 0.02);
    }

    const ended = voiceLengthMs(cue);
    const entry: Voice = {
      cue,
      startedAt: now,
      stop: () => {
        for (const node of nodes) {
          try {
            node.stop();
          } catch {
            /* already finished */
          }
        }
        if (source) {
          try {
            source.stop();
          } catch {
            /* already finished */
          }
        }
        bus.gain.setTargetAtTime(0, audio.currentTime, 0.02);
        window.setTimeout(() => bus.disconnect(), 120);
      },
    };
    sounding.current = [...sounding.current.filter((other) => other.cue !== cue), entry];
    duckBed();
    window.setTimeout(() => {
      sounding.current = audibleVoices(Date.now(), sounding.current);
      duckBed();
    }, ended + 40);
  }, [duckBed, hapticsOn, silence, soundOn]);

  return { soundOn, hapticsOn, toggle, toggleHaptics, arm, play };
}

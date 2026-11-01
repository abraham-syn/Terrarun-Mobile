/**
 * Who gets to make a noise.
 *
 * A run fires a claim cue for every GPS sample, so without rules the pack turns
 * into a stutter and the one moment that matters — the loop, the finish — is
 * buried under it. These are the rules, kept away from Web Audio so they can be
 * argued about in a test rather than listened for on a phone.
 */

import { ambientBed } from "./ambient";
import { soundPack, type Cue } from "./sound-pack";

export const mixRules = {
  /** Simultaneous cue voices before a newcomer has to earn a slot. */
  voices: 3,
  /** A cue cannot repeat itself inside this window, however often the game fires it. */
  repeatGapMs: 260,
  /** GPS samples arrive about once a second; a voice that outlives that is a stutter waiting to happen. */
  gpsIntervalMs: 1_000,
  /** Anything this important masks anything less important. */
  maskFloor: 2,
  /** Only a once-per-run moment may throw a ringing voice out. */
  preemptFloor: 4,
  /** The street bed falls to this fraction while a cue is sounding. */
  duck: 0.35,
};

export const cueRank: Record<Cue, number> = {
  tap: 0,
  gps: 1,
  start: 2,
  claim: 2,
  loop: 3,
  warning: 4,
  reward: 4,
  finish: 4,
};

export type Voice = { cue: Cue; startedAt: number };
export type MixState = { lastPlayed: Partial<Record<Cue, number>>; sounding: readonly Voice[] };
export type MixVerdict =
  | { verdict: "play" }
  | { verdict: "preempt"; cue: Cue }
  | { verdict: "repeat" | "crowded" | "masked" };

/** The engine rings a noise burst for exactly this long, so a voice's length can count it. */
export const noiseTailMs = 240;

export function voiceLengthMs(cue: Cue): number {
  const voice = soundPack[cue];
  const run = (voice.notes.length - 1) * voice.spacing * 1_000;
  const longest = Math.max(
    voice.length * 1_000,
    voice.bass ? voice.length * 1_000 * 1.6 : 0,
    voice.noise ? noiseTailMs : 0,
  );
  return Math.round(run + longest);
}

export function audibleVoices<T extends Voice>(now: number, sounding: readonly T[]): T[] {
  return sounding.filter((voice) => now - voice.startedAt < voiceLengthMs(voice.cue));
}

export function judgeCue(cue: Cue, now: number, state: MixState): MixVerdict {
  const rung = state.lastPlayed[cue];
  if (rung !== undefined && now - rung < mixRules.repeatGapMs) return { verdict: "repeat" };

  const sounding = audibleVoices(now, state.sounding);
  const rank = cueRank[cue];
  if (rank < mixRules.maskFloor && sounding.some((voice) => cueRank[voice.cue] >= mixRules.maskFloor)) {
    return { verdict: "masked" };
  }
  if (sounding.length < mixRules.voices) return { verdict: "play" };

  if (rank < mixRules.preemptFloor) return { verdict: "crowded" };
  const weakest = sounding.reduce((quietest, voice) => {
    const rank = cueRank[voice.cue];
    const other = cueRank[quietest.cue];
    return rank < other || (rank === other && voice.startedAt < quietest.startedAt) ? voice : quietest;
  });
  if (rank <= cueRank[weakest.cue]) return { verdict: "crowded" };
  return { verdict: "preempt", cue: weakest.cue };
}

export function ambientGain(active: number): number {
  return active > 0 ? ambientBed.gain * mixRules.duck : ambientBed.gain;
}

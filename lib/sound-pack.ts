/**
 * The sound and touch vocabulary of the game.
 *
 * Kept as plain data so the audio engine stays small and every cue can be
 * checked without opening a browser: no silent notes, no clipping, and heavier
 * haptics for heavier moments.
 */

export type Cue = "tap" | "start" | "claim" | "loop" | "reward" | "finish" | "warning" | "gps";

export type NoiseSweep = { from: number; to: number; gain: number };

export type Voice = {
  notes: number[];
  wave: OscillatorType;
  /** Seconds between the start of each note. */
  spacing: number;
  /** Seconds each note rings for. */
  length: number;
  gain: number;
  /** Optional sub-bass note that gives the cue weight on a phone speaker. */
  bass?: number;
  /** Optional filtered noise burst for sparkle. */
  noise?: NoiseSweep;
  haptic: number | number[];
};

export const cues: Cue[] = ["tap", "start", "claim", "loop", "reward", "finish", "warning", "gps"];

export const soundPack: Record<Cue, Voice> = {
  tap: { notes: [540], wave: "triangle", spacing: 0, length: 0.05, gain: 0.03, haptic: 8 },
  start: { notes: [392, 523, 659], wave: "triangle", spacing: 0.08, length: 0.16, gain: 0.05, bass: 196, haptic: [12, 40, 18] },
  claim: { notes: [523, 659], wave: "triangle", spacing: 0.07, length: 0.15, gain: 0.05, bass: 261, haptic: [10, 30, 22] },
  loop: {
    notes: [523, 659, 784, 1047],
    wave: "triangle",
    spacing: 0.07,
    length: 0.16,
    gain: 0.055,
    bass: 262,
    noise: { from: 900, to: 3_200, gain: 0.02 },
    haptic: [18, 45, 18, 45, 30],
  },
  reward: {
    notes: [659, 784, 1047],
    wave: "sine",
    spacing: 0.09,
    length: 0.22,
    gain: 0.06,
    bass: 330,
    noise: { from: 1_400, to: 4_200, gain: 0.022 },
    haptic: [16, 50, 16, 50, 40],
  },
  finish: { notes: [392, 523, 659, 784, 1047], wave: "triangle", spacing: 0.1, length: 0.2, gain: 0.055, bass: 196, haptic: [20, 40, 20, 40, 60] },
  warning: { notes: [196, 165], wave: "sawtooth", spacing: 0.12, length: 0.16, gain: 0.04, haptic: [40, 60, 40] },
  gps: { notes: [660, 880], wave: "sine", spacing: 0.1, length: 0.14, gain: 0.04, haptic: [10] },
};

export function hapticPattern(cue: Cue): number | number[] {
  return soundPack[cue].haptic;
}

import { describe, expect, it } from "vitest";
import { ambientBed } from "./ambient";
import type { Cue } from "./sound-pack";
import { ambientGain, audibleVoices, judgeCue, mixRules, voiceLengthMs, type MixState } from "./audio-mix";

const NOW = 10_000;

function state(partial: Partial<MixState> = {}): MixState {
  return { lastPlayed: {}, sounding: [], ...partial };
}

function ringing(cue: Cue, ago: number): { cue: Cue; startedAt: number } {
  return { cue, startedAt: NOW - ago };
}

describe("audio mix", () => {
  it("knows how long each voice actually rings", () => {
    expect(voiceLengthMs("tap")).toBe(50);
    expect(voiceLengthMs("finish")).toBe(720);
    expect(voiceLengthMs("claim")).toBe(310);
  });

  it("keeps every voice short enough to finish before the next GPS sample", () => {
    for (const cue of ["tap", "claim", "loop", "gps"] as Cue[]) {
      expect(voiceLengthMs(cue)).toBeLessThan(mixRules.gpsIntervalMs);
    }
  });

  it("will not ding the same claim twice inside one stride", () => {
    expect(judgeCue("claim", NOW, state({ lastPlayed: { claim: NOW - 90 } }))).toEqual({ verdict: "repeat" });
    expect(judgeCue("claim", NOW, state({ lastPlayed: { claim: NOW - mixRules.repeatGapMs } }))).toEqual({ verdict: "play" });
  });

  it("turns a fourth voice away instead of stacking it", () => {
    const busy = state({
      lastPlayed: { finish: NOW - 5_000 },
      sounding: [ringing("claim", 40), ringing("loop", 120), ringing("gps", 200)],
    });
    expect(judgeCue("tap", NOW, { ...busy, lastPlayed: { tap: NOW - 5_000 } })).toEqual({ verdict: "masked" });
    expect(judgeCue("claim", NOW, busy)).toEqual({ verdict: "crowded" });
  });

  it("lets a finished run cut through the voices still ringing", () => {
    const busy = state({
      lastPlayed: { tap: NOW - 5_000 },
      sounding: [ringing("claim", 40), ringing("loop", 120), ringing("gps", 200)],
    });
    expect(judgeCue("finish", NOW, busy)).toEqual({ verdict: "preempt", cue: "gps" });
  });

  it("gives a big moment the room without queueing behind a small one", () => {
    const one = state({ lastPlayed: { reward: NOW - 5_000 }, sounding: [ringing("claim", 40)] });
    expect(judgeCue("reward", NOW, one)).toEqual({ verdict: "play" });
    expect(judgeCue("tap", NOW, one)).toEqual({ verdict: "masked" });
  });

  it("counts only the voices that are still ringing", () => {
    const quiet = state({ sounding: [ringing("finish", 3_000), ringing("reward", 2_000)] });
    expect(audibleVoices(NOW, quiet.sounding)).toEqual([]);
    expect(judgeCue("claim", NOW, quiet)).toEqual({ verdict: "play" });
  });

  it("ducks the street bed while a cue is sounding", () => {
    expect(ambientGain(0)).toBe(ambientBed.gain);
    expect(ambientGain(2)).toBeCloseTo(ambientBed.gain * mixRules.duck);
    expect(ambientGain(1)).toBeLessThan(ambientBed.gain);
  });
});

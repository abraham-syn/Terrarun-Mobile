import { describe, expect, it } from "vitest";
import { cues, hapticPattern, soundPack } from "./sound-pack";

describe("sound pack", () => {
  it("has a voice for every cue the game can fire", () => {
    for (const cue of cues) expect(soundPack[cue]).toBeDefined();
  });

  it("never asks the speaker for a silent or supersonic note", () => {
    for (const cue of cues) {
      for (const note of soundPack[cue].notes) {
        expect(note).toBeGreaterThan(110);
        expect(note).toBeLessThan(4_000);
      }
    }
  });

  it("keeps every voice quiet enough not to clip two sounds in a row", () => {
    for (const cue of cues) expect(soundPack[cue].gain).toBeGreaterThan(0);
    for (const cue of cues) expect(soundPack[cue].gain).toBeLessThanOrEqual(0.12);
  });

  it("makes a warning the lowest sound in the pack", () => {
    const lowest = (cue: (typeof cues)[number]) => Math.min(...soundPack[cue].notes);
    for (const cue of cues) {
      if (cue === "warning") continue;
      expect(lowest("warning")).toBeLessThan(lowest(cue));
    }
  });

  it("celebrates a bigger moment with more notes than a tap", () => {
    expect(soundPack.reward.notes.length).toBeGreaterThan(soundPack.tap.notes.length);
    expect(soundPack.finish.notes.length).toBeGreaterThan(soundPack.claim.notes.length);
  });

  it("gives every cue a real vibration pattern", () => {
    for (const cue of cues) {
      const pattern = hapticPattern(cue);
      const pulses = Array.isArray(pattern) ? pattern : [pattern];
      expect(pulses.length).toBeGreaterThan(0);
      for (const pulse of pulses) expect(pulse).toBeGreaterThan(0);
    }
  });

  it("buzzes hardest for the moments that matter most", () => {
    const total = (cue: (typeof cues)[number]) => {
      const pattern = hapticPattern(cue);
      return (Array.isArray(pattern) ? pattern : [pattern]).reduce((sum, pulse) => sum + pulse, 0);
    };
    expect(total("reward")).toBeGreaterThan(total("tap"));
    expect(total("loop")).toBeGreaterThan(total("claim"));
  });
});

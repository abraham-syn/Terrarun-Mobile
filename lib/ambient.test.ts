import { describe, expect, it } from "vitest";
import { ambientBed } from "./ambient";

describe("ambient city bed", () => {
  it("sits in the low register, under the cue notes", () => {
    for (const note of ambientBed.notes) {
      expect(note).toBeGreaterThan(40);
      expect(note).toBeLessThan(400);
    }
  });

  it("stays quiet enough to sit under a conversation", () => {
    expect(ambientBed.gain).toBeGreaterThan(0.004);
    expect(ambientBed.gain).toBeLessThanOrEqual(0.05);
  });

  it("is filtered so it hums instead of buzzing", () => {
    expect(ambientBed.filter).toBeGreaterThan(300);
    expect(ambientBed.filter).toBeLessThan(1_200);
  });

  it("breathes slowly rather than pulsing", () => {
    expect(ambientBed.period).toBeGreaterThanOrEqual(4);
    expect(ambientBed.swell).toBeGreaterThan(0);
    expect(ambientBed.swell).toBeLessThan(ambientBed.gain);
  });
});

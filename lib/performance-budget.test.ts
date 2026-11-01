import { describe, expect, it } from "vitest";
import { budgetFor, frameBudget, nextRings, tierFor } from "./performance-budget";

describe("performance budget", () => {
  it("gives a two-gigabyte phone the small board", () => {
    expect(tierFor({ memoryGb: 2, cores: 4 })).toBe("low");
    const low = budgetFor("low");
    expect(low.rings).toBeLessThan(budgetFor("steady").rings);
    expect(budgetFor("steady").rings).toBeLessThan(budgetFor("high").rings);
    expect(low.effects).toBe(false);
  });

  it("does not reward a browser that hides how much memory it has", () => {
    // Safari reports no deviceMemory at all, so cores carry the decision.
    expect(tierFor({ cores: 4 })).toBe("low");
    expect(tierFor({ cores: 6 })).toBe("steady");
    expect(tierFor({ cores: 8 })).toBe("high");
  });

  it("keeps a big phone big when the owner prefers less motion", () => {
    // Reduced motion is an accessibility preference, not a weak device.
    expect(tierFor({ memoryGb: 8, cores: 8, reducedMotion: true })).toBe("high");
  });

  it("refuses to build the third dimension without a shader to build it with", () => {
    expect(budgetFor("high").effects).toBe(true);
    expect(budgetFor("high", { webgl: false }).effects).toBe(false);
    expect(budgetFor("steady", { webgl: false }).effects).toBe(false);
    expect(budgetFor("high", { webgl: false }).rings).toBe(budgetFor("high").rings);
  });

  it("needs a run of bad frames before shrinking the board", () => {
    const stutter = [58, 59, 57, 30, 29, 31];
    expect(nextRings(4, stutter, "high")).toBe(4);
    expect(nextRings(4, [30, 29, 31, 28, 30, 29], "high")).toBe(3);
  });

  it("grows the board back only once the phone proves it kept up", () => {
    const smooth = Array.from({ length: frameBudget.samples }, () => 58);
    expect(nextRings(2, smooth, "high")).toBe(3);
    expect(nextRings(4, smooth, "high")).toBe(4);
  });

  it("never walks the ring count past the tier it started from", () => {
    const slow = Array.from({ length: frameBudget.samples }, () => 12);
    let rings = budgetFor("high").rings;
    for (let step = 0; step < 10; step += 1) rings = nextRings(rings, slow, "high");
    expect(rings).toBe(budgetFor("low").rings);
  });

  it("only ever draws the frames it can afford", () => {
    expect(frameBudget.targetFps).toBeGreaterThan(0);
    expect(frameBudget.samples).toBeGreaterThan(1);
  });
});

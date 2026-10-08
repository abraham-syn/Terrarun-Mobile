import { describe, expect, it } from "vitest";
import { distanceInMeters, isPlausibleSegment } from "./distance";

describe("run distance", () => {
  it("calculates a short geographic segment", () => {
    const distance = distanceInMeters({ latitude: 6.5244, longitude: 3.3792 }, { latitude: 6.5245, longitude: 3.3792 });
    expect(distance).toBeGreaterThan(10);
    expect(distance).toBeLessThan(12);
  });

  it("rejects impossible GPS jumps", () => {
    expect(isPlausibleSegment(
      { latitude: 6.5244, longitude: 3.3792, timestamp: 0 },
      { latitude: 6.5344, longitude: 3.3792, timestamp: 1_000 },
    )).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { dayPhase, hexSurface, phasePalette } from "./world";

describe("hex surface", () => {
  it("grows the block taller as its strength climbs", () => {
    const weak = hexSurface(20, "MINE");
    const strong = hexSurface(90, "MINE");
    expect(strong.height).toBeGreaterThan(weak.height);
  });

  it("clamps a nonsense strength instead of drawing a spike", () => {
    expect(hexSurface(-50, "MINE").height).toBe(hexSurface(0, "MINE").height);
    expect(hexSurface(500, "MINE").height).toBe(hexSurface(100, "MINE").height);
    expect(hexSurface(Number.NaN, "MINE").height).toBe(hexSurface(0, "MINE").height);
  });

  it("keeps unclaimed ground nearly flat so it reads as open land", () => {
    expect(hexSurface(100, "OPEN").height).toBeLessThan(1.5);
    expect(hexSurface(100, "OPEN").opacity).toBeLessThan(0.3);
  });

  it("makes your own colour the most solid slab", () => {
    expect(hexSurface(60, "MINE").opacity).toBeGreaterThan(hexSurface(60, "RIVAL").opacity);
  });

  it("treats an unknown allegiance as open ground", () => {
    expect(hexSurface(60, "MYSTERY" as never)).toEqual(hexSurface(60, "OPEN"));
  });
});

describe("day phase", () => {
  const at = (hour: number) => new Date(Date.UTC(2026, 9, 28, hour, 0, 0));

  it("names each part of a Lagos day at UTC+1", () => {
    expect(dayPhase(at(5), 1)).toBe("dawn");
    expect(dayPhase(at(11), 1)).toBe("day");
    expect(dayPhase(at(17), 1)).toBe("dusk");
    expect(dayPhase(at(22), 1)).toBe("night");
  });

  it("wraps past midnight instead of going out of range", () => {
    expect(dayPhase(at(23), 1)).toBe("night");
    expect(dayPhase(at(0), 1)).toBe("night");
  });

  it("makes night the darkest phase and day the brightest", () => {
    expect(phasePalette.night.darkness).toBeGreaterThan(phasePalette.day.darkness);
    expect(phasePalette.night.glow).toBeGreaterThan(phasePalette.day.glow);
  });
});

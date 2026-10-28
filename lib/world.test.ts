import { describe, expect, it } from "vitest";
import { advanceActor, cityBlocks, dayPhase, hexSurface, phasePalette, qualityTier, streetLife, tierBudget, wrapStreetActor } from "./world";
import { distanceInMeters } from "./distance";

describe("quality ladder", () => {
  it("gives a strong phone the cinematic tier", () => {
    expect(qualityTier({ deviceMemory: 8, hardwareConcurrency: 8 })).toBe("cinematic");
  });

  it("gives a mid-range phone the full tier", () => {
    expect(qualityTier({ deviceMemory: 4, hardwareConcurrency: 4 })).toBe("full");
  });

  it("gives a weak phone the lite tier", () => {
    expect(qualityTier({ deviceMemory: 2, hardwareConcurrency: 2 })).toBe("lite");
  });

  it("assumes a desktop-safe middle when the browser hides the signals", () => {
    expect(qualityTier({})).toBe("full");
  });

  it("drops to lite when the measured frame rate cannot keep up", () => {
    expect(qualityTier({ deviceMemory: 8, hardwareConcurrency: 8, fps: 20 })).toBe("lite");
  });

  it("drops one step, not two, when the frame rate is merely mediocre", () => {
    expect(qualityTier({ deviceMemory: 8, hardwareConcurrency: 8, fps: 40 })).toBe("full");
  });

  it("never upgrades a device just because it is idle", () => {
    expect(qualityTier({ deviceMemory: 4, hardwareConcurrency: 4, fps: 60 })).toBe("full");
  });

  it("spends more of the budget on better hardware", () => {
    expect(tierBudget.cinematic.actors).toBeGreaterThan(tierBudget.full.actors);
    expect(tierBudget.full.actors).toBeGreaterThan(tierBudget.lite.actors);
    expect(tierBudget.cinematic.props).toBeGreaterThan(tierBudget.full.props);
    expect(tierBudget.full.props).toBeGreaterThan(tierBudget.lite.props);
  });
});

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

describe("street life", () => {
  const lagos = { latitude: 6.5244, longitude: 3.3792 };

  it("is deterministic for one seed", () => {
    expect(streetLife(lagos, { seed: 7, count: 8 })).toEqual(streetLife(lagos, { seed: 7, count: 8 }));
  });

  it("moves when the seed moves", () => {
    expect(streetLife(lagos, { seed: 7, count: 8 })).not.toEqual(streetLife(lagos, { seed: 8, count: 8 }));
  });

  it("returns exactly the requested number of actors", () => {
    expect(streetLife(lagos, { seed: 2, count: 13 })).toHaveLength(13);
  });

  it("keeps every actor inside the neighbourhood radius", () => {
    for (const actor of streetLife(lagos, { seed: 3, count: 24, radius: 150 })) {
      const metres = distanceInMeters(lagos, { latitude: actor.latitude, longitude: actor.longitude });
      expect(metres).toBeLessThan(150 * 1.25);
    }
  });

  it("gives every actor a real speed and a valid compass bearing", () => {
    for (const actor of streetLife(lagos, { seed: 4, count: 20 })) {
      expect(actor.speed).toBeGreaterThan(0);
      expect(actor.bearing).toBeGreaterThanOrEqual(0);
      expect(actor.bearing).toBeLessThan(360);
    }
  });

  it("puts people on foot at walking pace and cars much faster", () => {
    const actors = streetLife(lagos, { seed: 5, count: 40 });
    const runners = actors.filter((actor) => actor.kind === "runner");
    const cars = actors.filter((actor) => actor.kind === "car");
    expect(runners.length).toBeGreaterThan(0);
    expect(cars.length).toBeGreaterThan(0);
    expect(Math.max(...runners.map((actor) => actor.speed))).toBeLessThan(Math.min(...cars.map((actor) => actor.speed)));
  });

  it("advances an actor in the direction it is facing", () => {
    const north = advanceActor({ id: "car-1", kind: "car", latitude: lagos.latitude, longitude: lagos.longitude, bearing: 0, speed: 10 }, 1);
    expect(north.latitude).toBeGreaterThan(lagos.latitude);
    expect(north.longitude).toBeCloseTo(lagos.longitude, 9);
    expect(distanceInMeters(lagos, north)).toBeCloseTo(10, 0);
  });

  it("advances eastward for a bearing of 90", () => {
    const east = advanceActor({ id: "car-2", kind: "car", latitude: lagos.latitude, longitude: lagos.longitude, bearing: 90, speed: 10 }, 2);
    expect(east.longitude).toBeGreaterThan(lagos.longitude);
    expect(distanceInMeters(lagos, east)).toBeCloseTo(20, 0);
  });

  it("leaves an actor on the road while it is still nearby", () => {
    const actor = { id: "car-3", kind: "car" as const, latitude: lagos.latitude + 0.0002, longitude: lagos.longitude, bearing: 0, speed: 10 };
    expect(wrapStreetActor(actor, lagos, 300)).toEqual(actor);
  });

  it("brings an actor that drifted away back onto the far side of the neighbourhood", () => {
    const far = { id: "car-4", kind: "car" as const, latitude: lagos.latitude + 0.01, longitude: lagos.longitude, bearing: 0, speed: 10 };
    const wrapped = wrapStreetActor(far, lagos, 200);
    expect(wrapped.latitude).toBeLessThan(lagos.latitude);
    expect(distanceInMeters(lagos, wrapped)).toBeCloseTo(200, 0);
  });
});

describe("city blocks", () => {
  const lagos = { latitude: 6.5244, longitude: 3.3792 };

  it("is deterministic", () => {
    expect(cityBlocks(lagos, { radius: 160, limit: 20 })).toEqual(cityBlocks(lagos, { radius: 160, limit: 20 }));
  });

  it("never draws more scenery than the budget allows", () => {
    expect(cityBlocks(lagos, { radius: 200, limit: 7 }).length).toBeLessThanOrEqual(7);
  });

  it("keeps every building inside the radius", () => {
    for (const block of cityBlocks(lagos, { radius: 150, limit: 40 })) {
      expect(distanceInMeters(lagos, block)).toBeLessThanOrEqual(150);
    }
  });

  it("anchors scenery to the street, not to the runner", () => {
    const before = cityBlocks(lagos, { radius: 150, limit: 40 });
    const after = cityBlocks({ latitude: lagos.latitude + 0.0002, longitude: lagos.longitude }, { radius: 150, limit: 40 });
    const afterIds = new Set(after.map((block) => block.id));
    const shared = before.filter((block) => afterIds.has(block.id));
    expect(shared.length).toBeGreaterThan(before.length * 0.6);
    for (const block of shared) {
      expect(after.find((other) => other.id === block.id)).toMatchObject({ latitude: block.latitude, longitude: block.longitude });
    }
  });

  it("uses only the kinds the renderer knows how to draw", () => {
    const kinds = new Set(cityBlocks(lagos, { radius: 200, limit: 40 }).map((block) => block.kind));
    for (const kind of kinds) {
      expect(["tower", "house", "tree", "park", "kiosk", "umbrella"]).toContain(kind);
    }
    expect(kinds.size).toBeGreaterThan(1);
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

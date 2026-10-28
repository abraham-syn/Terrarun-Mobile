/**
 * Pure world rules for the living map.
 *
 * Everything here is deterministic and side-effect free so the renderer can be
 * trusted to look the same on every device that gets the same budget.
 */

import { distanceInMeters } from "./distance";

export type QualityTier = "cinematic" | "full" | "lite";

export type DeviceSignals = {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  fps?: number;
};

/**
 * Picks how much city to draw. The frame rate can only ever cost a tier, never
 * buy one: a fast idle menu should not trick the renderer into loading a scene
 * that stutters the moment the camera starts moving.
 */
export function qualityTier({ deviceMemory = 4, hardwareConcurrency = 4, fps }: DeviceSignals): QualityTier {
  const base: QualityTier =
    deviceMemory >= 8 && hardwareConcurrency >= 8
      ? "cinematic"
      : deviceMemory >= 3 && hardwareConcurrency >= 4
        ? "full"
        : "lite";
  if (fps === undefined) return base;
  if (fps < 28) return "lite";
  if (fps < 46 && base === "cinematic") return "full";
  return base;
}

export const tierBudget: Record<QualityTier, { actors: number; props: number; shadow: boolean }> = {
  cinematic: { actors: 18, props: 26, shadow: true },
  full: { actors: 12, props: 18, shadow: false },
  lite: { actors: 6, props: 10, shadow: false },
};

export type Allegiance = "MINE" | "SQUAD" | "RIVAL" | "OPEN";
export type HexSurface = { height: number; base: number; opacity: number };

const hexShape: Record<Allegiance, { base: number; perStrength: number; opacity: number }> = {
  MINE: { base: 1.5, perStrength: 0.12, opacity: 0.84 },
  SQUAD: { base: 1.2, perStrength: 0.1, opacity: 0.72 },
  RIVAL: { base: 1.4, perStrength: 0.11, opacity: 0.78 },
  OPEN: { base: 0.3, perStrength: 0, opacity: 0.18 },
};

/**
 * Turns a block's strength into the slab you see on the board. Strength is what
 * the server says is left after decay, so a fading block literally sinks.
 */
export function hexSurface(strength: number, allegiance: Allegiance): HexSurface {
  const shape = hexShape[allegiance] ?? hexShape.OPEN;
  const clamp = Math.max(0, Math.min(100, Number.isFinite(strength) ? strength : 0));
  return {
    height: Math.round((shape.base + clamp * shape.perStrength) * 10) / 10,
    base: 0,
    opacity: shape.opacity,
  };
}

export type StreetKind = "car" | "keke" | "scooter" | "runner";
export type StreetActor = {
  id: string;
  kind: StreetKind;
  latitude: number;
  longitude: number;
  bearing: number;
  speed: number;
};

const metresPerDegreeLat = 111_320;
const metresPerDegreeLon = (latitude: number) => 111_320 * Math.cos((latitude * Math.PI) / 180);

const streetKinds: Array<{ kind: StreetKind; speed: [number, number] }> = [
  { kind: "car", speed: [7, 14] },
  { kind: "keke", speed: [5, 9] },
  { kind: "scooter", speed: [4, 8] },
  { kind: "runner", speed: [2.2, 3.6] },
];

// Small deterministic PRNG so the same neighbourhood always starts with the
// same traffic instead of reshuffling on every re-render.
function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function streetLife(
  center: { latitude: number; longitude: number },
  { seed = 1, count = 10, radius = 160 }: { seed?: number; count?: number; radius?: number } = {},
): StreetActor[] {
  const random = mulberry32(seed);
  const lonScale = metresPerDegreeLon(center.latitude) || 1;
  const lanes = [-0.66, -0.33, 0.33, 0.66];
  const actors: StreetActor[] = [];

  for (let index = 0; index < count; index += 1) {
    const spec = streetKinds[index % streetKinds.length];
    const lane = lanes[Math.floor(random() * lanes.length)] * radius;
    const along = (random() * 2 - 1) * radius;
    const vertical = random() < 0.5;
    const forward = random() < 0.5;

    actors.push({
      id: `${spec.kind}-${index}`,
      kind: spec.kind,
      latitude: center.latitude + (vertical ? along : lane) / metresPerDegreeLat,
      longitude: center.longitude + (vertical ? lane : along) / lonScale,
      bearing: vertical ? (forward ? 0 : 180) : forward ? 90 : 270,
      speed: spec.speed[0] + random() * (spec.speed[1] - spec.speed[0]),
    });
  }

  return actors;
}

const degreesPerMetre = (latitude: number) => ({
  latitude: 1 / metresPerDegreeLat,
  longitude: 1 / (metresPerDegreeLon(latitude) || 1),
});

export function advanceActor(actor: StreetActor, seconds: number): StreetActor {
  const radians = (actor.bearing * Math.PI) / 180;
  const metres = actor.speed * seconds;
  const step = degreesPerMetre(actor.latitude);
  return {
    ...actor,
    latitude: actor.latitude + Math.cos(radians) * metres * step.latitude,
    longitude: actor.longitude + Math.sin(radians) * metres * step.longitude,
  };
}

/**
 * Traffic that leaves the neighbourhood re-enters at the opposite edge, still
 * travelling the same way, so the street never looks like it emptied out.
 */
export function wrapStreetActor(
  actor: StreetActor,
  center: { latitude: number; longitude: number },
  radius: number,
): StreetActor {
  const metres = distanceInMeters(center, { latitude: actor.latitude, longitude: actor.longitude });
  if (metres <= radius) return actor;
  const radians = (actor.bearing * Math.PI) / 180;
  const step = degreesPerMetre(center.latitude);
  return {
    ...actor,
    latitude: center.latitude - Math.cos(radians) * radius * step.latitude,
    longitude: center.longitude - Math.sin(radians) * radius * step.longitude,
  };
}

export type CityPropKind = "tower" | "house" | "tree" | "park" | "kiosk" | "umbrella";
export type CityProp = {
  id: string;
  kind: CityPropKind;
  variation: number;
  latitude: number;
  longitude: number;
};

const propKinds: CityPropKind[] = [
  "tree", "house", "tower", "tree", "park", "kiosk", "tree", "umbrella", "house", "tower", "tree", "kiosk",
];

/**
 * Scenery is pinned to an absolute street grid, not to the runner, so a tower
 * stays on the same corner as you pass it and the city does not slide around
 * underneath you.
 */
export function cityBlocks(
  center: { latitude: number; longitude: number },
  { radius = 180, cell = 60, density = 0.62, limit = 24 }: { radius?: number; cell?: number; density?: number; limit?: number } = {},
): CityProp[] {
  // Projected at a latitude rounded to ~1 km so a short run cannot nudge the
  // whole grid sideways and make buildings appear to slide.
  const lonScale = metresPerDegreeLon(Math.round(center.latitude * 100) / 100) || 1;
  const firstColumn = Math.floor((center.longitude * lonScale - radius) / cell);
  const lastColumn = Math.floor((center.longitude * lonScale + radius) / cell);
  const firstRow = Math.floor((center.latitude * metresPerDegreeLat - radius) / cell);
  const lastRow = Math.floor((center.latitude * metresPerDegreeLat + radius) / cell);
  const found: Array<CityProp & { metres: number }> = [];

  for (let column = firstColumn; column <= lastColumn; column += 1) {
    for (let row = firstRow; row <= lastRow; row += 1) {
      const random = mulberry32((Math.imul(column, 73_856_093) ^ Math.imul(row, 19_349_663) ^ 0x9e37_79b9) >>> 0);
      if (random() > density) continue;
      const latitude = ((row + 0.5) * cell + (random() - 0.5) * cell * 0.5) / metresPerDegreeLat;
      const longitude = ((column + 0.5) * cell + (random() - 0.5) * cell * 0.5) / lonScale;
      const metres = distanceInMeters(center, { latitude, longitude });
      if (metres > radius) continue;
      found.push({
        id: `block-${column}-${row}`,
        kind: propKinds[Math.floor(random() * propKinds.length)],
        variation: Math.floor(random() * 4),
        latitude,
        longitude,
        metres,
      });
    }
  }

  return found
    .sort((left, right) => left.metres - right.metres)
    .slice(0, limit)
    .map((block) => ({ id: block.id, kind: block.kind, variation: block.variation, latitude: block.latitude, longitude: block.longitude }));
}

export type DayPhase = "dawn" | "day" | "dusk" | "night";
export function dayPhase(date: Date = new Date(), utcOffsetHours = 1): DayPhase {
  const hour = (((date.getUTCHours() + utcOffsetHours) % 24) + 24) % 24;
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}

export const phasePalette: Record<DayPhase, { fog: string; haze: string; darkness: number; glow: number }> = {
  dawn: { fog: "#ffd9b8", haze: "#ffe8d2", darkness: 0.18, glow: 0.7 },
  day: { fog: "#cfe8e2", haze: "#e8f4ef", darkness: 0, glow: 0.35 },
  dusk: { fog: "#ffb6a3", haze: "#ffd9c7", darkness: 0.22, glow: 0.85 },
  night: { fog: "#0e1a2b", haze: "#16233a", darkness: 0.55, glow: 1 },
};

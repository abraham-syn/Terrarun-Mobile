/**
 * Pure world rules for the game board.
 *
 * Everything here is deterministic and side-effect free, so the same tile
 * strength and the same clock always produce the same map.
 */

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

export type DayPhase = "dawn" | "day" | "dusk" | "night";
export function dayPhase(date: Date = new Date(), utcOffsetHours = 1): DayPhase {
  const hour = (((date.getUTCHours() + utcOffsetHours) % 24) + 24) % 24;
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}

export const phasePalette: Record<DayPhase, { fog: string; haze: string; darkness: number; glow: number }> = {
  dawn: { fog: "#ffd9b8", haze: "#ffe8d2", darkness: 0.1, glow: 0.7 },
  day: { fog: "#cfe8e2", haze: "#e8f4ef", darkness: 0, glow: 0.35 },
  dusk: { fog: "#ffb6a3", haze: "#ffd9c7", darkness: 0.16, glow: 0.85 },
  night: { fog: "#0e1a2b", haze: "#16233a", darkness: 0.34, glow: 1 },
};

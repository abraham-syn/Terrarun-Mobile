/**
 * How much world a particular phone is allowed to be asked for.
 *
 * Every hex on the board, every extruded wall and every rival pin costs frames,
 * and a runner whose map stutters does not get a second chance at a first
 * impression. The tier is decided once from what the device admits about itself;
 * the ring count then moves inside that tier as the frames actually arrive.
 */

export type Tier = "high" | "steady" | "low";

export type Signals = { memoryGb?: number; cores?: number; reducedMotion?: boolean };
export type Limits = { webgl?: boolean };
export type Budget = { rings: number; rivalCards: number; effects: boolean };

export const frameBudget = {
  /** Sustained frames per second below this is a stutter a runner can feel. */
  targetFps: 45,
  /** A single bad frame is a dropped composite, not a signal. */
  samples: 6,
  /** Growing the board back needs headroom, not a scrape past the target. */
  marginFps: 8,
};

const budgets: Record<Tier, Budget> = {
  high: { rings: 4, rivalCards: 7, effects: true },
  steady: { rings: 3, rivalCards: 5, effects: true },
  low: { rings: 2, rivalCards: 3, effects: false },
};

export function tierFor(signals: Signals): Tier {
  // `deviceMemory` is a Safari omission rather than a small phone, so an unknown
  // size falls through to cores instead of assuming the best device in the room.
  if (signals.memoryGb !== undefined) {
    if (signals.memoryGb <= 2) return "low";
    if (signals.memoryGb <= 4) return "steady";
    return "high";
  }
  const cores = signals.cores ?? 0;
  if (cores <= 4) return "low";
  if (cores <= 7) return "steady";
  return "high";
}

export function budgetFor(tier: Tier, limits: Limits = {}): Budget {
  const budget = budgets[tier];
  // Hexes have height or they do not: a phone that will not hand over a GL
  // context gets the flat board at full size rather than a broken one.
  const painted = tier !== "low" && (limits.webgl ?? true);
  return { ...budget, effects: painted };
}

export function nextRings(rings: number, frames: number[], tier: Tier): number {
  if (frames.length < frameBudget.samples) return rings;
  const recent = frames.slice(-frameBudget.samples);
  const ceiling = budgets[tier].rings;
  const floor = budgets.low.rings;
  if (recent.every((fps) => fps < frameBudget.targetFps)) return Math.max(floor, rings - 1);
  if (recent.every((fps) => fps >= frameBudget.targetFps + frameBudget.marginFps)) return Math.min(ceiling, rings + 1);
  return rings;
}

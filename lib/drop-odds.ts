/**
 * Turning the server's drop weights into copy a runner can actually read.
 *
 * A random reward is only honest if the odds are visible before it lands, so the
 * locker prints the same table the server rolls from.
 */

export type Drop = { id: string; label: string; tokens: number; odds: number };
export type Guarantee = { every: number; floor_tokens: number; note?: string };

export function percent(odds: number): string {
  const value = Math.round(odds * 1000) / 10;
  if (value === 0) return "0%";
  if (value < 1) return `${value}%`;
  return `${Math.round(value)}%`;
}

export function dropTableLines(drops: readonly Drop[]): string[] {
  return drops.map((drop) => `${drop.label} · ${drop.tokens} ✦ · ${percent(drop.odds)}`);
}

export function guaranteeLine(guarantee: Guarantee | null | undefined): string {
  if (!guarantee) return "";
  const note = guarantee.note ? ` ${guarantee.note}` : "";
  return `Published odds: every ${guarantee.every}th drop pays at least ${guarantee.floor_tokens} ✦.${note}`;
}

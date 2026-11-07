export type SeasonCollection = { earned: number; total: number; complete: boolean; missing: string[] };
export type SeasonLedger = { paid: boolean; tokens: number };

export type SeasonBody = {
  season: number;
  days_left: number;
  xp: number;
  tier: number;
  tiers: number;
  into_tier: number;
  next_tier_xp: number | null;
  to_next: number;
  complete: boolean;
  marks: number[];
  prestige: number;
  collection: SeasonCollection;
  ledger: SeasonLedger;
};

function countdown(daysLeft: number): string {
  if (daysLeft <= 0) return "Ends tonight";
  if (daysLeft === 1) return "1 day left";
  return `${daysLeft} days left`;
}

export function tierCaption(season: SeasonBody): string {
  if (season.complete || !season.next_tier_xp) return "Top mark held";
  return `${season.to_next} XP to Tier ${season.tier + 1}`;
}

export function tierPercent(season: SeasonBody): number {
  if (season.complete || !season.next_tier_xp) return 100;
  return Math.floor((Math.max(0, season.into_tier) / season.next_tier_xp) * 100);
}

export function markDots(season: SeasonBody): { tier: number; reached: boolean }[] {
  // Tier 1 pays no mark, so reading the track off `marks` alone would leave the
  // tiers already behind a Tier 3 runner looking unearned.
  return Array.from({ length: season.tiers }, (_, index) => ({
    tier: index + 1,
    reached: index + 1 < season.tier || season.marks.includes(index + 1),
  }));
}

export function collectionCaption(season: SeasonBody): string {
  if (season.ledger.paid) return `Full ledger · ${season.ledger.tokens} ✦ banked once`;
  if (season.collection.complete) return `All ${season.collection.total} identities · finish a run to bank the ledger`;
  const next = season.collection.missing[0];
  return next ? `${season.collection.earned} of ${season.collection.total} identities · next: ${next}` : `${season.collection.earned} of ${season.collection.total} identities`;
}

export function seasonCopy(season: SeasonBody | null | undefined) {
  if (!season) return null;
  const headline = `SEASON ${season.season} · TIER ${season.tier} OF ${season.tiers}`;
  return {
    headline: season.prestige > 0 ? `${headline} · ${season.prestige} top season${season.prestige === 1 ? "" : "s"}` : headline,
    countdown: countdown(season.days_left),
    gap: tierCaption(season),
    percent: tierPercent(season),
    dots: markDots(season),
    collection: collectionCaption(season),
  };
}

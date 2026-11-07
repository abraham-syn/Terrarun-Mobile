import { describe, expect, it } from "vitest";

import { collectionCaption, markDots, seasonCopy, tierCaption, tierPercent } from "./season-strip";

const SEASON = {
  season: 1, days_left: 41, xp: 300, tier: 2, tiers: 6, into_tier: 50,
  next_tier_xp: 350, to_next: 300, complete: false, marks: [2], prestige: 0,
  collection: { earned: 3, total: 10, complete: false, missing: ["Sunset chaser", "Campus captain"] },
  ledger: { paid: false, tokens: 250 },
};

describe("the season strip", () => {
  it("says how long the climb has left without pretending a day is a deadline", () => {
    expect(seasonCopy({ ...SEASON, days_left: 41 })?.countdown).toBe("41 days left");
    expect(seasonCopy({ ...SEASON, days_left: 1 })?.countdown).toBe("1 day left");
    expect(seasonCopy({ ...SEASON, days_left: 0 })?.countdown).toBe("Ends tonight");
  });

  it("names the tier the runner is on and how many there are", () => {
    expect(seasonCopy(SEASON)?.headline).toBe("SEASON 1 · TIER 2 OF 6");
  });

  it("counts the seasons already closed at the top instead of hiding them", () => {
    expect(seasonCopy({ ...SEASON, prestige: 2 })?.headline).toBe("SEASON 1 · TIER 2 OF 6 · 2 top seasons");
    expect(seasonCopy({ ...SEASON, prestige: 1 })?.headline).toBe("SEASON 1 · TIER 2 OF 6 · 1 top season");
  });

  it("shows the gap to the next mark, not a bare percentage", () => {
    expect(tierCaption(SEASON)).toBe("300 XP to Tier 3");
    expect(tierCaption({ ...SEASON, complete: true, tier: 6, next_tier_xp: null, to_next: 0 })).toBe("Top mark held");
  });

  it("fills the bar from the tier the runner is actually inside", () => {
    expect(tierPercent(SEASON)).toBe(14);
    expect(tierPercent({ ...SEASON, into_tier: 0 })).toBe(0);
    expect(tierPercent({ ...SEASON, complete: true, next_tier_xp: null })).toBe(100);
  });

  it("lights every tier already behind the runner, not just the ones that paid a mark", () => {
    expect(markDots(SEASON).map((mark) => [mark.tier, mark.reached])).toEqual([[1, true], [2, true], [3, false], [4, false], [5, false], [6, false]]);
    expect(markDots({ ...SEASON, tier: 1, marks: [] }).every((mark) => !mark.reached)).toBe(true);
  });

  it("names the next identity still missing", () => {
    expect(collectionCaption(SEASON)).toBe("3 of 10 identities · next: Sunset chaser");
  });

  it("tells the truth when the ledger is finished but not yet banked", () => {
    expect(collectionCaption({ ...SEASON, collection: { earned: 10, total: 10, complete: true, missing: [] } }))
      .toBe("All 10 identities · finish a run to bank the ledger");
  });

  it("says what the ledger paid once it has paid", () => {
    expect(collectionCaption({ ...SEASON, ledger: { paid: true, tokens: 250 } })).toBe("Full ledger · 250 ✦ banked once");
  });

  it("stays out of the way when there is no season to report", () => {
    expect(seasonCopy(null)).toBeNull();
  });
});

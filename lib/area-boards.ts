/**
 * What an area board is allowed to claim.
 *
 * Both boards rank districts, and a ranking over a board where nobody has
 * claimed anything still has a first row — which is how a quiet city came to
 * print "Yaba is leading Lekki · 0 claims apart" and crown a district that had
 * never been run. The sentences are built here so the rule can be argued about
 * in a test rather than found on screen mid-run.
 */

export type AreaBattle = { leader: string; leader_claims: number; challenger: string; behind: number };
export type HeatRow = { area: string; claims: number; rank: number; gap: number; momentum: number | null };
export type CupRow = { area: string; tiles: number };
export type Cup = {
  leader: CupRow | null;
  entries: readonly CupRow[];
  mine: (CupRow & { gap: number }) | null;
};

function counted(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function areaBattleCard(battle: AreaBattle | null | undefined): { headline: string; detail: string } {
  if (!battle || battle.leader_claims <= 0) {
    return { headline: "No district has claimed ground yet", detail: "The first loop of the week opens the area board." };
  }
  return {
    headline: `${battle.leader} is leading ${battle.challenger}`,
    detail: `${counted(battle.behind, "claim")} apart this week · ${battle.leader_claims} by the leaders.`,
  };
}

export function areaHeatCard(mine: HeatRow, areas: readonly HeatRow[]): { headline: string; detail: string; leading: boolean } {
  const leader = areas[0];
  const pace = mine.momentum === null ? "" : ` · ${mine.momentum >= 0 ? "+" : ""}${mine.momentum}% vs last week`;
  const detail = `${counted(mine.claims, "block")} moved this week${pace} · #${mine.rank} of ${areas.length}`;
  // A board of zeroes still ranks someone first, which is how an empty district
  // came to be told it "holds the city" and another that it sat "0 blocks behind".
  if (!leader || leader.claims <= 0) return { headline: "No district has moved this week yet", detail, leading: false };
  if (mine.rank === 1) return { headline: "Your district holds the city.", detail, leading: true };
  return { headline: `${counted(mine.gap, "block")} behind ${leader.area}`, detail, leading: false };
}

export function cupHoldsGround(entries: readonly CupRow[]): boolean {
  return entries.some((row) => row.tiles > 0);
}

export function districtCupNote(cup: Cup): string {
  if (!cup.mine) return "Pick a home district in City Life to join a side.";
  if (!cup.leader) return `No district holds ground yet. A loop this week puts ${cup.mine.area} on the cup.`;
  if (cup.leader.area === cup.mine.area) return `${cup.mine.area} leads the city with ${cup.mine.tiles} block${cup.mine.tiles === 1 ? "" : "s"}.`;
  return `${cup.mine.area} needs ${cup.mine.gap} more block${cup.mine.gap === 1 ? "" : "s"} to pass ${cup.leader.area}.`;
}

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { areaBattleCard, areaHeatCard, cupHoldsGround, districtCupNote, type Cup } from "./area-boards";

const QUIET = { leader: "Yaba", leader_claims: 0, challenger: "Lekki", behind: 0 };

describe("area battle card", () => {
  it("says the city is quiet when no district has claimed", () => {
    expect(areaBattleCard(null).headline).toMatch(/no district has claimed/i);
    expect(areaBattleCard(null).detail).not.toMatch(/leading|apart/i);
  });

  // The backend used to return a ranked row of zeroes, and an older deployment still does.
  it("refuses to call a board of zeroes a rivalry", () => {
    expect(areaBattleCard(QUIET).headline).toBe(areaBattleCard(null).headline);
  });

  it("prints the leader and the real gap once a district has claimed", () => {
    const card = areaBattleCard({ leader: "Yaba", leader_claims: 3, challenger: "Lekki", behind: 2 });
    expect(card.headline).toBe("Yaba is leading Lekki");
    expect(card.detail).toBe("2 claims apart this week · 3 by the leaders.");
  });

  it("keeps one claim singular", () => {
    expect(areaBattleCard({ leader: "Yaba", leader_claims: 1, challenger: "Lekki", behind: 1 }).detail)
      .toBe("1 claim apart this week · 1 by the leaders.");
  });
});

function row(area: string, tiles: number) {
  return { area, tiles };
}

function cup(leader: ReturnType<typeof row> | null, mine: (ReturnType<typeof row> & { gap: number }) | null): Cup {
  return { leader, entries: [], mine };
}

describe("district cup", () => {
  it("does not open the cup for a city that holds no ground", () => {
    expect(cupHoldsGround([row("GRA", 0), row("Yaba", 0)])).toBe(false);
  });

  it("opens once any district has ground", () => {
    expect(cupHoldsGround([row("Yaba", 4), row("Lekki", 0)])).toBe(true);
  });

  it("never tells an empty district it leads the city", () => {
    const note = districtCupNote(cup(null, { area: "Lekki", tiles: 0, gap: 0 }));
    expect(note).not.toMatch(/leads the city/i);
    expect(note).toMatch(/no district/i);
  });

  it("credits the district that actually holds the most ground", () => {
    expect(districtCupNote(cup(row("Yaba", 4), { area: "Yaba", tiles: 4, gap: 0 })))
      .toBe("Yaba leads the city with 4 blocks.");
  });

  it("prints what a trailing district needs", () => {
    expect(districtCupNote(cup(row("Lekki", 5), { area: "Yaba", tiles: 2, gap: 3 })))
      .toBe("Yaba needs 3 more blocks to pass Lekki.");
  });

  it("keeps one block singular", () => {
    expect(districtCupNote(cup(row("Lekki", 3), { area: "Yaba", tiles: 2, gap: 1 })))
      .toBe("Yaba needs 1 more block to pass Lekki.");
  });

  it("points a runner with no home district at the choice they still have to make", () => {
    expect(districtCupNote(cup(row("Yaba", 4), null))).toMatch(/pick a home district/i);
  });
});

describe("area heat card", () => {
  function heat(area: string, claims: number, rank: number, gap: number, momentum: number | null = null) {
    return { area, claims, previous: 0, momentum, rank, gap };
  }

  function five(leader: ReturnType<typeof heat>, mine: ReturnType<typeof heat>) {
    return [leader, mine, heat("GRA", 0, 3, leader.claims), heat("Wuse", 0, 4, leader.claims), heat("Surulere", 0, 5, leader.claims)];
  }

  it("says nothing is contested while the leading district has claimed no ground", () => {
    const board = five(heat("GRA", 0, 1, 0), heat("Yaba", 0, 5, 0));
    const card = areaHeatCard(board[1], board);
    expect(card.headline).toMatch(/no district has moved/i);
    expect(card.headline).not.toMatch(/behind|holds the city/i);
  });

  it("will not call an empty district the holder of the city", () => {
    const board = five(heat("Yaba", 0, 1, 0), heat("Yaba", 0, 1, 0));
    expect(areaHeatCard(board[0], board).headline).not.toMatch(/holds the city/i);
    expect(areaHeatCard(board[0], board).leading).toBe(false);
  });

  it("only lights the leader glow over ground that exists", () => {
    const board = five(heat("Yaba", 40, 1, 0), heat("Lekki", 20, 2, 20));
    expect(areaHeatCard(board[0], board).leading).toBe(true);
    expect(areaHeatCard(board[1], board).leading).toBe(false);
  });

  it("credits a district that really leads on real ground", () => {
    const board = five(heat("Yaba", 40, 1, 0, 12), heat("Lekki", 20, 2, 20));
    const card = areaHeatCard(board[0], board);
    expect(card.headline).toBe("Your district holds the city.");
    expect(card.detail).toBe("40 blocks moved this week · +12% vs last week · #1 of 5");
  });

  it("prints the gap to a leader that actually exists", () => {
    const board = five(heat("Lekki", 9, 1, 0), heat("Yaba", 5, 2, 4));
    const card = areaHeatCard(board[1], board);
    expect(card.headline).toBe("4 blocks behind Lekki");
    expect(card.detail).toBe("5 blocks moved this week · #2 of 5");
  });

  it("keeps one block singular", () => {
    const board = five(heat("Lekki", 6, 1, 0), heat("Yaba", 5, 2, 1));
    expect(areaHeatCard(board[1], board).headline).toBe("1 block behind Lekki");
  });

  it("leaves out a percentage it has no baseline for", () => {
    const board = five(heat("Yaba", 12, 1, 0, null), heat("Lekki", 3, 2, 9, null));
    expect(areaHeatCard(board[1], board).detail).not.toMatch(/%/);
  });
});

describe("the city sheet", () => {
  it("builds both area sentences here instead of printing the raw board", () => {
    const sheet = readFileSync(new URL("../components/game-hub.tsx", import.meta.url), "utf8");
    expect(sheet).toContain("areaBattleCard(city?.battle ?? null)");
    expect(sheet).toContain("areaHeatCard(city.area_heat.mine, city.area_heat.areas)");
    expect(sheet).toContain("cupHoldsGround(cup.entries)");
    expect(sheet).not.toMatch(/city\.battle\.leader/);
    expect(sheet).not.toMatch(/leads the city\. Hold it\./);
    expect(sheet).not.toMatch(/mine\.rank === 1 \? "Your district holds the city\."/);
  });
});

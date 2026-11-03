import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { areaBattleCard, cupHoldsGround, districtCupNote, type Cup } from "./area-boards";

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

describe("the city sheet", () => {
  it("builds both area sentences here instead of printing the raw board", () => {
    const sheet = readFileSync(new URL("../components/game-hub.tsx", import.meta.url), "utf8");
    expect(sheet).toContain("areaBattleCard(city?.battle ?? null)");
    expect(sheet).toContain("cupHoldsGround(cup.entries)");
    expect(sheet).not.toMatch(/city\.battle\.leader/);
    expect(sheet).not.toMatch(/leads the city\. Hold it\./);
  });
});

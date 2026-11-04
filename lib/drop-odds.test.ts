import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dropTableLines, guaranteeLine, percent, type Drop, type Guarantee } from "./drop-odds";

const TABLE: Drop[] = [
  { id: "coin_purse", label: "Scout coin purse", tokens: 15, odds: 0.45 },
  { id: "street_cache", label: "Street cache", tokens: 40, odds: 0.3 },
  { id: "block_pot", label: "Block pot", tokens: 90, odds: 0.18 },
  { id: "district_find", label: "District find", tokens: 200, odds: 0.06 },
  { id: "city_jackpot", label: "City jackpot", tokens: 500, odds: 0.01 },
];

const GUARANTEE: Guarantee = { every: 7, floor_tokens: 200, note: "The guarantee can only lift a roll, never cut one." };

describe("the drop odds board", () => {
  it("prints a whole-number percentage instead of a decimal a runner has to read twice", () => {
    expect(percent(0.45)).toBe("45%");
    expect(percent(0.06)).toBe("6%");
    expect(percent(0.01)).toBe("1%");
  });

  it("keeps a fraction of a percent legible rather than rounding it to nothing", () => {
    expect(percent(0.004)).toBe("0.4%");
    expect(percent(0)).toBe("0%");
  });

  it("names what each drop pays next to how likely it is", () => {
    const lines = dropTableLines(TABLE);

    expect(lines[0]).toBe("Scout coin purse · 15 ✦ · 45%");
    expect(lines[4]).toBe("City jackpot · 500 ✦ · 1%");
    expect(lines).toHaveLength(5);
  });

  it("states the guarantee as a promise with its cadence", () => {
    expect(guaranteeLine(GUARANTEE)).toContain("every 7th drop");
    expect(guaranteeLine(GUARANTEE)).toContain("200 ✦");
  });

  it("says nothing when there is no table to publish", () => {
    expect(dropTableLines([])).toEqual([]);
    expect(guaranteeLine(null)).toBe("");
  });
});

describe("the locker renders the published table", () => {
  const store = readFileSync(new URL("../components/game-store.tsx", import.meta.url), "utf8");

  it("shows the odds and the guarantee inside the locker", () => {
    expect(store).toContain("dropTableLines(");
    expect(store).toContain("guaranteeLine(");
    expect(store).toContain("catalog?.drops");
  });
});

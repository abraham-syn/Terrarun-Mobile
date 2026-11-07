import { describe, expect, it } from "vitest";

import { foldBoard, glanceLabel } from "./board-glance";

const PANELS = [
  { key: "season" },
  { key: "board", essential: true },
  { key: "league" },
  { key: "cup" },
  { key: "routes" },
  { key: "scrapbook" },
];

describe("the board glance", () => {
  it("shows everything on a wide screen", () => {
    expect(foldBoard(PANELS, false)).toEqual([]);
  });

  it("keeps only two side panels above the fold on a narrow board", () => {
    expect(foldBoard(PANELS, true)).toEqual(["cup", "routes", "scrapbook"]);
  });

  it("never folds the city board itself out of sight", () => {
    const reversed = [{ key: "cup" }, { key: "routes" }, { key: "board", essential: true }, { key: "season" }];
    const folded = foldBoard(reversed, true);
    expect(folded).toEqual(["season"]);
    expect(folded).not.toContain("board");
  });

  it("has nothing to fold when the board is already short", () => {
    expect(foldBoard([{ key: "board", essential: true }, { key: "season" }], true)).toEqual([]);
  });

  it("names the folded panels instead of hiding a count", () => {
    expect(glanceLabel(["cup", "routes", "scrapbook"])).toBe("3 more on the board");
    expect(glanceLabel(["cup"])).toBe("1 more on the board");
    expect(glanceLabel([])).toBe("");
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const hub = readFileSync(new URL("../components/game-hub.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

describe("the season has a surface on the board", () => {
  it("asks the server where the climb actually stands", () => {
    expect(hub).toContain("/api/season");
    expect(hub).toContain("seasonCopy(");
  });

  it("renders the countdown, the gap and the marks the runner has banked", () => {
    expect(hub).toContain("strip.headline");
    expect(hub).toContain("strip.countdown");
    expect(hub).toContain("strip.gap");
    expect(hub).toContain("strip.dots");
    expect(hub).toContain("strip.collection");
  });

  it("says nothing about a season it has not been told about", () => {
    expect(hub).toContain("strip &&");
  });

  it("folds the lower panels instead of stacking nine of them on a phone", () => {
    expect(hub).toContain("foldBoard(");
    expect(hub).toContain("glanceLabel(");
    expect(hub).toContain("essential: true");
    expect(hub).toContain("<details");
  });
});

describe("the season strip has a style of its own", () => {
  it("is laid out rather than dumped into the page", () => {
    expect(styles).toContain(".season-strip");
    expect(styles).toContain(".season-strip__dots");
    expect(styles).toContain(".board-fold");
  });
});

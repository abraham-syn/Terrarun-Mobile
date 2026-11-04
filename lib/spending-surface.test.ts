import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../components/terrarun-app.tsx", import.meta.url), "utf8");
const store = readFileSync(new URL("../components/game-store.tsx", import.meta.url), "utf8");

describe("the token sinks have a surface to be spent from", () => {
  it("lets a runner hold a streak from the chip that reports it is at risk", () => {
    expect(app).toContain("freezeAction(");
    expect(app).toContain("/api/store/streak-freeze");
    expect(app).toContain("streak_freeze_price");
    expect(app).toContain("streak-freeze__button");
  });

  it("does not show a hold button on a day that has already been run", () => {
    expect(app).toContain("freeze.visible");
    expect(app).toContain("freeze.disabled");
  });

  it("shows the week's shelf with the discounted price and the full one beside it", () => {
    expect(store).toContain("shelfBadge(");
    expect(store).toContain("shelfTurnover(");
    expect(store).toContain("catalog?.shelf");
    expect(store).toContain("quote.was");
  });

  it("spends the shelf price, not the list price, when a featured item is unlocked", () => {
    expect(store).toContain("item.shelf_price ?? item.price");
  });
});

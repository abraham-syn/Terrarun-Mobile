import { describe, expect, it } from "vitest";
import { shelfBadge, shelfTurnover } from "./weekly-shelf";

const FEATURED = { sku: "trail_lime", currency: "TOKENS", price: 120, shelf_price: 90, featured: true };
const PLAIN = { sku: "runner_dash", currency: "TOKENS", price: 160, shelf_price: 160, featured: false };
const CASH = { sku: "trail_fire", currency: "NGN", price: 120000, shelf_price: 120000, featured: false };
const NOW = new Date("2026-11-04T10:00:00Z");

describe("shelfBadge", () => {
  it("quotes the price the till will actually charge for a featured item", () => {
    expect(shelfBadge(FEATURED)).toEqual({ label: "ON THE SHELF", now: "90 ✦", was: "120 ✦" });
  });

  it("says nothing about an item that is not on this week's shelf", () => {
    expect(shelfBadge(PLAIN)).toBeNull();
  });

  it("never discounts a cash price with earned tokens", () => {
    expect(shelfBadge(CASH)).toBeNull();
    expect(shelfBadge({ ...CASH, featured: true })).toBeNull();
  });

  it("keeps quiet when the server sends no shelf at all", () => {
    expect(shelfBadge(null)).toBeNull();
  });
});

describe("shelfTurnover", () => {
  it("counts the days a runner has left to decide", () => {
    expect(shelfTurnover("2026-11-09T07:00:00", NOW)).toBe("Turns over in 5 days");
    expect(shelfTurnover("2026-11-05T07:00:00", NOW)).toBe("Turns over tomorrow");
  });

  it("says the shelf is turning over now rather than showing a negative", () => {
    expect(shelfTurnover("2026-11-04T22:00:00", NOW)).toBe("Turns over today");
    expect(shelfTurnover("2026-10-30T22:00:00", NOW)).toBe("Turns over today");
  });

  it("stays silent on a date the server never sent", () => {
    expect(shelfTurnover(null, NOW)).toBe("");
    expect(shelfTurnover("not-a-date", NOW)).toBe("");
  });
});

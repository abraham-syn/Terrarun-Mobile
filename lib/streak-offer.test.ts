import { describe, expect, it } from "vitest";
import { freezeAction, type FreezeOffer } from "./streak-offer";

const OFFER: FreezeOffer = { days: 6, todayRan: false, price: 80, tokens: 300 };

describe("freezeAction", () => {
  it("offers to hold a live streak the runner has not moved on today", () => {
    const action = freezeAction(OFFER);

    expect(action.visible).toBe(true);
    expect(action.disabled).toBe(false);
    expect(action.label).toBe("Hold today · 80 ✦");
    expect(action.hint).toBe("One honest run still beats this.");
  });

  it("stays out of the way when the server has nothing to sell", () => {
    expect(freezeAction({ ...OFFER, price: null }).visible).toBe(false);
    expect(freezeAction({ ...OFFER, todayRan: true }).visible).toBe(false);
    expect(freezeAction({ ...OFFER, days: 0 }).visible).toBe(false);
  });

  it("names the gap instead of failing on the tap when the wallet is short", () => {
    const action = freezeAction({ ...OFFER, tokens: 30 });

    expect(action.visible).toBe(true);
    expect(action.disabled).toBe(true);
    expect(action.hint).toBe("50 more Scout Tokens to hold today");
  });

  it("prices the second freeze without inventing a third", () => {
    expect(freezeAction({ ...OFFER, price: 200 }).label).toBe("Hold today · 200 ✦");
  });
});

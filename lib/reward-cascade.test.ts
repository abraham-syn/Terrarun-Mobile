import { describe, expect, it } from "vitest";
import { rewardCascade, type RunReward } from "./reward-cascade";

const reward = (title: string, body: string, xp: number): RunReward => ({ title, body, xp });

const HEADLINE = { title: "RUN SAVED", body: "12 blocks changed colour.", xp: 240 };

describe("the finish reward cascade", () => {
  it("leads with what the run actually did and how much it paid", () => {
    const cards = rewardCascade([reward("PERSONAL BEST", "You beat your longest run.", 45)], HEADLINE);

    expect(cards[0]).toMatchObject({ title: "RUN SAVED", tone: "prize", summary: true, totalXp: 240, rewardCount: 1 });
    expect(cards[0].detail).toContain("1 reward");
  });

  it("names the rewards it is holding back so nothing is a mystery", () => {
    const cards = rewardCascade(
      [
        reward("PERSONAL BEST", "Longest run yet.", 45),
        reward("QUEST COMPLETE", "Market loop cleared.", 40),
        reward("EXPLORER", "6 new blocks.", 12),
      ],
      HEADLINE,
    );

    expect(cards[0].detail).toContain("PERSONAL BEST");
    expect(cards[0].detail).toContain("QUEST COMPLETE");
  });

  it("shows the biggest reward first when you tap into the stack", () => {
    const cards = rewardCascade(
      [
        reward("SCOUT TOKENS", "18 tokens.", 0),
        reward("PERSONAL BEST", "Longest run yet.", 45),
        reward("EXPLORER", "2 new blocks.", 4),
      ],
      HEADLINE,
    );

    expect(cards.slice(1).map((card) => card.title)).toEqual(["PERSONAL BEST", "EXPLORER", "SCOUT TOKENS"]);
    expect(cards[1]).toMatchObject({ tone: "prize", xp: 45 });
  });

  it("keeps the whole stack to five taps so a loud run is not a wall of cards", () => {
    const many = Array.from({ length: 9 }, (_, index) => reward(`REWARD ${index}`, `Body ${index}`, 100 - index));

    const cards = rewardCascade(many, HEADLINE);

    expect(cards).toHaveLength(5);
    expect(cards[1].title).toBe("REWARD 0");
    expect(cards[4]).toMatchObject({ rollup: true, hidden: 6 });
    expect(cards[4].body).toContain("6 rewards");
  });

  it("says nothing was banked when the server held the rewards", () => {
    const cards = rewardCascade([], { ...HEADLINE, xp: 0, held: true });

    expect(cards).toHaveLength(1);
    expect(cards[0].detail).toContain("held");
    expect(cards[0].detail).not.toContain("0 rewards");
  });

  it("keeps a quiet run honest instead of inventing a moment", () => {
    const cards = rewardCascade([], { title: "RUN SAVED", body: "Your city history updated.", xp: 0 });

    expect(cards).toHaveLength(1);
    expect(cards[0].detail).toBe("");
  });
});

describe("how loud a reward is allowed to be", () => {
  it("keeps a trophy that pays no XP looking like a trophy", () => {
    const cards = rewardCascade([
      { title: "SEASON 1 · TIER 2", body: "On your ledger for good.", xp: 0, tone: "prize" },
      { title: "BLOCK CLAIMED", body: "Fresh ground.", xp: 0, tone: "claim" },
    ], HEADLINE);

    expect(cards[1]).toMatchObject({ title: "SEASON 1 · TIER 2", tone: "prize" });
    expect(cards[2]).toMatchObject({ tone: "claim" });
  });

  it("still falls back to the XP when a reward carries no tone", () => {
    const cards = rewardCascade([{ title: "PERSONAL BEST", body: "Longest yet.", xp: 45 }], HEADLINE);

    expect(cards[1]).toMatchObject({ tone: "prize" });
  });
});

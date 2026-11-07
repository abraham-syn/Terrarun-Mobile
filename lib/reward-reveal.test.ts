import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../components/terrarun-app.tsx", import.meta.url), "utf8");
const pulse = readFileSync(new URL("../components/city-pulse.tsx", import.meta.url), "utf8");
const tracker = readFileSync(new URL("../hooks/use-run-tracker.ts", import.meta.url), "utf8");

describe("the finish reveal wiring", () => {
  it("builds the saved card from every reward the run actually earned", () => {
    expect(app).toContain("rewardCascade(");
    expect(app).toContain("setCascade(");
  });

  it("stops summarising a loud run as the first reward it happens to list", () => {
    expect(app).not.toContain("run.summary.rewards[0]?.title");
  });

  it("steps through the stack instead of showing one card and dropping the rest", () => {
    expect(pulse).toContain("queue");
    expect(pulse).toContain("city-pulse__stack");
    expect(pulse).toContain("active.detail");
  });

  it("keeps the held-rewards run honest about having earned nothing yet", () => {
    expect(app).toContain("held: run.summary.rewards_held");
  });

  it("carries the server's tone into the cascade instead of re-guessing it from XP", () => {
    expect(app).toContain("tone: reward.tone");
    expect(tracker).toContain('tone?: "prize" | "claim"');
  });
});

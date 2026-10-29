import { describe, expect, it } from "vitest";

import { campaignStateLabel, campaignPerformance } from "./sponsor-report";

describe("campaignStateLabel", () => {
  it("says live while the paid window is open", () => {
    expect(campaignStateLabel({ status: "ACTIVE", live: true })).toBe("Live now");
  });

  it("says in review before a human has approved it", () => {
    expect(campaignStateLabel({ status: "PENDING_REVIEW", live: false })).toBe("In review");
  });

  it("says finished once an approved window has closed", () => {
    expect(campaignStateLabel({ status: "ACTIVE", live: false })).toBe("Finished");
  });

  it("says rejected when content did not pass review", () => {
    expect(campaignStateLabel({ status: "REJECTED", live: false })).toBe("Not approved");
  });
});

describe("campaignPerformance", () => {
  it("reports measured numbers instead of a promise", () => {
    expect(campaignPerformance({ impressions: 1240, clicks: 31, ctr: 2.5 })).toBe("1,240 seen · 31 opened · 2.5% CTR");
  });

  it("keeps a young campaign honest about zero", () => {
    expect(campaignPerformance({ impressions: 0, clicks: 0, ctr: 0 })).toBe("0 seen · 0 opened · 0% CTR");
  });
});
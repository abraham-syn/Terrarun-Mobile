import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { blockedAgo, blockedHeading } from "./blocked-runners";

const DAY = 86_400_000;

describe("blocked runners", () => {
  it("says how long ago in the unit a runner would actually use", () => {
    const now = Date.UTC(2026, 10, 1, 12);

    expect(blockedAgo(new Date(now - 40 * 60_000).toISOString(), now)).toBe("blocked under an hour ago");
    expect(blockedAgo(new Date(now - 5 * DAY).toISOString(), now)).toBe("blocked 5 days ago");
  });

  it("names the calendar date once a block is older than three weeks", () => {
    const now = Date.UTC(2026, 10, 1, 12);

    expect(blockedAgo(new Date(now - 40 * DAY).toISOString(), now)).toContain("blocked on");
  });

  it("refuses to invent a time for a block it cannot read", () => {
    expect(blockedAgo("", Date.UTC(2026, 10, 1))).toBe("blocked");
    expect(blockedAgo("not-a-date", Date.UTC(2026, 10, 1))).toBe("blocked");
  });

  it("counts the runners rather than promising support can help", () => {
    expect(blockedHeading(0)).toBe("Runners you have blocked");
    expect(blockedHeading(1)).toBe("1 runner you have blocked");
    expect(blockedHeading(4)).toBe("4 runners you have blocked");
    expect(blockedHeading(4)).not.toMatch(/support/i);
  });

  it("points the chat sheet at its own list instead of a support desk", () => {
    const sheet = readFileSync(new URL("../components/game-hub.tsx", import.meta.url), "utf8");

    expect(sheet).toContain("/api/chat/blocks");
    expect(sheet).not.toMatch(/unblock[^.]{0,40}support/i);
  });
});

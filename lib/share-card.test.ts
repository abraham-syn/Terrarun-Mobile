import { describe, expect, it } from "vitest";
import { cardCopy, distanceLabel, drawRunCard, shareAttributionUrl, type CardContext } from "./share-card";

const fakeContext = () => {
  const state = { texts: [] as string[], strokes: 0, fills: [] as string[], strokesByColour: [] as string[] };
  const ctx: CardContext = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    fillRect: () => { state.fills.push(String(ctx.fillStyle)); },
    fillText: (text) => { state.texts.push(text); },
    beginPath: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    closePath: () => undefined,
    stroke: () => { state.strokes += 1; state.strokesByColour.push(String(ctx.strokeStyle)); },
  };
  return { ctx, state };
};

describe("share card copy", () => {
  it("names the runner and attributes the link", () => {
    const copy = cardCopy({ claimed: 3, enclosed: 1, distanceMeters: 2_140, area: "Yaba", username: "ada" }, "https://terrarun.app");

    expect(copy.text).toContain("@ada took 4 blocks and 2.1 km in Yaba");
    expect(copy.headline).toBe("4 BLOCKS");
    expect(copy.handle).toBe("@ada");
    expect(copy.url).toBe("https://terrarun.app/?ref=share&via=ada");
  });

  it("keeps a one-block run honest", () => {
    const copy = cardCopy({ claimed: 0, enclosed: 1, distanceMeters: 680 }, "https://terrarun.app");

    expect(copy.headline).toBe("1 BLOCK");
    expect(copy.text).toContain("1 block and 680 m in your area");
    expect(copy.handle).toBe("A TerraRun runner");
    expect(copy.url).toBe("https://terrarun.app/?ref=share");
  });

  it("strips trailing slashes and encodes handles", () => {
    expect(shareAttributionUrl("https://terrarun.app///", "ada b")).toBe("https://terrarun.app/?ref=share&via=ada%20b");
  });

  it("formats distance on both sides of a kilometre", () => {
    expect(distanceLabel(999)).toBe("999 m");
    expect(distanceLabel(1_000)).toBe("1.0 km");
    expect(distanceLabel(12_345)).toBe("12.3 km");
    expect(distanceLabel(-40)).toBe("0 m");
  });
});

describe("run card drawing", () => {
  it("draws the hex field and the receipt text", () => {
    const { ctx, state } = fakeContext();

    drawRunCard(ctx, { claimed: 4, enclosed: 0, distanceMeters: 3_200, area: "Lekki", username: "tola" }, "terrarun.app");

    expect(state.strokes).toBeGreaterThan(50);
    expect(state.texts).toContain("4 BLOCKS");
    expect(state.texts).toContain("3.2 km · LEKKI");
    expect(state.texts).toContain("@tola");
    expect(state.texts).toContain("TERRARUN.APP");
  });

  it("paints the receipt on the night board so it matches the app", () => {
    const { ctx, state } = fakeContext();

    drawRunCard(ctx, { claimed: 4, enclosed: 0, distanceMeters: 3_200, area: "Lekki", username: "tola" }, "terrarun.app");

    expect(state.fills[0]).toBe("#0a0d09");
    expect(state.strokesByColour).toContain("#d9ff3e");
    expect(state.strokesByColour).toContain("#eef2e51f");
    expect(state.fills).toContain("#ff5a2b");
  });

  it("does not multiply the block count on an empty run", () => {
    const { ctx, state } = fakeContext();

    drawRunCard(ctx, { claimed: 0, enclosed: 0, distanceMeters: 900 }, "terrarun.app");

    expect(state.texts).toContain("0 BLOCKS");
    expect(state.texts).toContain("CHARTING MY CITY, ONE HEX AT A TIME.");
  });
});

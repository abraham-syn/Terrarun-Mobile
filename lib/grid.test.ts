import { describe, expect, it } from "vitest";
import { cellToLatLng, getResolution, isValidCell, latLngToCell } from "h3-js";
import { TILE_RESOLUTION, aroundPoint } from "./grid";

const lagos = { latitude: 6.5244, longitude: 3.3792 };

describe("board patch", () => {
  it("always contains the hex the runner is standing in", () => {
    const cell = latLngToCell(lagos.latitude, lagos.longitude, TILE_RESOLUTION);
    const patch = aroundPoint(lagos, 2);
    expect(patch[0]).toEqual({ id: cell, ring: 0 });
  });

  it("fills a full k-ring so the board has structure before anything is claimed", () => {
    expect(aroundPoint(lagos, 0)).toHaveLength(1);
    expect(aroundPoint(lagos, 1)).toHaveLength(7);
    expect(aroundPoint(lagos, 3)).toHaveLength(37);
    expect(aroundPoint(lagos, 4)).toHaveLength(61);
  });

  it("labels each cell with how many rings out it sits", () => {
    const patch = aroundPoint(lagos, 2);
    expect(patch.filter((cell) => cell.ring === 0)).toHaveLength(1);
    expect(patch.filter((cell) => cell.ring === 1)).toHaveLength(6);
    expect(patch.filter((cell) => cell.ring === 2)).toHaveLength(12);
  });

  it("only returns real resolution-11 cells", () => {
    for (const cell of aroundPoint(lagos, 3)) {
      expect(isValidCell(cell.id)).toBe(true);
      expect(getResolution(cell.id)).toBe(TILE_RESOLUTION);
    }
  });

  it("is deterministic for the same spot", () => {
    expect(aroundPoint(lagos, 3)).toEqual(aroundPoint(lagos, 3));
  });

  it("walks the board with the runner as they move", () => {
    const here = aroundPoint(lagos, 3).map((cell) => cell.id);
    const north = cellToLatLng(latLngToCell(lagos.latitude + 0.0005, lagos.longitude, TILE_RESOLUTION));
    const patch = aroundPoint({ latitude: north[0], longitude: north[1] }, 3);
    expect(patch[0].id).not.toBe(here[0]);
    expect(patch.some((cell) => cell.id === here[0])).toBe(true);
  });
});

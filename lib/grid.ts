import { getResolution, gridDisk, gridRingUnsafe, latLngToCell, isValidCell } from "h3-js";

// One grid for the whole game: the same resolution the claim loop writes.
export const TILE_RESOLUTION = 11;

export type GridCell = { id: string; ring: number };

const ringsOf = (origin: string, rings: number): string[][] => {
  const result: string[][] = [];
  for (let ring = 1; ring <= rings; ring += 1) {
    try {
      result.push(gridRingUnsafe(origin, ring));
    } catch {
      // A pentagon edge has no clean ring; fill the gap from the k-disk.
      const seen = new Set(result.flat());
      result.push(gridDisk(origin, ring).filter((id) => !seen.has(id)));
    }
  }
  return result;
};

/**
 * The board exists before anyone owns it. Every hex around the runner is a unit
 * of territory, so the map reads as a game board instead of a street map.
 */
export function aroundPoint(center: { latitude: number; longitude: number }, rings: number): GridCell[] {
  const origin = latLngToCell(center.latitude, center.longitude, TILE_RESOLUTION);
  if (!isValidCell(origin) || getResolution(origin) !== TILE_RESOLUTION) return [];

  const depth = Math.max(0, Math.floor(rings));
  const cells: GridCell[] = [{ id: origin, ring: 0 }];
  ringsOf(origin, depth).forEach((ids, index) => {
    for (const id of ids) cells.push({ id, ring: index + 1 });
  });
  return cells;
}

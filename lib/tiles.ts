import { cellToBoundary, cellToLatLng, isValidCell } from "h3-js";

export type TileCenter = { latitude: number; longitude: number };
export type TileArea = { tile_count: number; tile_m2: number; square_meters: number; square_kilometers: number; label: string };

/** One block's real size, taken from the server's own grid.

    Screens used to remember "about 30 m²" from the retired ~5.5 m square grid
    long after the map moved to hexes, and nobody was affected loudly enough to
    notice. A number that describes the world should come from the world.
*/
export function blockSizeLabel(area?: Pick<TileArea, "tile_m2"> | null): string {
  if (!area?.tile_m2) return "Every block is one real hexagon of street";
  return `Every block is about ${Math.round(area.tile_m2).toLocaleString("en-NG")} m²`;
}

// Guarded because pre-migration rows still carry legacy `tile_<lat>_<lon>` ids,
// and one NaN polygon blanks the entire MapLibre layer.
export function tileCenter(tileId: string): TileCenter | null {
  if (!isValidCell(tileId)) return null;
  const [latitude, longitude] = cellToLatLng(tileId);
  return { latitude, longitude };
}

export function tileRing(tileId: string): Array<[number, number]> {
  if (!isValidCell(tileId)) return [];
  const ring = cellToBoundary(tileId).map(([latitude, longitude]) => [longitude, latitude] as [number, number]);
  ring.push(ring[0]);
  return ring;
}

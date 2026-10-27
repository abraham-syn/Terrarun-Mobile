import { cellToBoundary, cellToLatLng, isValidCell } from "h3-js";

export type TileCenter = { latitude: number; longitude: number };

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

/**
 * Restyles the public basemap into the TerraRun palette.
 *
 * The map style is fetched per-deployment so its layer ids belong to OpenMapTiles
 * /Liberty, not to us. Matching by id shape and wrapping every write keeps a
 * future style swap from blanking the map: an unknown layer is simply skipped.
 */

import { phasePalette, type DayPhase } from "./world";

const ink = "#3f3448";
const paper = "#fffdf6";
const lagoon = "#3fc5d4";
const roadCasing = "#e0c8a6";

export type PaintWrite = [property: string, value: string | number];

export type CitySurface = {
  getStyle(): { layers?: Array<{ id: string; type?: string }> } | undefined;
  setPaintProperty(layerId: string, name: string, value: string | number): unknown;
  setSky?: (sky: Record<string, unknown>) => unknown;
};

/** The paint writes for one layer, in the order they should be applied. */
export function toonPatch(layer: { id: string; type?: string }): PaintWrite[] {
  const { id, type } = layer;

  if (id === "background") return [["background-color", "#eef2e6"]];

  if (type === "symbol") {
    const overWater = id.includes("water");
    return [
      ["text-color", overWater ? "#0f7486" : ink],
      ["text-halo-color", paper],
    ];
  }

  // The style ships its own extruded buildings; left alone they wall the street
  // off in grey. Territory is the only thing on this board allowed to rise.
  if (type === "fill-extrusion") return [["fill-extrusion-opacity", 0]];

  if (id.includes("building")) {
    return [
      ["fill-color", "#e7d8c3"],
      ["fill-outline-color", "#c9b294"],
    ];
  }

  const isRoad = id.startsWith("road_") || id.startsWith("bridge_") || id.startsWith("tunnel_") || id.startsWith("rail");
  if (isRoad && type !== "fill") {
    if (id.includes("casing") || id.includes("outline")) return [["line-color", roadCasing]];
    if (id.includes("motorway")) return [["line-color", "#ffcf8a"]];
    if (id.includes("trunk") || id.includes("primary")) return [["line-color", "#ffe0ab"]];
    if (id.includes("secondary") || id.includes("tertiary")) return [["line-color", "#fff4dd"]];
    if (id.includes("rail")) return [["line-color", "#b9aec2"]];
    return [["line-color", "#fffaf0"]];
  }

  if (id.includes("boundary")) return [["line-color", "#b98bd6"]];

  if (id.includes("landcover_wood")) return [["fill-color", "#7ecb8f"]];
  if (id.includes("landcover_grass")) return [["fill-color", "#9adf9b"]];
  if (id === "park_outline") return [["line-color", "#74c98a"]];
  if (id === "park" || id.includes("landuse_park")) return [["fill-color", "#8bd693"]];
  if (id.includes("landuse_cemetery")) return [["fill-color", "#b9d6a8"]];
  if (id.includes("landuse_residential")) return [["fill-color", "#f3e9d6"]];
  if (id.includes("landuse")) return [["fill-color", "#f1e7d3"]];

  if (id.includes("water")) return [["fill-color", lagoon], ["line-color", lagoon]];

  return [];
}

export function applyToonCity(map: CitySurface, phase: DayPhase = "day"): void {
  // `getStyle()` is undefined until the first style has parsed, and reading
  // `.layers` off it would take the whole screen down during mount.
  const style = map.getStyle();
  if (!style) return;

  for (const layer of style.layers ?? []) {
    for (const [property, value] of toonPatch(layer)) {
      try {
        map.setPaintProperty(layer.id, property, value);
      } catch {
        // A layer that does not expose this paint property is left as it was.
      }
    }
  }

  const palette = phasePalette[phase];
  try {
    map.setSky?.({
      "sky-color": phase === "night" ? "#08101f" : palette.fog,
      "horizon-color": palette.haze,
      "fog-color": palette.fog,
      "fog-ground-blend": 0.85,
      "horizon-fog-blend": 0.7,
      "sky-horizon-blend": 0.5,
      // Haze is a horizon effect; at street zoom it would grey out the game board.
      "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 8, 1, 12, 0.65, 16, 0.22],
    });
  } catch {
    // Styles without sky support still get the palette.
  }
}

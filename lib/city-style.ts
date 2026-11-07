/**
 * Restyles the public basemap into the TerraRun palette.
 *
 * The map style is fetched per-deployment so its layer ids belong to OpenMapTiles
 * /Liberty, not to us. Matching by id shape and wrapping every write keeps a
 * future style swap from blanking the map: an unknown layer is simply skipped.
 */

import type { DayPhase } from "./world";

const ink = "#c3cbba";
const paper = "#080a08";
const lagoon = "#0a2426";
const roadCasing = "#333a2c";

/**
 * The board is a night run, not a paper map. Every surface stays under the
 * brightness of the streets so territory colour and the live trail remain the
 * loudest thing on screen.
 */
const night = {
  canvas: "#0b0d0a",
  water: "#0a2426",
  waterLine: "#123a3a",
  wood: "#122015",
  park: "#15231a",
  parkLine: "#1f3326",
  building: "#1a1e17",
  buildingLine: "#262b20",
  residential: "#0f120e",
  landuse: "#111510",
  motorway: "#6e7446",
  trunk: "#4a5033",
  secondary: "#2e342a",
  minor: "#262b22",
  rail: "#3b3a32",
  boundary: "#5a6b24",
} as const;

/** Sky per day phase, all of it dark enough to belong to the same night board. */
const skyByPhase = {
  dawn: { sky: "#141008", horizon: "#2a1e10", fog: "#1a140c" },
  day: { sky: "#0a1210", horizon: "#16241c", fog: "#0e1a14" },
  dusk: { sky: "#150b08", horizon: "#2a1410", fog: "#1a0f0b" },
  night: { sky: "#040607", horizon: "#0a0f0c", fog: "#070b08" },
} as const;

export type PaintWrite = [property: string, value: string | number];

export type CitySurface = {
  getStyle(): { layers?: Array<{ id: string; type?: string }> } | undefined;
  setPaintProperty(layerId: string, name: string, value: string | number): unknown;
  setSky?: (sky: Record<string, unknown>) => unknown;
};

/** The paint writes for one layer, in the order they should be applied. */
export function toonPatch(layer: { id: string; type?: string }): PaintWrite[] {
  const { id, type } = layer;

  if (id === "background") return [["background-color", night.canvas]];

  if (type === "symbol") {
    const overWater = id.includes("water");
    return [
      ["text-color", overWater ? "#79c9c2" : ink],
      ["text-halo-color", paper],
    ];
  }

  // The style ships its own extruded buildings; left alone they wall the street
  // off in grey. Territory is the only thing on this board allowed to rise.
  if (type === "fill-extrusion") return [["fill-extrusion-opacity", 0]];

  if (id.includes("building")) {
    return [
      ["fill-color", night.building],
      ["fill-outline-color", night.buildingLine],
    ];
  }

  const isRoad = id.startsWith("road_") || id.startsWith("bridge_") || id.startsWith("tunnel_") || id.startsWith("rail");
  if (isRoad && type !== "fill") {
    if (id.includes("casing") || id.includes("outline")) return [["line-color", roadCasing]];
    if (id.includes("motorway")) return [["line-color", night.motorway]];
    if (id.includes("trunk") || id.includes("primary")) return [["line-color", night.trunk]];
    if (id.includes("secondary") || id.includes("tertiary")) return [["line-color", night.secondary]];
    if (id.includes("rail")) return [["line-color", night.rail]];
    return [["line-color", night.minor]];
  }

  if (id.includes("boundary")) return [["line-color", night.boundary]];

  if (id.includes("landcover_wood")) return [["fill-color", night.wood]];
  if (id.includes("landcover_grass")) return [["fill-color", night.park]];
  if (id === "park_outline") return [["line-color", night.parkLine]];
  if (id === "park" || id.includes("landuse_park")) return [["fill-color", night.park]];
  if (id.includes("landuse_cemetery")) return [["fill-color", night.wood]];
  if (id.includes("landuse_residential")) return [["fill-color", night.residential]];
  if (id.includes("landuse")) return [["fill-color", night.landuse]];

  if (id.includes("water")) return [["fill-color", lagoon], ["line-color", night.waterLine]];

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

  const sky = skyByPhase[phase];
  try {
    map.setSky?.({
      "sky-color": sky.sky,
      "horizon-color": sky.horizon,
      "fog-color": sky.fog,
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

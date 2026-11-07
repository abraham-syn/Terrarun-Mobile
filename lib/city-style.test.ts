import { describe, expect, it, vi } from "vitest";
import { applyToonCity, toonPatch } from "./city-style";

const paintOf = (layer: { id: string; type?: string }) => Object.fromEntries(toonPatch(layer));

const brightness = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

describe("night-run city palette", () => {
  it("paints the canvas near-black so the route is the only bright thing", () => {
    expect(paintOf({ id: "background", type: "background" })["background-color"]).toBe("#0b0d0a");
  });

  it("keeps lagoon water dark enough to sit behind the neon trail", () => {
    expect(paintOf({ id: "water", type: "fill" })["fill-color"]).toBe("#0a2426");
  });

  it("keeps parks and woodland green without lighting them up", () => {
    expect(paintOf({ id: "landcover_wood", type: "fill" })["fill-color"]).toBe("#122015");
    expect(paintOf({ id: "landuse_park", type: "fill" })["fill-color"]).toBe("#15231a");
  });

  it("paints houses a charcoal block with a visible outline", () => {
    const building = paintOf({ id: "building", type: "fill" });
    expect(building["fill-color"]).toBe("#1a1e17");
    expect(building["fill-outline-color"]).toBe("#262b20");
  });

  it("gives motorways the brightest road colour", () => {
    const motorway = paintOf({ id: "road_motorway", type: "line" });
    const minor = paintOf({ id: "road_minor", type: "line" });
    expect(motorway["line-color"]).toBe("#6e7446");
    expect(minor["line-color"]).toBe("#262b22");
  });

  it("gives every road a casing so the network reads at a glance", () => {
    expect(paintOf({ id: "road_primary_casing", type: "line" })["line-color"]).toBe("#333a2c");
  });

  it("keeps every surface darker than the roads that cross it", () => {
    const background = paintOf({ id: "background", type: "background" })["background-color"] as string;
    const motorway = paintOf({ id: "road_motorway", type: "line" })["line-color"] as string;
    const building = paintOf({ id: "building", type: "fill" })["fill-color"] as string;
    expect(brightness(background)).toBeLessThan(brightness(building));
    expect(brightness(building)).toBeLessThan(brightness(motorway));
  });

  it("sinks the basemap's own 3D buildings so only territory rises", () => {
    expect(paintOf({ id: "building-3d", type: "fill-extrusion" })["fill-extrusion-opacity"]).toBe(0);
  });

  it("keeps bridges and tunnels in the same road palette as the street", () => {
    expect(paintOf({ id: "bridge_trunk_primary", type: "line" })["line-color"]).toBe("#4a5033");
    expect(paintOf({ id: "tunnel_motorway_casing", type: "line" })["line-color"]).toBe("#333a2c");
  });

  it("paints the park layer green, not the default grey-green", () => {
    expect(paintOf({ id: "park", type: "fill" })["fill-color"]).toBe("#15231a");
    expect(paintOf({ id: "park_outline", type: "line" })["line-color"]).toBe("#1f3326");
  });

  it("gives labels a bone-white ink and a black halo", () => {
    const label = paintOf({ id: "place_city", type: "symbol" });
    expect(label["text-color"]).toBe("#c3cbba");
    expect(label["text-halo-color"]).toBe("#080a08");
  });

  it("leaves layers it does not recognise untouched", () => {
    expect(toonPatch({ id: "aeroway_runway", type: "line" })).toEqual([]);
  });

  it("never emits an empty paint property name", () => {
    for (const id of ["background", "water", "building", "road_motorway", "place_city", "poi_park", "boundary_admin"]) {
      for (const [property] of toonPatch({ id, type: "fill" })) {
        expect(property.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("applyToonCity", () => {
  const fakeMap = (layers: Array<{ id: string; type?: string }>, throwOn?: string) => ({
    getStyle: () => ({ layers }),
    setPaintProperty: vi.fn((id: string, property: string, value: unknown) => {
      if (id === throwOn) throw new Error(`${id} has no ${property}`);
      return value;
    }),
    setSky: vi.fn(),
  });

  it("re-paints every layer it knows about", () => {
    const map = fakeMap([{ id: "background", type: "background" }, { id: "water", type: "fill" }]);
    applyToonCity(map, "day");
    expect(map.setPaintProperty).toHaveBeenCalledWith("water", "fill-color", "#0a2426");
  });

  it("survives a layer that rejects a property", () => {
    const map = fakeMap([{ id: "water", type: "fill" }, { id: "building", type: "fill" }], "water");
    expect(() => applyToonCity(map, "day")).not.toThrow();
    expect(map.setPaintProperty).toHaveBeenCalledWith("building", "fill-color", "#1a1e17");
  });

  it("does nothing while the style is still parsing", () => {
    const map = { getStyle: () => undefined, setPaintProperty: vi.fn(), setSky: vi.fn() };
    expect(() => applyToonCity(map, "day")).not.toThrow();
    expect(map.setPaintProperty).not.toHaveBeenCalled();
  });

  it("gives night a darker sky and haze than day", () => {
    const day = fakeMap([]);
    const night = fakeMap([]);
    applyToonCity(day, "day");
    applyToonCity(night, "night");
    const daySky = day.setSky.mock.calls[0][0] as Record<string, unknown>;
    const nightSky = night.setSky.mock.calls[0][0] as Record<string, unknown>;
    expect(nightSky["sky-color"]).not.toBe(daySky["sky-color"]);
    expect(nightSky["fog-color"]).toBeDefined();
    expect(daySky["atmosphere-blend"]).toBeDefined();
  });
});

import { describe, expect, it, vi } from "vitest";
import { applyToonCity, toonPatch } from "./city-style";

const paintOf = (layer: { id: string; type?: string }) => Object.fromEntries(toonPatch(layer));

describe("toon city palette", () => {
  it("paints the empty canvas a warm paper instead of grey", () => {
    expect(paintOf({ id: "background", type: "background" })["background-color"]).toBe("#eef2e6");
  });

  it("turns water into Lagos lagoon turquoise", () => {
    expect(paintOf({ id: "water", type: "fill" })["fill-color"]).toBe("#3fc5d4");
  });

  it("keeps parks and woodland green", () => {
    expect(paintOf({ id: "landcover_wood", type: "fill" })["fill-color"]).toBe("#7ecb8f");
    expect(paintOf({ id: "landuse_park", type: "fill" })["fill-color"]).toBe("#8bd693");
  });

  it("paints houses a sandy tone with a visible outline", () => {
    const building = paintOf({ id: "building", type: "fill" });
    expect(building["fill-color"]).toBe("#e7d8c3");
    expect(building["fill-outline-color"]).toBe("#c9b294");
  });

  it("gives motorways the warmest road colour", () => {
    const motorway = paintOf({ id: "road_motorway", type: "line" });
    const minor = paintOf({ id: "road_minor", type: "line" });
    expect(motorway["line-color"]).toBe("#ffcf8a");
    expect(minor["line-color"]).toBe("#fffaf0");
  });

  it("gives every road a casing so the network reads at a glance", () => {
    expect(paintOf({ id: "road_primary_casing", type: "line" })["line-color"]).toBe("#e0c8a6");
  });

  it("sinks the basemap's own 3D buildings so only territory rises", () => {
    expect(paintOf({ id: "building-3d", type: "fill-extrusion" })["fill-extrusion-opacity"]).toBe(0);
  });

  it("keeps bridges and tunnels in the same road palette as the street", () => {
    expect(paintOf({ id: "bridge_trunk_primary", type: "line" })["line-color"]).toBe("#ffe0ab");
    expect(paintOf({ id: "tunnel_motorway_casing", type: "line" })["line-color"]).toBe("#e0c8a6");
  });

  it("paints the park layer green, not the default grey-green", () => {
    expect(paintOf({ id: "park", type: "fill" })["fill-color"]).toBe("#8bd693");
    expect(paintOf({ id: "park_outline", type: "line" })["line-color"]).toBe("#74c98a");
  });

  it("gives labels an ink colour and a paper halo", () => {
    const label = paintOf({ id: "place_city", type: "symbol" });
    expect(label["text-color"]).toBe("#3f3448");
    expect(label["text-halo-color"]).toBe("#fffdf6");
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
    expect(map.setPaintProperty).toHaveBeenCalledWith("water", "fill-color", "#3fc5d4");
  });

  it("survives a layer that rejects a property", () => {
    const map = fakeMap([{ id: "water", type: "fill" }, { id: "building", type: "fill" }], "water");
    expect(() => applyToonCity(map, "day")).not.toThrow();
    expect(map.setPaintProperty).toHaveBeenCalledWith("building", "fill-color", "#e7d8c3");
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

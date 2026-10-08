"use client";

import { useEffect, useRef } from "react";
import Map, { Marker, Source, Layer } from "react-map-gl/maplibre";
import type { LayerProps } from "react-map-gl/maplibre";
import type { MapRef } from "react-map-gl/maplibre";
import type { Coordinate } from "@/lib/distance";

const routeLayer: LayerProps = {
  id: "run-route",
  type: "line",
  paint: { "line-color": "#a78bfa", "line-width": 5, "line-opacity": 0.95 },
};
export type TerritoryTile = { tile_id: string; owner_type: string; strength: number };
const territoryLayer: LayerProps = { id: "territory-blocks", type: "fill", paint: { "fill-color": ["case", ["==", ["get", "owner_type"], "USER"], "#7c3aed", ["==", ["get", "owner_type"], "SQUAD"], "#f97316", "#dfe4f4"], "fill-opacity": 0.42, "fill-outline-color": "#ffffff" } };
const tileFeature = (tile: TerritoryTile) => { const [lat, lon] = tile.tile_id.replace("tile_", "").split("_").map(Number); const s = .00005; return { type: "Feature" as const, properties: tile, geometry: { type: "Polygon" as const, coordinates: [[[lon, lat], [lon+s, lat], [lon+s, lat+s], [lon, lat+s], [lon, lat]]] } }; };

export function TerritoryMap({ location, path, tiles = [] }: { location: GeolocationPosition | null; path: Coordinate[]; tiles?: TerritoryTile[] }) {
  const mapRef = useRef<MapRef>(null);
  const longitude = location?.coords.longitude ?? 3.3792;
  const latitude = location?.coords.latitude ?? 6.5244;
  const route = {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "LineString" as const, coordinates: path.map((point) => [point.longitude, point.latitude]) },
  };

  useEffect(() => {
    if (location) mapRef.current?.easeTo({ center: [longitude, latitude], duration: 650 });
  }, [latitude, location, longitude]);

  return (
    <Map
      ref={mapRef}
      initialViewState={{ longitude, latitude, zoom: 16 }}
      mapStyle={process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? "https://tiles.openfreemap.org/styles/liberty"}
    >
      {tiles.length > 0 && <Source id="territory" type="geojson" data={{ type: "FeatureCollection", features: tiles.map(tileFeature) }}><Layer {...territoryLayer} /></Source>}
      {path.length > 1 && <Source id="route" type="geojson" data={route}><Layer {...routeLayer} /></Source>}
      {location && <Marker longitude={longitude} latitude={latitude}><span className="map-runner" aria-label="Your approximate location" /></Marker>}
    </Map>
  );
}

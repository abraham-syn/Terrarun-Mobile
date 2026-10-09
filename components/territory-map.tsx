"use client";

import { useEffect, useRef } from "react";
import Map, { Marker, Source, Layer } from "react-map-gl/maplibre";
import type { LayerProps } from "react-map-gl/maplibre";
import type { MapRef } from "react-map-gl/maplibre";
import type { Coordinate } from "@/lib/distance";

const routeLayer: LayerProps = {
  id: "run-route-glow",
  type: "line",
  paint: { "line-color": "#7c3aed", "line-width": 12, "line-opacity": 0.2, "line-blur": 3 },
};
const routeCoreLayer: LayerProps = { id: "run-route-core", type: "line", paint: { "line-color": "#ffffff", "line-width": 4, "line-opacity": 0.98 } };
export type TerritoryTile = { tile_id: string; owner_type: string; strength: number };
const territoryLayer: LayerProps = { id: "territory-blocks", type: "fill", paint: { "fill-color": ["case", ["==", ["get", "owner_type"], "USER"], "#7c3aed", ["==", ["get", "owner_type"], "SQUAD"], "#fb7185", "#dfe4f4"], "fill-opacity": 0.68, "fill-outline-color": "#ffffff" } };
const tileFeature = (tile: TerritoryTile) => { const [lat, lon] = tile.tile_id.replace("tile_", "").split("_").map(Number); const s = .00005; return { type: "Feature" as const, properties: tile, geometry: { type: "Polygon" as const, coordinates: [[[lon, lat], [lon+s, lat], [lon+s, lat+s], [lon, lat+s], [lon, lat]]] } }; };

export function TerritoryMap({ location, path, tiles = [], runnerName = "Runner" }: { location: GeolocationPosition | null; path: Coordinate[]; tiles?: TerritoryTile[]; runnerName?: string }) {
  const mapRef = useRef<MapRef>(null);
  const longitude = location?.coords.longitude ?? 3.3792;
  const latitude = location?.coords.latitude ?? 6.5244;
  const route = {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "LineString" as const, coordinates: path.map((point) => [point.longitude, point.latitude]) },
  };

  useEffect(() => {
    if (location) mapRef.current?.easeTo({ center: [longitude, latitude], zoom: 17.2, pitch: 48, bearing: -18, duration: 900 });
  }, [latitude, location, longitude]);

  return (
    <Map
      ref={mapRef}
      initialViewState={{ longitude, latitude, zoom: 15.4, pitch: 48, bearing: -18 }}
      mapStyle={process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? "https://tiles.openfreemap.org/styles/liberty"}
    >
      {tiles.length > 0 && <Source id="territory" type="geojson" data={{ type: "FeatureCollection", features: tiles.map(tileFeature) }}><Layer {...territoryLayer} /></Source>}
      {path.length > 1 && <Source id="route" type="geojson" data={route}><Layer {...routeLayer} /><Layer {...routeCoreLayer} /></Source>}
      {location && <Marker longitude={longitude} latitude={latitude} anchor="bottom">
        <div className="player-pin" aria-label="Your current GPS location">
          <div className="player-pin__ring"><span>▲</span></div>
          <div className="player-pin__label"><b>{runnerName}</b><small>You are here · ±{Math.round(location.coords.accuracy)}m</small></div>
        </div>
      </Marker>}
    </Map>
  );
}

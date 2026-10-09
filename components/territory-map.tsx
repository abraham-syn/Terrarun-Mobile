"use client";

import { useEffect, useMemo, useRef } from "react";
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
export type TerritoryTile = { tile_id: string; owner_type: string; owner_id?: string | null; squad_id?: string | null; strength: number };
const territoryLayer: LayerProps = { id: "territory-blocks", type: "fill", paint: { "fill-color": ["match", ["get", "allegiance"], "MINE", "#7357ff", "SQUAD", "#fb7a5a", "RIVAL", "#ff6c92", "#dfe8df"], "fill-opacity": ["match", ["get", "allegiance"], "MINE", 0.72, "SQUAD", 0.62, "RIVAL", 0.46, 0.25] } };
const territoryOutlineLayer: LayerProps = { id: "territory-outlines", type: "line", paint: { "line-color": ["match", ["get", "allegiance"], "MINE", "#4930b7", "SQUAD", "#c94d36", "RIVAL", "#ce355b", "#ffffff"], "line-width": ["match", ["get", "allegiance"], "MINE", 2.4, 1], "line-opacity": 0.9 } };
const tileFeature = (tile: TerritoryTile, currentUserId?: string) => { const [lat, lon] = tile.tile_id.replace("tile_", "").split("_").map(Number); const s = .00005; const allegiance = tile.owner_id && tile.owner_id === currentUserId ? "MINE" : tile.owner_type === "SQUAD" ? "SQUAD" : tile.owner_type === "USER" ? "RIVAL" : "OPEN"; return { type: "Feature" as const, properties: { ...tile, allegiance }, geometry: { type: "Polygon" as const, coordinates: [[[lon, lat], [lon+s, lat], [lon+s, lat+s], [lon, lat+s], [lon, lat]]] } }; };

export function TerritoryMap({ location, path, tiles = [], runnerName = "Runner", currentUserId }: { location: GeolocationPosition | null; path: Coordinate[]; tiles?: TerritoryTile[]; runnerName?: string; currentUserId?: string }) {
  const mapRef = useRef<MapRef>(null);
  const longitude = location?.coords.longitude ?? 3.3792;
  const latitude = location?.coords.latitude ?? 6.5244;
  const route = {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "LineString" as const, coordinates: path.map((point) => [point.longitude, point.latitude]) },
  };
  const ownedAnchor = useMemo(() => tiles.filter((tile) => tile.owner_id === currentUserId).sort((a, b) => b.strength - a.strength)[0], [currentUserId, tiles]);
  const ownedPosition = ownedAnchor ? ownedAnchor.tile_id.replace("tile_", "").split("_").map(Number) : null;

  useEffect(() => {
    if (location) mapRef.current?.easeTo({ center: [longitude, latitude], zoom: 17.2, pitch: 48, bearing: -18, duration: 900 });
  }, [latitude, location, longitude]);

  return (
    <Map
      ref={mapRef}
      initialViewState={{ longitude, latitude, zoom: 15.4, pitch: 48, bearing: -18 }}
      mapStyle={process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? "https://tiles.openfreemap.org/styles/liberty"}
    >
      {tiles.length > 0 && <Source id="territory" type="geojson" data={{ type: "FeatureCollection", features: tiles.map((tile) => tileFeature(tile, currentUserId)) }}><Layer {...territoryLayer} /><Layer {...territoryOutlineLayer} /></Source>}
      {path.length > 1 && <Source id="route" type="geojson" data={route}><Layer {...routeLayer} /><Layer {...routeCoreLayer} /></Source>}
      {ownedPosition && <Marker longitude={ownedPosition[1]} latitude={ownedPosition[0]} anchor="bottom"><div className="territory-flag"><span>✦</span><div><small>YOUR TERRITORY</small><b>{runnerName}&apos;s violet zone</b></div></div></Marker>}
      {location && <Marker longitude={longitude} latitude={latitude} anchor="bottom">
        <div className="player-pin" aria-label="Your current GPS location">
          <div className="player-pin__ring"><span>▲</span></div>
          <div className="player-pin__label"><b>{runnerName}</b><small>You are here · ±{Math.round(location.coords.accuracy)}m</small></div>
        </div>
      </Marker>}
    </Map>
  );
}

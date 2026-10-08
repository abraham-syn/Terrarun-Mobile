"use client";

import Map, { Marker, Source, Layer } from "react-map-gl/maplibre";
import type { LayerProps } from "react-map-gl/maplibre";
import type { Coordinate } from "@/lib/distance";

const routeLayer: LayerProps = {
  id: "run-route",
  type: "line",
  paint: { "line-color": "#a78bfa", "line-width": 5, "line-opacity": 0.95 },
};

export function TerritoryMap({ location, path }: { location: GeolocationPosition | null; path: Coordinate[] }) {
  const longitude = location?.coords.longitude ?? 3.3792;
  const latitude = location?.coords.latitude ?? 6.5244;
  const route = {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "LineString" as const, coordinates: path.map((point) => [point.longitude, point.latitude]) },
  };

  return (
    <Map
      initialViewState={{ longitude, latitude, zoom: 16 }}
      mapStyle={process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? "https://tiles.openfreemap.org/styles/liberty"}
    >
      {path.length > 1 && <Source id="route" type="geojson" data={route}><Layer {...routeLayer} /></Source>}
      {location && <Marker longitude={longitude} latitude={latitude}><span className="map-runner" aria-label="Your approximate location" /></Marker>}
    </Map>
  );
}

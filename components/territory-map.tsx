"use client";

import { useEffect, useMemo, useRef } from "react";
import MapView, { Marker, Source, Layer } from "react-map-gl/maplibre";
import type { LayerProps } from "react-map-gl/maplibre";
import type { MapRef } from "react-map-gl/maplibre";
import type { Coordinate } from "@/lib/distance";
import { RunnerAvatar } from "@/components/runner-avatar";
import { runnerSprites, trailColours } from "@/lib/cosmetics";

const routeLayers = (trailSku: string): [LayerProps, LayerProps] => {
  const palette = trailColours[trailSku] ?? trailColours.trail_default;
  return [
    { id: "run-route-glow", type: "line", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": palette.glow, "line-width": 18, "line-opacity": 0.6, "line-blur": 4 } },
    { id: "run-route-core", type: "line", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": palette.core, "line-width": 6, "line-opacity": 0.98 } },
  ];
};
export type TerritoryTile = { tile_id: string; owner_type: string; owner_id?: string | null; owner_username?: string | null; squad_id?: string | null; strength: number };
export type MapRival = { id: string; username: string; latitude: number; longitude: number; strength: number; squadId?: string | null };
const territoryLayer: LayerProps = { id: "territory-blocks", type: "fill", paint: { "fill-color": ["match", ["get", "allegiance"], "MINE", "#7c3aed", "SQUAD", "#b794f4", "RIVAL", "#ff4d67", "#a9afa7"], "fill-opacity": ["match", ["get", "allegiance"], "MINE", 0.78, "SQUAD", 0.63, "RIVAL", 0.67, 0.2] } };
const territoryOutlineLayer: LayerProps = { id: "territory-outlines", type: "line", paint: { "line-color": ["match", ["get", "allegiance"], "MINE", "#4c1d95", "SQUAD", "#6d28d9", "RIVAL", "#be123c", "#71776f"], "line-width": ["match", ["get", "allegiance"], "MINE", 2.8, "SQUAD", 2.3, "RIVAL", 2.1, 1], "line-opacity": 0.92 } };
const tileFeature = (tile: TerritoryTile, currentUserId?: string, currentSquadId?: string | null) => { const [lat, lon] = tile.tile_id.replace("tile_", "").split("_").map(Number); const s = .00005; const allegiance = tile.owner_id && tile.owner_id === currentUserId ? "MINE" : tile.owner_type === "SQUAD" && currentSquadId && tile.squad_id === currentSquadId ? "SQUAD" : tile.owner_type === "NONE" ? "OPEN" : "RIVAL"; return { type: "Feature" as const, properties: { ...tile, allegiance }, geometry: { type: "Polygon" as const, coordinates: [[[lon, lat], [lon+s, lat], [lon+s, lat+s], [lon, lat+s], [lon, lat]]] } }; };

export function TerritoryMap({ location, path, tiles = [], runnerName = "Runner", currentUserId, currentSquadId, follow = false, focusSignal = 0, trailSku = "trail_default", avatarSku, onRivalSelect }: { location: GeolocationPosition | null; path: Coordinate[]; tiles?: TerritoryTile[]; runnerName?: string; currentUserId?: string; currentSquadId?: string | null; follow?: boolean; focusSignal?: number; trailSku?: string; avatarSku?: string | null; onRivalSelect?: (rival: MapRival) => void }) {
  const mapRef = useRef<MapRef>(null);
  const introStarted = useRef(false);
  const hasCentered = useRef(false);
  const userMovedMap = useRef(false);
  const lastFocusSignal = useRef(focusSignal);
  const longitude = location?.coords.longitude ?? 3.3792;
  const latitude = location?.coords.latitude ?? 6.5244;
  const route = {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "LineString" as const, coordinates: path.map((point) => [point.longitude, point.latitude]) },
  };
  const liveTrailPoint = path.length > 1 ? path.at(-1) : null;
  const [routeGlowLayer, routeCoreLayer] = useMemo(() => routeLayers(trailSku), [trailSku]);
  const ownedAnchor = useMemo(() => tiles.filter((tile) => tile.owner_id === currentUserId).sort((a, b) => b.strength - a.strength)[0], [currentUserId, tiles]);
  const ownedPosition = ownedAnchor ? ownedAnchor.tile_id.replace("tile_", "").split("_").map(Number) : null;
  const rivals = useMemo(() => {
    // `react-map-gl` exports a component named Map; use the global explicitly
    // so TypeScript never tries to instantiate the component during production
    // compilation.
    const byRunner = new globalThis.Map<string, MapRival>();
    for (const tile of tiles) {
      if (!tile.owner_id || tile.owner_id === currentUserId || (tile.owner_type === "SQUAD" && currentSquadId && tile.squad_id === currentSquadId) || tile.owner_type === "NONE") continue;
      const [latitude, longitude] = tile.tile_id.replace("tile_", "").split("_").map(Number);
      const current = byRunner.get(tile.owner_id);
      if (!current || tile.strength > current.strength) byRunner.set(tile.owner_id, { id: tile.owner_id, username: tile.owner_username || "Rival runner", latitude, longitude, strength: tile.strength, squadId: tile.squad_id });
    }
    return [...byRunner.values()].slice(0, 7);
  }, [currentSquadId, currentUserId, tiles]);

  useEffect(() => {
    const wasAskedToFocus = lastFocusSignal.current !== focusSignal;
    if (!location || (hasCentered.current && !follow && !wasAskedToFocus) || (userMovedMap.current && !wasAskedToFocus)) return;
    mapRef.current?.easeTo({ center: [longitude, latitude], zoom: 17.2, pitch: 48, bearing: -18, duration: hasCentered.current ? 650 : 1_100 });
    hasCentered.current = true;
    lastFocusSignal.current = focusSignal;
    if (wasAskedToFocus) userMovedMap.current = false;
  }, [focusSignal, follow, latitude, location, longitude]);

  const launchCinematicIntro = () => {
    if (introStarted.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const map = mapRef.current;
    if (!map) return;
    introStarted.current = true;
    map.jumpTo({ center: [longitude, latitude], zoom: 12.6, pitch: 58, bearing: -34 });
    window.setTimeout(() => map.easeTo({ center: [longitude, latitude], zoom: 15.4, pitch: 48, bearing: -18, duration: 2_200 }), 120);
  };

  return (
    <MapView
      ref={mapRef}
      initialViewState={{ longitude, latitude, zoom: 15.4, pitch: 48, bearing: -18 }}
      mapStyle={process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? "https://tiles.openfreemap.org/styles/liberty"}
      onLoad={launchCinematicIntro}
      onDragStart={() => { userMovedMap.current = true; }}
    >
      {tiles.length > 0 && <Source id="territory" type="geojson" data={{ type: "FeatureCollection", features: tiles.map((tile) => tileFeature(tile, currentUserId, currentSquadId)) }}><Layer {...territoryLayer} /><Layer {...territoryOutlineLayer} /></Source>}
      {path.length > 1 && <Source id="route" type="geojson" data={route}><Layer {...routeGlowLayer} /><Layer {...routeCoreLayer} /></Source>}
      {liveTrailPoint && <Marker longitude={liveTrailPoint.longitude} latitude={liveTrailPoint.latitude} anchor="center"><div className="trail-head" aria-label="Live trail tip"><span /></div></Marker>}
      {ownedPosition && <Marker longitude={ownedPosition[1]} latitude={ownedPosition[0]} anchor="bottom"><div className="territory-flag"><span>✦</span><div><small>YOUR TERRITORY</small><b>{runnerName}&apos;s purple blocks</b></div></div></Marker>}
      {rivals.map((rival) => <Marker key={rival.id} longitude={rival.longitude} latitude={rival.latitude} anchor="bottom"><button className="rival-pin" onClick={() => onRivalSelect?.(rival)} aria-label={`Open ${rival.username}'s territory`}><span className="rival-pin__avatar"><RunnerAvatar seed={rival.username} size={38} /></span><span className="rival-pin__name">{rival.username}</span></button></Marker>)}
      {location && <Marker longitude={longitude} latitude={latitude} anchor="bottom">
        <div className="player-pin" aria-label="Your current GPS location">
          <div className="player-pin__ring">{avatarSku && runnerSprites[avatarSku] ? <img className="player-pin__sprite" src={runnerSprites[avatarSku]} alt="" /> : <span>▲</span>}</div>
          <div className="player-pin__label"><b>{runnerName}</b><small>You are here · ±{Math.round(location.coords.accuracy)}m</small></div>
        </div>
      </Marker>}
    </MapView>
  );
}

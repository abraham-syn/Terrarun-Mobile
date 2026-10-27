"use client";

import { useEffect, useMemo, useRef } from "react";
import MapView, { Marker, Source, Layer } from "react-map-gl/maplibre";
import type { LayerProps } from "react-map-gl/maplibre";
import type { MapRef } from "react-map-gl/maplibre";
import type { Coordinate } from "@/lib/distance";
import { RunnerAvatar } from "@/components/runner-avatar";
import { runnerSprites, trailColours } from "@/lib/cosmetics";
import { tileCenter, tileRing } from "@/lib/tiles";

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
const tileFeature = (tile: TerritoryTile, currentUserId?: string, currentSquadId?: string | null) => { const coordinates = tileRing(tile.tile_id); if (coordinates.length === 0) return null; const allegiance = tile.owner_id && tile.owner_id === currentUserId ? "MINE" : tile.owner_type === "SQUAD" && currentSquadId && tile.squad_id === currentSquadId ? "SQUAD" : tile.owner_type === "NONE" ? "OPEN" : "RIVAL"; return { type: "Feature" as const, properties: { ...tile, allegiance }, geometry: { type: "Polygon" as const, coordinates: [coordinates] } }; };

type CityActivity = { id: string; latitude: number; longitude: number; title?: string; subtitle?: string; kind: "run" | "scooter" | "crew" | "drop" | "rival" };
type CityProp = { id: string; latitude: number; longitude: number; kind: "tower" | "house" | "tree" | "park" | "car"; variation: number };

const streetLife = (latitude: number, longitude: number): CityActivity[] => [
  { id: "crew", latitude: latitude + 0.00042, longitude: longitude - 0.00052, title: "RUN CREW", subtitle: "3 moving now", kind: "crew" },
  { id: "drop", latitude: latitude - 0.0004, longitude: longitude + 0.0005, title: "XP DROP", subtitle: "after a run", kind: "drop" },
  { id: "runner-east", latitude: latitude + 0.0001, longitude: longitude + 0.00072, kind: "run" },
  { id: "scooter", latitude: latitude - 0.0003, longitude: longitude - 0.0004, kind: "scooter" },
  { id: "rival-heat", latitude: latitude + 0.00072, longitude: longitude + 0.00025, title: "HEAT", subtitle: "rival blocks", kind: "rival" },
];

const cityScenery = (latitude: number, longitude: number): CityProp[] => {
  const layout: Array<[number, number, CityProp["kind"]]> = [
    [.00112, -.00105, "tower"], [.00092, -.00036, "house"], [.00078, .00032, "tree"], [.00103, .00092, "tower"],
    [.00045, -.00122, "park"], [.00042, -.00062, "tree"], [.00032, .00055, "house"], [.00046, .00113, "tree"],
    [-.00013, -.00103, "house"], [-.00004, -.0005, "tree"], [-.00016, .00054, "car"], [-.00002, .00115, "house"],
    [-.00072, -.00114, "tree"], [-.00065, -.00052, "tower"], [-.00073, .0001, "park"], [-.00063, .00079, "tree"],
    [-.00111, -.00035, "house"], [-.00102, .00037, "tree"], [-.00118, .00102, "car"], [.0001, -.0009, "car"],
  ];
  return layout.map(([latOffset, lonOffset, kind], index) => ({ id: `${kind}-${index}`, latitude: latitude + latOffset, longitude: longitude + lonOffset, kind, variation: index % 4 }));
};

const CitySprite = ({ activity }: { activity: CityActivity }) => (
  <div className={`city-activity city-activity--${activity.kind}`} aria-hidden="true">
    <span className="city-sprite"><i /><i /><i /></span>
    {activity.title && <span className="city-activity__label"><b>{activity.title}</b><small>{activity.subtitle}</small></span>}
  </div>
);

const CityPropSprite = ({ prop }: { prop: CityProp }) => (
  <div className={`city-prop city-prop--${prop.kind} city-prop--v${prop.variation}`} aria-hidden="true">
    {prop.kind === "tower" && <><i className="city-prop__roof" /><i className="city-prop__windows" /></>}
    {prop.kind === "house" && <><i className="city-prop__roof" /><i className="city-prop__door" /></>}
    {prop.kind === "tree" && <><i className="city-prop__crown" /><i className="city-prop__crown city-prop__crown--two" /></>}
    {prop.kind === "park" && <><i className="city-prop__path" /><i className="city-prop__pond" /><i className="city-prop__crown" /></>}
    {prop.kind === "car" && <><i className="city-prop__window" /><i className="city-prop__wheel city-prop__wheel--back" /><i className="city-prop__wheel" /></>}
  </div>
);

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
  const ownedPosition = ownedAnchor ? tileCenter(ownedAnchor.tile_id) : null;
  const rivals = useMemo(() => {
    // `react-map-gl` exports a component named Map; use the global explicitly
    // so TypeScript never tries to instantiate the component during production
    // compilation.
    const byRunner = new globalThis.Map<string, MapRival>();
    for (const tile of tiles) {
      if (!tile.owner_id || tile.owner_id === currentUserId || (tile.owner_type === "SQUAD" && currentSquadId && tile.squad_id === currentSquadId) || tile.owner_type === "NONE") continue;
      const centre = tileCenter(tile.tile_id);
      if (!centre) continue;
      const current = byRunner.get(tile.owner_id);
      if (!current || tile.strength > current.strength) byRunner.set(tile.owner_id, { id: tile.owner_id, username: tile.owner_username || "Rival runner", latitude: centre.latitude, longitude: centre.longitude, strength: tile.strength, squadId: tile.squad_id });
    }
    return [...byRunner.values()].slice(0, 7);
  }, [currentSquadId, currentUserId, tiles]);
  const cityActivity = useMemo(() => streetLife(latitude, longitude), [latitude, longitude]);
  const scenery = useMemo(() => cityScenery(latitude, longitude), [latitude, longitude]);

  const configureCityScene = () => {
    const map = mapRef.current?.getMap();
    if (!map || map.getLayer("terrarun-3d-buildings")) return;
    const vectorSource = Object.entries(map.getStyle().sources).find(([, source]) => source.type === "vector")?.[0];
    if (!vectorSource) return;
    try {
      map.addLayer({
        id: "terrarun-3d-buildings",
        type: "fill-extrusion",
        source: vectorSource,
        "source-layer": "building",
        minzoom: 13,
        paint: {
          "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], ["get", "height"], 0], 0, "#d8d5cb", 18, "#b8c6c1", 55, "#8877be"],
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], ["get", "height"], 5],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], ["get", "min_height"], 0],
          "fill-extrusion-opacity": 0.82,
        },
      });
    } catch {
      // Styles without an OpenMapTiles building layer still get the animated city-life markers.
    }
  };

  useEffect(() => {
    const wasAskedToFocus = lastFocusSignal.current !== focusSignal;
    if (!location || (hasCentered.current && !follow && !wasAskedToFocus) || (userMovedMap.current && !wasAskedToFocus)) return;
    mapRef.current?.easeTo({ center: [longitude, latitude], zoom: 17.2, pitch: 56, bearing: -24, duration: hasCentered.current ? 650 : 1_100 });
    hasCentered.current = true;
    lastFocusSignal.current = focusSignal;
    if (wasAskedToFocus) userMovedMap.current = false;
  }, [focusSignal, follow, latitude, location, longitude]);

  const launchCinematicIntro = () => {
    if (introStarted.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const map = mapRef.current;
    if (!map) return;
    introStarted.current = true;
    map.jumpTo({ center: [longitude, latitude], zoom: 12.6, pitch: 61, bearing: -38 });
    window.setTimeout(() => map.easeTo({ center: [longitude, latitude], zoom: 15.7, pitch: 56, bearing: -24, duration: 2_200 }), 120);
  };

  return (
    <MapView
      ref={mapRef}
      initialViewState={{ longitude, latitude, zoom: 15.7, pitch: 56, bearing: -24 }}
      mapStyle={process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? "https://tiles.openfreemap.org/styles/liberty"}
      onLoad={() => { configureCityScene(); launchCinematicIntro(); }}
      onDragStart={() => { userMovedMap.current = true; }}
    >
      {scenery.map((prop) => <Marker key={prop.id} longitude={prop.longitude} latitude={prop.latitude} anchor="bottom" rotationAlignment="map"><CityPropSprite prop={prop} /></Marker>)}
      {cityActivity.map((activity) => <Marker key={activity.id} longitude={activity.longitude} latitude={activity.latitude} anchor="bottom" rotationAlignment="map"><CitySprite activity={activity} /></Marker>)}
      {tiles.length > 0 && <Source id="territory" type="geojson" data={{ type: "FeatureCollection", features: tiles.flatMap((tile) => { const feature = tileFeature(tile, currentUserId, currentSquadId); return feature ? [feature] : []; }) }}><Layer {...territoryLayer} /><Layer {...territoryOutlineLayer} /></Source>}
      {path.length > 1 && <Source id="route" type="geojson" data={route}><Layer {...routeGlowLayer} /><Layer {...routeCoreLayer} /></Source>}
      {liveTrailPoint && <Marker longitude={liveTrailPoint.longitude} latitude={liveTrailPoint.latitude} anchor="center"><div className="trail-head" aria-label="Live trail tip"><span /></div></Marker>}
      {ownedPosition && <Marker longitude={ownedPosition.longitude} latitude={ownedPosition.latitude} anchor="bottom"><div className="territory-flag"><span>✦</span><div><small>YOUR TERRITORY</small><b>{runnerName}&apos;s purple blocks</b></div></div></Marker>}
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

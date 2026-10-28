"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import MapView, { Layer, Marker, Source } from "react-map-gl/maplibre";
import type { LayerProps, MapRef } from "react-map-gl/maplibre";
import { RunnerAvatar } from "@/components/runner-avatar";
import { applyToonCity } from "@/lib/city-style";
import { runnerSprites, trailColours } from "@/lib/cosmetics";
import type { Coordinate } from "@/lib/distance";
import { tileCenter, tileRing } from "@/lib/tiles";
import {
  advanceActor,
  cityBlocks,
  dayPhase,
  hexSurface,
  phasePalette,
  qualityTier,
  streetLife,
  tierBudget,
  wrapStreetActor,
  type Allegiance,
  type CityProp,
  type DayPhase,
  type QualityTier,
  type StreetActor,
} from "@/lib/world";

const tierRank: Record<QualityTier, number> = { lite: 0, full: 1, cinematic: 2 };

const routeLayers = (trailSku: string): [LayerProps, LayerProps] => {
  const palette = trailColours[trailSku] ?? trailColours.trail_default;
  return [
    { id: "run-route-glow", type: "line", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": palette.glow, "line-width": 18, "line-opacity": 0.6, "line-blur": 4 } },
    { id: "run-route-core", type: "line", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": palette.core, "line-width": 6, "line-opacity": 0.98 } },
  ];
};

export type TerritoryTile = { tile_id: string; owner_type: string; owner_id?: string | null; owner_username?: string | null; squad_id?: string | null; strength: number };
export type MapRival = { id: string; username: string; latitude: number; longitude: number; strength: number; squadId?: string | null };

const allegianceOf = (tile: TerritoryTile, currentUserId?: string, currentSquadId?: string | null): Allegiance => {
  if (tile.owner_id && tile.owner_id === currentUserId) return "MINE";
  if (tile.owner_type === "SQUAD" && currentSquadId && tile.squad_id === currentSquadId) return "SQUAD";
  if (tile.owner_type === "NONE") return "OPEN";
  return "RIVAL";
};

// Blocks are drawn as slabs whose height is the strength the server reports;
// a fading block visibly sinks back into the street.
const territoryGlow: LayerProps = {
  id: "territory-glow",
  type: "line",
  layout: { "line-cap": "round", "line-join": "round" },
  paint: {
    "line-color": ["match", ["get", "allegiance"], "MINE", "#c4b5fd", "SQUAD", "#ddd6fe", "RIVAL", "#ff8fa3", "#c8cec4"],
    "line-width": ["match", ["get", "allegiance"], "MINE", 13, "SQUAD", 9, "RIVAL", 11, 4],
    "line-opacity": 0.3,
    "line-blur": 8,
  },
};

const territorySlabs: LayerProps = {
  id: "territory-slabs",
  type: "fill-extrusion",
  paint: {
    "fill-extrusion-color": ["match", ["get", "allegiance"], "MINE", "#7c3aed", "SQUAD", "#b794f4", "RIVAL", "#ff4d67", "#b9bfb6"],
    "fill-extrusion-height": ["get", "elevation"],
    "fill-extrusion-base": 0,
    "fill-extrusion-opacity": 0.9,
    "fill-extrusion-vertical-gradient": true,
  },
};

const territoryOutlines: LayerProps = {
  id: "territory-outlines",
  type: "line",
  layout: { "line-join": "round" },
  paint: {
    "line-color": ["match", ["get", "allegiance"], "MINE", "#ede9fe", "SQUAD", "#f5f3ff", "RIVAL", "#ffd0d8", "#8b918a"],
    "line-width": ["match", ["get", "allegiance"], "MINE", 1.9, "SQUAD", 1.5, "RIVAL", 1.7, 0.8],
    "line-opacity": 0.85,
  },
};

const tileFeature = (tile: TerritoryTile, currentUserId?: string, currentSquadId?: string | null) => {
  const coordinates = tileRing(tile.tile_id);
  if (coordinates.length === 0) return null;
  const allegiance = allegianceOf(tile, currentUserId, currentSquadId);
  return {
    type: "Feature" as const,
    properties: { ...tile, allegiance, elevation: hexSurface(tile.strength, allegiance).height },
    geometry: { type: "Polygon" as const, coordinates: [coordinates] },
  };
};

const CityPropSprite = ({ prop }: { prop: CityProp }) => (
  <div className={`city-prop city-prop--${prop.kind} city-prop--v${prop.variation}`} aria-hidden="true">
    {prop.kind === "tower" && <><i className="city-prop__roof" /><i className="city-prop__windows" /></>}
    {prop.kind === "house" && <><i className="city-prop__roof" /><i className="city-prop__door" /></>}
    {prop.kind === "tree" && <><i className="city-prop__crown" /><i className="city-prop__crown city-prop__crown--two" /></>}
    {prop.kind === "park" && <><i className="city-prop__path" /><i className="city-prop__pond" /><i className="city-prop__crown" /></>}
    {prop.kind === "kiosk" && <><i className="city-prop__awning" /><i className="city-prop__counter" />{prop.variation === 0 && <span className="city-prop__sign">SUYA SPOT</span>}</>}
    {prop.kind === "umbrella" && <><i className="city-prop__canopy" /><i className="city-prop__stall" />{prop.variation === 0 && <span className="city-prop__sign">COLD WATER</span>}</>}
  </div>
);

const StreetActorSprite = ({ actor }: { actor: StreetActor }) => (
  <div className={`street-actor street-actor--${actor.kind}`}>
    <span className="street-actor__glow" aria-hidden="true" />
    <span
      className="street-actor__body"
      aria-hidden="true"
      style={actor.kind === "runner" ? undefined : { transform: `rotate(${actor.bearing - 90}deg)` }}
    />
  </div>
);

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function TerritoryMap({ location, path, tiles = [], runnerName = "Runner", currentUserId, currentSquadId, follow = false, focusSignal = 0, trailSku = "trail_default", avatarSku, onRivalSelect }: { location: GeolocationPosition | null; path: Coordinate[]; tiles?: TerritoryTile[]; runnerName?: string; currentUserId?: string; currentSquadId?: string | null; follow?: boolean; focusSignal?: number; trailSku?: string; avatarSku?: string | null; onRivalSelect?: (rival: MapRival) => void }) {
  const mapRef = useRef<MapRef>(null);
  const introStarted = useRef(false);
  const hasCentered = useRef(false);
  const userMovedMap = useRef(false);
  const lastFocusSignal = useRef(focusSignal);
  const centerRef = useRef({ latitude: 6.5244, longitude: 3.3792 });
  const signalsRef = useRef<{ deviceMemory?: number; hardwareConcurrency?: number }>({});
  const anchorKey = useRef("");
  const seeded = useRef(false);
  const phaseRef = useRef<DayPhase>("day");

  const longitude = location?.coords.longitude ?? 3.3792;
  const latitude = location?.coords.latitude ?? 6.5244;

  const [quality, setQuality] = useState<QualityTier>("full");
  const [phase, setPhase] = useState<DayPhase>("day");
  const [anchor, setAnchor] = useState({ latitude, longitude });
  const [actors, setActors] = useState<StreetActor[]>([]);

  const budget = tierBudget[quality];
  const palette = phasePalette[phase];

  const route = {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "LineString" as const, coordinates: path.map((point) => [point.longitude, point.latitude]) },
  };
  const liveTrailPoint = path.length > 1 ? path.at(-1) : null;
  const [routeGlowLayer, routeCoreLayer] = useMemo(() => routeLayers(trailSku), [trailSku]);

  const territoryData = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: tiles.flatMap((tile) => {
        const feature = tileFeature(tile, currentUserId, currentSquadId);
        return feature ? [feature] : [];
      }),
    }),
    [currentSquadId, currentUserId, tiles],
  );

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

  const scenery = useMemo(() => cityBlocks(anchor, { radius: 190, limit: budget.props }), [anchor, budget.props]);
  const visibleActors = actors.slice(0, budget.actors);

  const surface = () => {
    const map = mapRef.current?.getMap();
    if (!map) return null;
    try {
      type MapInstance = ReturnType<MapRef["getMap"]>;
      type Sky = Parameters<MapInstance["setSky"]>[0];
      return {
        getStyle: () => map.getStyle(),
        setPaintProperty: (layerId: string, name: string, value: string) => map.setPaintProperty(layerId, name, value),
        setSky: (sky: Record<string, unknown>) => map.setSky(sky as Sky),
      };
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const withMemory = navigator as Navigator & { deviceMemory?: number };
    signalsRef.current = { deviceMemory: withMemory.deviceMemory, hardwareConcurrency: navigator.hardwareConcurrency };
    setQuality(qualityTier(signalsRef.current));
    setPhase(dayPhase(new Date(), 1));
    const timer = window.setInterval(() => setPhase(dayPhase(new Date(), 1)), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    phaseRef.current = phase;
    const map = surface();
    if (!map) return;
    applyToonCity(map, phase);
  }, [phase]);

  useEffect(() => {
    centerRef.current = { latitude, longitude };
    const key = `${Math.round(latitude * 2000)}:${Math.round(longitude * 2000)}`;
    if (key === anchorKey.current) return;
    anchorKey.current = key;
    setAnchor({ latitude, longitude });
  }, [latitude, longitude]);

  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    setActors(streetLife({ latitude, longitude }, { seed: 11, count: tierBudget.cinematic.actors, radius: 150 }));
  }, [latitude, longitude]);

  useEffect(() => {
    if (reducedMotion()) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setActors((current) => current.map((actor) => wrapStreetActor(advanceActor(actor, 0.25), centerRef.current, 150)));
    }, 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (reducedMotion()) return;
    let frame = 0;
    let last = 0;
    const pulse = (time: number) => {
      frame = window.requestAnimationFrame(pulse);
      if (document.hidden || time - last < 90) return;
      last = time;
      const map = mapRef.current?.getMap();
      if (!map) return;
      try {
        if (map.getLayer("territory-glow")) map.setPaintProperty("territory-glow", "line-opacity", 0.22 + Math.sin(time / 620) * 0.1);
      } catch {
        // The style may still be loading; the next frame tries again.
      }
    };
    frame = window.requestAnimationFrame(pulse);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const probeFrameRate = () => {
    if (reducedMotion()) return;
    let frames = 0;
    const start = performance.now();
    const step = (time: number) => {
      frames += 1;
      if (time - start < 2_500) {
        window.requestAnimationFrame(step);
        return;
      }
      const fps = (frames / (time - start)) * 1000;
      setQuality((current) => {
        const measured = qualityTier({ ...signalsRef.current, fps });
        return tierRank[measured] < tierRank[current] ? measured : current;
      });
    };
    window.requestAnimationFrame(step);
  };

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
        minzoom: 14,
        paint: {
          "fill-extrusion-color": [
            "interpolate",
            ["linear"],
            ["coalesce", ["get", "render_height"], ["get", "height"], 0],
            0, "#f2e6d2",
            18, "#e3d2b8",
            55, "#cdb79b",
          ],
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], ["get", "height"], 5],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], ["get", "min_height"], 0],
          "fill-extrusion-opacity": 0.78,
        },
      });
    } catch {
      // Styles without an OpenMapTiles building layer still get the living street.
    }
  };

  useEffect(() => {
    const wasAskedToFocus = lastFocusSignal.current !== focusSignal;
    if (!location || (hasCentered.current && !follow && !wasAskedToFocus) || (userMovedMap.current && !wasAskedToFocus)) return;
    mapRef.current?.easeTo({ center: [longitude, latitude], zoom: 17.2, pitch: 58, bearing: -26, duration: hasCentered.current ? 650 : 1_100 });
    hasCentered.current = true;
    lastFocusSignal.current = focusSignal;
    if (wasAskedToFocus) userMovedMap.current = false;
  }, [focusSignal, follow, latitude, location, longitude]);

  const launchCinematicIntro = () => {
    if (introStarted.current || reducedMotion()) return;
    const map = mapRef.current;
    if (!map) return;
    introStarted.current = true;
    map.jumpTo({ center: [longitude, latitude], zoom: 12.4, pitch: 62, bearing: -42 });
    window.setTimeout(() => map.easeTo({ center: [longitude, latitude], zoom: 15.8, pitch: 58, bearing: -26, duration: 2_300 }), 140);
  };

  return (
    <>
      <MapView
        ref={mapRef}
        initialViewState={{ longitude, latitude, zoom: 15.8, pitch: 58, bearing: -26 }}
        mapStyle={process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? "https://tiles.openfreemap.org/styles/liberty"}
        maxPitch={70}
        maxZoom={18.5}
        onLoad={() => {
          configureCityScene();
          launchCinematicIntro();
          probeFrameRate();
          const map = surface();
          if (map) applyToonCity(map, phaseRef.current);
        }}
        onDragStart={() => { userMovedMap.current = true; }}
      >
        {scenery.map((prop) => <Marker key={prop.id} longitude={prop.longitude} latitude={prop.latitude} anchor="bottom" rotationAlignment="map" pitchAlignment="viewport"><CityPropSprite prop={prop} /></Marker>)}
        {visibleActors.map((actor) => (
          <Marker
            key={actor.id}
            longitude={actor.longitude}
            latitude={actor.latitude}
            anchor="bottom"
            rotationAlignment="map"
            pitchAlignment={actor.kind === "runner" ? "viewport" : "map"}
          >
            <StreetActorSprite actor={actor} />
          </Marker>
        ))}
        {tiles.length > 0 && (
          <Source id="territory" type="geojson" data={territoryData}>
            <Layer {...territoryGlow} />
            <Layer {...territorySlabs} />
            <Layer {...territoryOutlines} />
          </Source>
        )}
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
      <div className="map-tod" data-phase={phase} style={{ opacity: palette.darkness }} aria-hidden="true" />
    </>
  );
}

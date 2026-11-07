"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import MapView, { Layer, Marker, Source } from "react-map-gl/maplibre";
import type { LayerProps, MapRef } from "react-map-gl/maplibre";
import { Flag, Navigation } from "lucide-react";
import { RunnerAvatar } from "@/components/runner-avatar";
import { usePerformanceBudget } from "@/hooks/use-performance-budget";
import { applyToonCity } from "@/lib/city-style";
import { runnerSprites, trailColours } from "@/lib/cosmetics";
import type { Coordinate } from "@/lib/distance";
import { aroundPoint, type GridCell } from "@/lib/grid";
import { tileCenter, tileRing } from "@/lib/tiles";
import { dayPhase, hexSurface, phasePalette, type Allegiance, type DayPhase } from "@/lib/world";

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

// The unclaimed board. Drawn first and faintly, so territory always sits on top
// of a hex grid instead of floating over a plain street map. Cells this runner
// has never crossed carry a dark veil; cells already charted are lit paper.
const boardFill: LayerProps = {
  id: "board-fill",
  type: "fill",
  filter: ["==", ["get", "charted"], 1],
  paint: {
    "fill-color": "#f4eeff",
    "fill-opacity": ["match", ["get", "ring"], 0, 0.2, 1, 0.14, 2, 0.1, 3, 0.07, 0.05],
  },
};

const boardFog: LayerProps = {
  id: "board-fog",
  type: "fill",
  filter: ["==", ["get", "charted"], 0],
  paint: {
    "fill-color": "#241d33",
    "fill-opacity": ["match", ["get", "ring"], 0, 0.2, 1, 0.17, 2, 0.14, 3, 0.11, 0.09],
  },
};

const boardLines: LayerProps = {
  id: "board-lines",
  type: "line",
  paint: {
    "line-color": "#5a4f63",
    "line-width": ["match", ["get", "ring"], 0, 1.6, 1, 1.1, 0.7],
    "line-opacity": 0.14,
    "line-dasharray": [3, 2],
  },
};

const boardChartedLines: LayerProps = {
  id: "board-charted-lines",
  type: "line",
  filter: ["==", ["get", "charted"], 1],
  paint: {
    "line-color": "#7c3aed",
    "line-width": ["match", ["get", "ring"], 0, 1.8, 1, 1.2, 0.8],
    "line-opacity": 0.3,
  },
};

// Opacity is driven frame by frame when ground changes hands.
const claimFlash: LayerProps = {
  id: "claim-flash",
  type: "fill-extrusion",
  paint: {
    "fill-extrusion-color": "#fffbd1",
    "fill-extrusion-height": ["get", "elevation"],
    "fill-extrusion-base": 0,
    "fill-extrusion-opacity": 0,
  },
};

// Blocks are drawn as slabs whose height is the strength the server reports;
// a fading block visibly sinks back into the street.
const territoryGlow: LayerProps = {  id: "territory-glow",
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

const tileFeature = (tile: TerritoryTile, currentUserId?: string, currentSquadId?: string | null, extruded = true) => {
  const coordinates = tileRing(tile.tile_id);
  if (coordinates.length === 0) return null;
  const allegiance = allegianceOf(tile, currentUserId, currentSquadId);
  return {
    type: "Feature" as const,
    properties: { ...tile, allegiance, elevation: extruded ? hexSurface(tile.strength, allegiance).height : 0 },
    geometry: { type: "Polygon" as const, coordinates: [coordinates] },
  };
};

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The camera lands where a runner can read the street, not where they have to
// zoom in by hand to find it. It is also the map's ceiling, so the descent and
// the pinch limit cannot drift apart.
const STREET_LEVEL_ZOOM = 18.5;
const INTRO_LIFT_ZOOM = 13.6;

export function TerritoryMap({ location, path, tiles = [], charted, runnerName = "Runner", currentUserId, currentSquadId, follow = false, focusSignal = 0, trailSku = "trail_default", avatarSku, onRivalSelect }: { location: GeolocationPosition | null; path: Coordinate[]; tiles?: TerritoryTile[]; charted?: string[] | null; runnerName?: string; currentUserId?: string; currentSquadId?: string | null; follow?: boolean; focusSignal?: number; trailSku?: string; avatarSku?: string | null; onRivalSelect?: (rival: MapRival) => void }) {
  const mapRef = useRef<MapRef>(null);
  const introStarted = useRef(false);
  const hasCentered = useRef(false);
  const userMovedMap = useRef(false);
  const lastFocusSignal = useRef(focusSignal);
  const phaseRef = useRef<DayPhase>("day");
  const { rings, budget } = usePerformanceBudget();

  const longitude = location?.coords.longitude ?? 3.3792;
  const latitude = location?.coords.latitude ?? 6.5244;

  const [phase, setPhase] = useState<DayPhase>("day");
  const [flash, setFlash] = useState<Array<NonNullable<ReturnType<typeof tileFeature>>>>([]);
  const seenTiles = useRef<Set<string> | null>(null);
  const palette = phasePalette[phase];

  const route = {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "LineString" as const, coordinates: path.map((point) => [point.longitude, point.latitude]) },
  };
  const liveTrailPoint = path.length > 1 ? path.at(-1) : null;
  const [routeGlowLayer, routeCoreLayer] = useMemo(() => routeLayers(trailSku), [trailSku]);

  // The patch only has to move once the runner has crossed most of a block;
  // requantising keeps the grid from re-shuffling on every GPS tick.
  const boardLatitude = Math.round(latitude * 1000) / 1000;
  const boardLongitude = Math.round(longitude * 1000) / 1000;
  const patch: GridCell[] = useMemo(
    () => aroundPoint({ latitude: boardLatitude, longitude: boardLongitude }, rings),
    [boardLatitude, boardLongitude, rings],
  );

  const claimed = useMemo(() => new Set(tiles.map((tile) => tile.tile_id)), [tiles]);  // No exploration payload yet (signed out, first frame) means no fog at all —
  // the board stays the neutral hex grid it has always been.
  const chartedSet = useMemo(() => (charted ? new Set(charted) : null), [charted]);
  const boardData = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: patch.flatMap((cell) => {
        if (claimed.has(cell.id)) return [];
        const coordinates = tileRing(cell.id);
        if (coordinates.length === 0) return [];
        const explored = chartedSet ? (chartedSet.has(cell.id) ? 1 : 0) : 1;
        return [{ type: "Feature" as const, properties: { ring: cell.ring, charted: explored }, geometry: { type: "Polygon" as const, coordinates: [coordinates] } }];
      }),
    }),
    [chartedSet, claimed, patch],
  );

  const territoryData = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: tiles.flatMap((tile) => {
        const feature = tileFeature(tile, currentUserId, currentSquadId, budget.effects);
        return feature ? [feature] : [];
      }),
    }),
    [budget.effects, currentSquadId, currentUserId, tiles],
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
    return [...byRunner.values()].slice(0, budget.rivalCards);
  }, [budget.rivalCards, currentSquadId, currentUserId, tiles]);

  const surface = () => {
    const map = mapRef.current?.getMap();
    if (!map) return null;
    try {
      type MapInstance = ReturnType<MapRef["getMap"]>;
      type Sky = Parameters<MapInstance["setSky"]>[0];
      return {
        getStyle: () => map.getStyle(),
        setPaintProperty: (layerId: string, name: string, value: string | number) => map.setPaintProperty(layerId, name, value),
        setSky: (sky: Record<string, unknown>) => map.setSky(sky as Sky),
      };
    } catch {
      return null;
    }
  };

  useEffect(() => {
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
    const ids = new Set(tiles.map((tile) => tile.tile_id));
    const previous = seenTiles.current;
    seenTiles.current = ids;
    // First paint is not a capture, and neither is a poll that came back empty
    // and refilled; only ground that actually changed hands should flash.
    if (!previous || previous.size === 0 || reducedMotion() || !budget.effects) return;
    const gained = tiles.filter((tile) => !previous.has(tile.tile_id));
    if (gained.length === 0) return;
    const features = gained.flatMap((tile) => {
      const feature = tileFeature(tile, currentUserId, currentSquadId);
      return feature ? [feature] : [];
    });
    if (features.length === 0) return;

    setFlash(features);
    const started = performance.now();
    let frame = 0;
    const burn = (time: number) => {
      const progress = Math.min(1, (time - started) / 1_000);
      try {
        const map = mapRef.current?.getMap();
        if (map?.getLayer("claim-flash")) map.setPaintProperty("claim-flash", "fill-extrusion-opacity", 0.85 * (1 - progress));
      } catch {
        // The layer mounts a frame after the state update; the next frame catches it.
      }
      if (progress < 1) {
        frame = window.requestAnimationFrame(burn);
        return;
      }
      setFlash([]);
      try {
        mapRef.current?.getMap().setPaintProperty("claim-flash", "fill-extrusion-opacity", 0);
      } catch {
        // Source already gone.
      }
    };
    frame = window.requestAnimationFrame(burn);
    return () => window.cancelAnimationFrame(frame);
  }, [budget.effects, currentSquadId, currentUserId, tiles]);

  useEffect(() => {
    if (reducedMotion() || !budget.effects) return;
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
  }, [budget.effects]);

  useEffect(() => {
    const wasAskedToFocus = lastFocusSignal.current !== focusSignal;
    if (!location || (hasCentered.current && !follow && !wasAskedToFocus) || (userMovedMap.current && !wasAskedToFocus)) return;
    mapRef.current?.easeTo({ center: [longitude, latitude], zoom: STREET_LEVEL_ZOOM, pitch: 50, bearing: -20, duration: hasCentered.current ? 650 : 1_100 });
    hasCentered.current = true;
    lastFocusSignal.current = focusSignal;
    if (wasAskedToFocus) userMovedMap.current = false;
  }, [focusSignal, follow, latitude, location, longitude]);

  const launchCinematicIntro = () => {
    if (introStarted.current || reducedMotion()) return;
    const map = mapRef.current;
    if (!map) return;
    introStarted.current = true;
    map.jumpTo({ center: [longitude, latitude], zoom: INTRO_LIFT_ZOOM, pitch: 54, bearing: -34 });
    window.setTimeout(() => map.easeTo({ center: [longitude, latitude], zoom: STREET_LEVEL_ZOOM, pitch: 50, bearing: -20, duration: 1_900 }), 140);
  };

  return (
    <>
      <MapView
        ref={mapRef}
        initialViewState={{ longitude, latitude, zoom: STREET_LEVEL_ZOOM, pitch: 50, bearing: -20 }}
        mapStyle={process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? "https://tiles.openfreemap.org/styles/liberty"}
        maxPitch={70}
        maxZoom={STREET_LEVEL_ZOOM}
        onLoad={() => {
          launchCinematicIntro();
          const map = surface();
          if (map) applyToonCity(map, phaseRef.current);
        }}
        onDragStart={() => { userMovedMap.current = true; }}
      >
        <Source id="board" type="geojson" data={boardData}>
          <Layer {...boardFog} />
          <Layer {...boardFill} />
          <Layer {...boardLines} />
          <Layer {...boardChartedLines} />
        </Source>
        {tiles.length > 0 && (
          <Source id="territory" type="geojson" data={territoryData}>
            <Layer {...territoryGlow} />
            <Layer {...territorySlabs} />
            <Layer {...territoryOutlines} />
          </Source>
        )}
        {flash.length > 0 && (
          <Source id="claim-flash" type="geojson" data={{ type: "FeatureCollection" as const, features: flash }}>
            <Layer {...claimFlash} />
          </Source>
        )}
        {path.length > 1 && <Source id="route" type="geojson" data={route}><Layer {...routeGlowLayer} /><Layer {...routeCoreLayer} /></Source>}
        {liveTrailPoint && <Marker longitude={liveTrailPoint.longitude} latitude={liveTrailPoint.latitude} anchor="center"><div className="trail-head" aria-label="Live trail tip"><span /></div></Marker>}
        {ownedPosition && <Marker longitude={ownedPosition.longitude} latitude={ownedPosition.latitude} anchor="bottom"><div className="territory-flag"><span><Flag size={14} strokeWidth={2.4} /></span><div><small>YOUR TERRITORY</small><b>{runnerName}&apos;s purple blocks</b></div></div></Marker>}
        {rivals.map((rival) => <Marker key={rival.id} longitude={rival.longitude} latitude={rival.latitude} anchor="bottom"><button className="rival-pin" onClick={() => onRivalSelect?.(rival)} aria-label={`Open ${rival.username}'s territory`}><span className="rival-pin__avatar"><RunnerAvatar seed={rival.username} size={38} /></span><span className="rival-pin__name">{rival.username}</span></button></Marker>)}
        {location && <Marker longitude={longitude} latitude={latitude} anchor="bottom">
          <div className="player-pin" aria-label="Your current GPS location">
            <div className="player-pin__ring">{avatarSku && runnerSprites[avatarSku] ? <img className="player-pin__sprite" src={runnerSprites[avatarSku]} alt="" /> : <Navigation size={19} strokeWidth={2.4} />}</div>
            <div className="player-pin__label"><b>{runnerName}</b><small>You are here · ±{Math.round(location.coords.accuracy)}m</small></div>
          </div>
        </Marker>}
      </MapView>
      <div className="map-tod" data-phase={phase} style={{ opacity: palette.darkness }} aria-hidden="true" />
    </>
  );
}

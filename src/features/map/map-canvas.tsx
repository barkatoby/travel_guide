"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type {
  FilterSpecification,
  GeoJSONSource,
  Map as MapLibreMap,
} from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { boundsOf, type Bounds } from "@/domain/geo";
import { useOnline } from "@/features/offline/use-sync-status";
import type { Coordinates } from "@/domain/places";
import { tileLoader } from "@/services/maps/offline/protocol";
import { offlineStore } from "@/services/maps/offline/store";
import { OFFLINE_PROTOCOL } from "@/services/maps/offline/style";
import { loadStyle, mapProvider } from "@/services/maps/provider";
import {
  CATEGORY_COLORS,
  FALLBACK_COLOR,
  lineParts,
  type Line,
  type Located,
} from "./map-data";
import { RadarControl } from "./radar-control";

interface Props {
  places: Located[];
  lines: Line[];
  selectedId: string | null;
  position: Coordinates | null;
  /** Ändert sich der Schlüssel, passt die Karte den Ausschnitt neu an. */
  fitKey: string;
  onSelect: (id: string) => void;
  onCenter: (center: Coordinates) => void;
  onBounds?: (bounds: Bounds) => void;
  /** Höhe, wo die Karte nicht die ganze Ansicht trägt. */
  heightClass?: string;
}

const point = (c: Coordinates, properties: GeoJSON.GeoJsonProperties = {}) =>
  ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [c.lng, c.lat] },
    properties,
  }) satisfies GeoJSON.Feature;

const collection = (features: GeoJSON.Feature[]) =>
  ({
    type: "FeatureCollection",
    features,
  }) satisfies GeoJSON.FeatureCollection;

const EMPTY = collection([]);

const FERRY_COLOR = "#e8590c";

/** Zeichnet Orte, Linien und Standort. Kennt nur den Adapter, nicht den Anbieter. */
export function MapCanvas(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  // Erst gesetzt, wenn die eigenen Ebenen liegen.
  const [loaded, setLoaded] = useState<MapLibreMap | null>(null);
  const ready = loaded !== null;
  const [failed, setFailed] = useState(false);
  const online = useOnline();
  const callbacks = useRef(props);
  useEffect(() => {
    callbacks.current = props;
  });

  useEffect(() => {
    let cancelled = false;
    let instance: MapLibreMap | undefined;
    (async () => {
      const maplibre = await import("maplibre-gl");
      if (cancelled || !container.current) return;
      const { style, blank } = await loadStyle();
      if (cancelled || !container.current) return;
      setFailed(blank);
      maplibre.setWorkerUrl(mapProvider.workerUrl);
      maplibre.addProtocol(OFFLINE_PROTOCOL, tileLoader(offlineStore()));
      instance = new maplibre.Map({
        container: container.current,
        style,
        center: [10, 30],
        zoom: 1,
        attributionControl: { compact: false },
      });
      instance.addControl(new maplibre.NavigationControl(), "top-right");
      instance.addControl(new maplibre.ScaleControl(), "bottom-left");
      instance.on("load", () => {
        if (cancelled || !instance) return;
        addLayers(instance);
        instance.on("click", "places", (event) => {
          const id = event.features?.[0]?.properties.id;
          if (typeof id === "string") callbacks.current.onSelect(id);
        });
        instance.on("click", "clusters", async (event) => {
          const feature = event.features?.[0];
          if (!feature || feature.geometry.type !== "Point") return;
          const source = instance!.getSource<GeoJSONSource>("places")!;
          const zoom = await source.getClusterExpansionZoom(
            feature.properties.cluster_id,
          );
          instance!.easeTo({
            center: feature.geometry.coordinates as [number, number],
            zoom,
          });
        });
        for (const layer of ["places", "clusters"]) {
          instance.on("mouseenter", layer, () => {
            instance!.getCanvas().style.cursor = "pointer";
          });
          instance.on("mouseleave", layer, () => {
            instance!.getCanvas().style.cursor = "";
          });
        }
        const report = () => {
          const { lat, lng } = instance!.getCenter().wrap();
          callbacks.current.onCenter({ lat, lng });
          const view = instance!.getBounds();
          callbacks.current.onBounds?.([
            view.getWest(),
            view.getSouth(),
            view.getEast(),
            view.getNorth(),
          ]);
        };
        instance.on("moveend", report);
        report();
        map.current = instance;
        setLoaded(instance);
      });
    })().catch(() => setFailed(true));

    return () => {
      cancelled = true;
      instance?.remove();
      map.current = null;
      setLoaded(null);
    };
    // Netz weg oder zurück: Karte mit dem passenden Stil neu aufbauen.
  }, [online]);

  const { places, lines, selectedId, position, fitKey } = props;

  useEffect(() => {
    const current = map.current;
    if (!ready || !current) return;
    const set = (id: string, data: GeoJSON.FeatureCollection) =>
      current.getSource<GeoJSONSource>(id)?.setData(data);
    set(
      "places",
      collection(
        places.map((p) =>
          point(p.coordinates, {
            id: p.id,
            color: CATEGORY_COLORS[p.categoryKey ?? ""] ?? FALLBACK_COLOR,
          }),
        ),
      ),
    );
    set(
      "lines",
      collection(
        lines.flatMap(lineParts).map((part) => ({
          type: "Feature",
          geometry: {
            type: "LineString",
            coordinates: part.path.map((c) => [c.lng, c.lat]),
          },
          properties: { layer: part.style },
        })),
      ),
    );
    const selected = places.find((p) => p.id === selectedId);
    set(
      "selected",
      selected ? collection([point(selected.coordinates)]) : EMPTY,
    );
    set("position", position ? collection([point(position)]) : EMPTY);
  }, [ready, places, lines, selectedId, position]);

  // Neuer Ausschnitt nur bei anderer Reise oder neuem Standort.
  useEffect(() => {
    if (!ready) return;
    const { places, lines, position } = callbacks.current;
    const bounds = boundsOf(
      position
        ? [position]
        : [
            ...places.map((p) => p.coordinates),
            ...lines.flatMap((l) => l.path),
          ],
    );
    if (bounds) {
      map.current?.fitBounds(bounds, {
        padding: 48,
        maxZoom: 11,
        duration: 0,
      });
    }
  }, [ready, fitKey]);

  // Zum gewählten Ort fahren. Beim Schließen bleibt der Ausschnitt stehen.
  useEffect(() => {
    if (!ready || !selectedId) return;
    const selected = callbacks.current.places.find((p) => p.id === selectedId);
    const current = map.current;
    if (!selected || !current) return;
    current.jumpTo({
      center: [selected.coordinates.lng, selected.coordinates.lat],
      zoom: Math.max(current.getZoom(), 13),
    });
  }, [ready, selectedId]);

  return (
    <div className="relative">
      <div
        ref={container}
        role="region"
        aria-label="Karte"
        data-ready={ready}
        data-places={places.length}
        data-lines={lines.length}
        className={`overflow-hidden rounded-xl border bg-muted ${props.heightClass ?? "h-[55dvh] min-h-80 lg:h-[75dvh]"}`}
      />
      {failed && (
        <p
          role="alert"
          className="absolute inset-x-3 top-3 rounded-lg border-l-4 border-signal bg-card p-3 text-sm"
        >
          Die Kartendarstellung lässt sich nicht laden. Die Orte stehen weiter
          in der Liste.
        </p>
      )}
      {lines.some((l) => l.layer === "transfer" || l.ferries?.length) && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span
            aria-hidden
            className="w-8 border-t-4 border-dashed"
            style={{ borderColor: FERRY_COLOR }}
          />
          Fähre oder Überfahrt
        </p>
      )}
      <RadarControl map={loaded} />
    </div>
  );
}

function addLayers(map: MapLibreMap) {
  map.addSource("lines", { type: "geojson", data: EMPTY });
  map.addSource("places", {
    type: "geojson",
    data: EMPTY,
    // Bündelt dichte Punkte, damit auch Tausende Orte bedienbar bleiben.
    cluster: true,
    clusterRadius: 40,
    clusterMaxZoom: 12,
  });
  map.addSource("selected", { type: "geojson", data: EMPTY });
  map.addSource("position", { type: "geojson", data: EMPTY });

  // Linienarten unterscheiden sich in Farbe und Strichmuster.
  const lineStyles: [string, string, number[] | null][] = [
    ["days", "#1d5a5e", [2, 2]],
    ["planned", "#1f5fa8", null],
    ["alternative", "#7a3e8e", [4, 2]],
    ["actual", "#c0392b", null],
  ];
  for (const [layer, color, dash] of lineStyles) {
    map.addLayer({
      id: `line-${layer}`,
      type: "line",
      source: "lines",
      filter: ["==", ["get", "layer"], layer],
      layout: { "line-join": "round" },
      paint: {
        "line-color": color,
        "line-width": 3,
        ...(dash && { "line-dasharray": dash }),
      },
    });
  }
  // Fähren: orange gestrichelt auf hellem Rand, über den Straßenlinien.
  const ferry: FilterSpecification = ["==", ["get", "layer"], "ferry"];
  map.addLayer({
    id: "line-ferry-casing",
    type: "line",
    source: "lines",
    filter: ferry,
    paint: { "line-color": "#ffffff", "line-width": 7 },
  });
  map.addLayer({
    id: "line-ferry",
    type: "line",
    source: "lines",
    filter: ferry,
    paint: {
      "line-color": FERRY_COLOR,
      "line-width": 4,
      "line-dasharray": [1.5, 1],
    },
  });
  map.addLayer({
    id: "clusters",
    type: "circle",
    source: "places",
    filter: ["has", "point_count"],
    paint: {
      "circle-color": "#172b31",
      "circle-radius": ["step", ["get", "point_count"], 16, 20, 20, 100, 26],
      "circle-stroke-width": 2,
      "circle-stroke-color": "#ffffff",
    },
  });
  // Ohne Schriftarten im Stil lassen sich keine Zahlen setzen.
  if (map.getStyle().glyphs) {
    map.addLayer({
      id: "cluster-count",
      type: "symbol",
      source: "places",
      filter: ["has", "point_count"],
      layout: {
        "text-field": ["get", "point_count_abbreviated"],
        "text-font": [mapProvider.labelFont],
        "text-size": 13,
      },
      paint: { "text-color": "#ffffff" },
    });
  }
  map.addLayer({
    id: "selected",
    type: "circle",
    source: "selected",
    paint: {
      "circle-radius": 15,
      "circle-color": "#e2a62b",
      "circle-opacity": 0.6,
    },
  });
  map.addLayer({
    id: "places",
    type: "circle",
    source: "places",
    filter: ["!", ["has", "point_count"]],
    paint: {
      "circle-radius": 8,
      "circle-color": ["get", "color"],
      "circle-stroke-width": 2,
      "circle-stroke-color": "#ffffff",
    },
  });
  map.addLayer({
    id: "position",
    type: "circle",
    source: "position",
    paint: {
      "circle-radius": 7,
      "circle-color": "#2b7fff",
      "circle-stroke-width": 3,
      "circle-stroke-color": "#ffffff",
    },
  });
}

"use client";

import type { Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useState } from "react";
import { Checkbox } from "@/components/field";
import {
  fetchRadar,
  RADAR_ATTRIBUTION,
  RADAR_MAX_ZOOM,
  RADAR_TILE_SIZE,
  type RadarFrame,
} from "@/services/weather/radar";

const ID = "radar";
const time = new Intl.DateTimeFormat("de-DE", { timeStyle: "short" });

/** Schaltet das Regenradar unter die eigenen Linien und Orte. */
export function RadarControl({ map }: { map: MapLibreMap | null }) {
  const [on, setOn] = useState(false);
  const [frames, setFrames] = useState<RadarFrame[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const index = chosen ?? frames.length - 1;
  const frame = on ? frames[index] : undefined;

  useEffect(() => {
    if (!on) return;
    let current = true;
    fetchRadar().then(
      (list) => {
        if (!current) return;
        setFrames(list);
        setChosen(null);
        setFailed(list.length === 0);
      },
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [on]);

  const tiles = frame?.tiles;
  useEffect(() => {
    if (!map || !tiles) return;
    map.addSource(ID, {
      type: "raster",
      tiles: [tiles],
      tileSize: RADAR_TILE_SIZE,
      maxzoom: RADAR_MAX_ZOOM,
      attribution: RADAR_ATTRIBUTION,
    });
    const above = map.getStyle().layers.find((l) => l.id.startsWith("line-"));
    map.addLayer(
      { id: ID, type: "raster", source: ID, paint: { "raster-opacity": 0.7 } },
      above?.id,
    );
    return () => {
      // Beim Verlassen der Seite ist die Karte schon abgebaut.
      if (!map.style) return;
      if (map.getLayer(ID)) map.removeLayer(ID);
      if (map.getSource(ID)) map.removeSource(ID);
    };
  }, [map, tiles]);

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <Checkbox
        label="Regenradar"
        checked={on}
        onChange={() => {
          setOn(!on);
          setFailed(false);
          setFrames([]);
        }}
      />
      {on && frames.length > 0 && frame && (
        <>
          <input
            type="range"
            aria-label="Zeitpunkt des Regenradars"
            aria-valuetext={`${time.format(new Date(frame.time))} Uhr`}
            min={0}
            max={frames.length - 1}
            value={index}
            onChange={(e) => setChosen(Number(e.target.value))}
            className="h-11 min-w-32 flex-1 accent-primary"
          />
          <p className="text-sm">
            Gemessen um {time.format(new Date(frame.time))} Uhr
          </p>
        </>
      )}
      {on && failed && (
        <p role="alert" className="text-sm text-destructive">
          Das Regenradar lässt sich gerade nicht laden.
        </p>
      )}
    </div>
  );
}

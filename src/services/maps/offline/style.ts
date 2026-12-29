import { layers, namedFlavor } from "@protomaps/basemaps";
import type { LayerSpecification, StyleSpecification } from "maplibre-gl";

/**
 * Kartenstil ohne jede Adresse ins Internet. Drei Quellen über denselben
 * Speicher: MapLibre vergrößert die gröbere, wo die feinere nichts hat. So
 * bleibt außerhalb des feinen Streifens nie eine leere Fläche.
 */

export const OFFLINE_PROTOCOL = "offline";

const SOURCES = {
  base: { minzoom: 0, maxzoom: 10 },
  mid: { minzoom: 11, maxzoom: 11 },
  detail: { minzoom: 12, maxzoom: 14 },
};

export function offlineStyle(origin: string): StyleSpecification {
  const perSource = Object.entries(SOURCES).map(([source, zoom]) =>
    layers(source, namedFlavor("light"), { lang: "de" })
      .filter((layer) => layer.type !== "background")
      .map(
        (layer) =>
          ({
            ...layer,
            id: `${source}-${layer.id}`,
            minzoom: Math.max(
              zoom.minzoom,
              "minzoom" in layer ? (layer.minzoom ?? 0) : 0,
            ),
          }) as LayerSpecification,
      ),
  );
  // Erst alle Flächen und Linien von grob nach fein, dann die Beschriftungen.
  const shapes = perSource.flatMap((all) =>
    all.filter((l) => l.type !== "symbol"),
  );
  const labels = perSource.flatMap((all) =>
    all.filter((l) => l.type === "symbol"),
  );
  return {
    version: 8,
    glyphs: `${origin}/basemap/fonts/{fontstack}/{range}.pbf`,
    sprite: `${origin}/basemap/sprites/light`,
    sources: Object.fromEntries(
      Object.entries(SOURCES).map(([name, zoom]) => [
        name,
        {
          type: "vector",
          tiles: [`${OFFLINE_PROTOCOL}://tiles/{z}/{x}/{y}`],
          ...zoom,
          attribution:
            '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://protomaps.com">Protomaps</a>',
        },
      ]),
    ),
    layers: [
      {
        id: "background",
        type: "background",
        paint: { "background-color": "#dde5e3" },
      },
      ...shapes,
      ...labels,
    ],
  };
}

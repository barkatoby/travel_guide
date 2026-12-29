/**
 * Einzige Stelle, die den Kartenanbieter kennt (docs/KARTEN.md). Ein anderer
 * MapLibre-Stil wird über NEXT_PUBLIC_MAP_STYLE_URL gesetzt; die Offline-
 * Pakete aus Auftrag 4 kommen als zweiter Anbieter dazu.
 */
export interface MapProvider {
  styleUrl: string;
  /** Schrift, die der Stil für eigene Beschriftungen mitbringt. */
  labelFont: string;
  /** Pfad des MapLibre-Workers, von der App selbst ausgeliefert. */
  workerUrl: string;
}

export const mapProvider: MapProvider = {
  styleUrl:
    process.env.NEXT_PUBLIC_MAP_STYLE_URL ||
    "https://tiles.openfreemap.org/styles/liberty",
  labelFont: "Noto Sans Regular",
  workerUrl: "/maplibre/maplibre-gl-worker.mjs",
};

/** Leerer Grund, damit Orte und Linien auch ohne Kartenbild erscheinen. */
const BLANK_STYLE = {
  version: 8 as const,
  sources: {},
  layers: [
    {
      id: "background",
      type: "background" as const,
      paint: { "background-color": "#dde5e3" },
    },
  ],
};

/** Lädt den Stil des Anbieters, sonst den leeren. */
export async function loadStyle() {
  try {
    const response = await fetch(mapProvider.styleUrl, {
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error(String(response.status));
    return { style: await response.json(), blank: false };
  } catch {
    return { style: BLANK_STYLE, blank: true };
  }
}

import { offlineStore } from "./offline/store";
import { offlineStyle } from "./offline/style";

/**
 * Einzige Stelle, die den Kartenanbieter kennt (docs/KARTEN.md). Ein anderer
 * MapLibre-Stil wird über NEXT_PUBLIC_MAP_STYLE_URL gesetzt. Ohne Netz zeigt
 * die Karte die auf dem Gerät gespeicherten Kacheln (ADR 0010).
 */
export interface MapProvider {
  styleUrl: string;
  /** Schrift, die der Stil für eigene Beschriftungen mitbringt. */
  labelFont: string;
  /** Pfad des MapLibre-Workers, von der App selbst ausgeliefert. */
  workerUrl: string;
  /** Weltkarte als PMTiles-Datei, aus der Offline-Karten geladen werden. */
  archiveUrl: string;
}

export const mapProvider: MapProvider = {
  styleUrl:
    process.env.NEXT_PUBLIC_MAP_STYLE_URL ||
    "https://tiles.openfreemap.org/styles/liberty",
  labelFont: "Noto Sans Regular",
  workerUrl: "/maplibre/maplibre-gl-worker.mjs",
  archiveUrl:
    process.env.NEXT_PUBLIC_MAP_ARCHIVE_URL ||
    "https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/protomaps/openstreetmap/v4.pmtiles",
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

/** Lädt den Stil des Anbieters, ohne Netz den der gespeicherten Karten. */
export async function loadStyle() {
  try {
    if (!navigator.onLine) throw new Error("offline");
    const response = await fetch(mapProvider.styleUrl, {
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error(String(response.status));
    return { style: await response.json(), blank: false };
  } catch {
    if (
      (
        await offlineStore()
          .maps()
          .catch(() => [])
      ).length > 0
    ) {
      return { style: offlineStyle(location.origin), blank: false };
    }
    return { style: BLANK_STYLE, blank: true };
  }
}

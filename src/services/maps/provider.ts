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

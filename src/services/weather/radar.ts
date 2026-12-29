/**
 * Regenradar von RainViewer (docs/adr/0008): nur die letzten zwei Stunden,
 * höchstens Zoomstufe 7, frei für private Nutzung mit Nennung.
 */
import { z } from "zod";

const INDEX = "https://api.rainviewer.com/public/weather-maps.json";

export const RADAR_MAX_ZOOM = 7;
export const RADAR_TILE_SIZE = 512;
export const RADAR_ATTRIBUTION =
  '<a href="https://www.rainviewer.com/">Regenradar von RainViewer</a>';

const index = z.object({
  host: z.url({ protocol: /^https$/ }),
  radar: z.object({
    past: z.array(z.object({ time: z.number(), path: z.string() })),
  }),
});

export interface RadarFrame {
  /** Zeitpunkt der Messung. */
  time: string;
  /** Kachelvorlage für MapLibre. */
  tiles: string;
}

export function parseRadar(body: unknown): RadarFrame[] {
  const { host, radar } = index.parse(body);
  return radar.past.map(({ time, path }) => ({
    time: new Date(time * 1000).toISOString(),
    // Farbschema 2 (Universal Blue), geglättet, mit Schnee.
    tiles: `${host}${path}/${RADAR_TILE_SIZE}/{z}/{x}/{y}/2/1_1.png`,
  }));
}

/** Älteste Aufnahme zuerst. */
export async function fetchRadar(): Promise<RadarFrame[]> {
  const response = await fetch(INDEX, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Regenradar: ${response.status}`);
  return parseRadar(await response.json());
}

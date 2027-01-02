/** Rechnungen zum Nachmessen von Freistehplätzen (scripts/measure-spots.mjs). */
import { formatDistance } from "./geo";
import type { Coordinates } from "./places";

const GRID = 7;
const STEP_M = 5;
const WINDOW = 3;
export const RING_RADII_M = [25, 50, 100, 200, 300];
const WATER = ["Havflate", "Innsjø", "InnsjøRegulert", "Elv"];
const MAX_SUMMARY = 1500;
const PREFIX = "Gemessen";

const shift = (at: Coordinates, eastM: number, northM: number) => ({
  lat: at.lat + northM / 111_195,
  lng: at.lng + eastM / (111_195 * Math.cos((at.lat * Math.PI) / 180)),
});

/** Zeilenweise von Südwest, 30 × 30 m um den Punkt. */
export function gridPoints(at: Coordinates): Coordinates[] {
  const half = ((GRID - 1) / 2) * STEP_M;
  return Array.from({ length: GRID * GRID }, (_, i) =>
    shift(at, (i % GRID) * STEP_M - half, Math.floor(i / GRID) * STEP_M - half),
  );
}

/** Steigung der flachsten 10 × 10 m (Ausgleichsebene). */
export function flattestSlopeDeg(heights: (number | null)[]): number | null {
  let best: number | null = null;
  const offsets = [-1, 0, 1];
  for (let row = 0; row <= GRID - WINDOW; row++) {
    for (let col = 0; col <= GRID - WINDOW; col++) {
      let east = 0;
      let north = 0;
      let complete = true;
      for (const dy of offsets) {
        for (const dx of offsets) {
          const z = heights[(row + 1 + dy) * GRID + col + 1 + dx];
          if (z === null || z === undefined) complete = false;
          else {
            east += dx * z;
            north += dy * z;
          }
        }
      }
      if (!complete) continue;
      // Bei 3 × 3 Punkten ist die Summe der quadrierten Abstände je Achse 6.
      const gradient = Math.hypot(east, north) / (6 * STEP_M);
      const deg = (Math.atan(gradient) * 180) / Math.PI;
      if (best === null || deg < best) best = deg;
    }
  }
  return best;
}

export function slopeVerdict(deg: number) {
  return deg <= 5 ? "gut" : deg <= 8 ? "mit Keilen" : "zu schräg";
}

/** Acht Richtungen je Ring. */
export function ringPoints(at: Coordinates) {
  return RING_RADII_M.flatMap((radiusM) =>
    Array.from({ length: 8 }, (_, i) => {
      const angle = (i * Math.PI) / 4;
      return {
        radiusM,
        at: shift(at, radiusM * Math.sin(angle), radiusM * Math.cos(angle)),
      };
    }),
  );
}

export function nearestWaterM(
  samples: { radiusM: number; terrain: string | null }[],
): number | null {
  const wet = samples.filter((s) => WATER.includes(s.terrain ?? ""));
  return wet.length ? Math.min(...wet.map((s) => s.radiusM)) : null;
}

/** `undefined` heißt nicht gemessen, `null` nichts gefunden. */
export interface Measurement {
  buildingM?: number | null;
  way?: { distanceM: number; type: string; surface: string } | null;
  mainRoadM?: number | null;
  terrain?: string | null;
  slopeDeg?: number | null;
  waterM?: number | null;
}

function part<T>(
  value: T | null | undefined,
  name: string,
  none: string,
  found: (value: T) => string,
) {
  if (value === undefined) return `${name} nicht gemessen`;
  return value === null ? none : found(value);
}

export function measuredLine(m: Measurement, date: string): string {
  const parts = [
    part(
      m.buildingM,
      "Gebäude",
      "kein Gebäude im Umkreis von 500 m erfasst",
      (d) => `nächstes Gebäude ${formatDistance(d)}`,
    ),
    part(
      m.way,
      "befahrbarer Weg",
      "kein befahrbarer Weg in der Nähe erfasst",
      (w) =>
        `befahrbarer Weg ${formatDistance(w.distanceM)} (${[w.type, w.surface].filter(Boolean).join(", ")})`,
    ),
    part(
      m.mainRoadM,
      "größere Straße",
      "keine größere Straße im Umkreis von 2 km",
      (d) => `größere Straße ${formatDistance(d)}`,
    ),
    ...(m.terrain ? [`Gelände ${m.terrain}`] : []),
    part(
      m.slopeDeg,
      "Neigung",
      "Neigung nicht gemessen",
      (d) => `Neigung ${Math.round(d)}° (${slopeVerdict(d)})`,
    ),
    part(
      m.waterM,
      "Wasser",
      "kein Wasser im Umkreis von 300 m",
      (d) => `Wasser innerhalb von ${d} m`,
    ),
  ];
  const norway = m.slopeDeg !== undefined || m.waterM !== undefined;
  return `${PREFIX} (${date}): ${parts.join("; ")}. Quellen: OpenStreetMap${norway ? ", Kartverket" : ""}.`;
}

/** Setzt die Zeile vor „Stand:“; `null`, wenn sie nicht mehr passt. */
export function withMeasurement(summary: string, line: string): string | null {
  const lines = summary.split("\n").filter((l) => !l.startsWith(PREFIX));
  const stand = lines.findIndex((l) => l.startsWith("Stand:"));
  lines.splice(stand < 0 ? lines.length : stand, 0, line);
  const result = lines.join("\n");
  return result.length <= MAX_SUMMARY ? result : null;
}

import { distanceMeters, pathLength, type Bounds } from "./geo";
import type { Coordinates } from "./places";

/**
 * Welche Kartenkacheln eine Offline-Karte braucht (Web-Mercator, XYZ).
 * Reine Geometrie, ohne Kartenbibliothek.
 */

export const ROUTE_COVERAGE = {
  coarse: { radiusKm: 100, minZoom: 0, maxZoom: 11 },
  fine: { radiusKm: 10, minZoom: 12, maxZoom: 14 },
};
export const AREA_COVERAGE = {
  coarse: { radiusKm: 600, minZoom: 0, maxZoom: 10 },
  fine: { radiusKm: 10, minZoom: 11, maxZoom: 14 },
};
export const REGION_MAX_ZOOM = 11;
/** Mehr Kacheln hat kein sinnvoller Ausschnitt. */
export const REGION_TILE_LIMIT = 100_000;
/** Ab dieser Luftlinie lässt sich eine Etappe abwählen (Flug, Fähre). */
export const JUMP_METERS = 300_000;
export const PROMPT_DAYS = 14;
export const PROMPT_MIN_BYTES = 1_000_000;
export const AREA_REFRESH_METERS = 100_000;

const X_FACTOR = 2 ** 14;
const Z_FACTOR = 2 ** 28;
const MERCATOR_LIMIT = 85.0511;
const KM_PER_DEGREE = 111.195;

/** Eine Kachel als Zahl; reicht bis Zoom 14. */
export const tileKey = (z: number, x: number, y: number) =>
  z * Z_FACTOR + x * X_FACTOR + y;

export function tileOfKey(key: number): [z: number, x: number, y: number] {
  const z = Math.floor(key / Z_FACTOR);
  const rest = key - z * Z_FACTOR;
  return [z, Math.floor(rest / X_FACTOR), rest % X_FACTOR];
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const wrapLng = (lng: number) => ((((lng + 180) % 360) + 360) % 360) - 180;
const xOf = (lng: number, n: number) => Math.floor(((lng + 180) / 360) * n);
const yOf = (lat: number, n: number) => {
  const rad = (clamp(lat, -MERCATOR_LIMIT, MERCATOR_LIMIT) * Math.PI) / 180;
  const y = (1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2;
  return clamp(Math.floor(y * n), 0, n - 1);
};
const latOfRow = (y: number, n: number) =>
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;

/** Punkte entlang des Weges, höchstens `stepKm` auseinander. */
function densify(path: Coordinates[], stepKm: number): Coordinates[] {
  const points = path.slice(0, 1);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const count = Math.ceil(distanceMeters(a, b) / (stepKm * 1000)) || 1;
    const dLng = wrapLng(b.lng - a.lng);
    for (let step = 1; step <= count; step++) {
      points.push({
        lat: a.lat + ((b.lat - a.lat) * step) / count,
        lng: wrapLng(a.lng + (dLng * step) / count),
      });
    }
  }
  return points;
}

/** Alle Kacheln, die näher als `radiusKm` am Weg liegen. */
export function tilesAround(
  path: Coordinates[],
  { radiusKm, minZoom, maxZoom }: (typeof ROUTE_COVERAGE)["coarse"],
  into = new Set<number>(),
): Set<number> {
  const points = densify(path, radiusKm / 4);
  const dLat = radiusKm / KM_PER_DEGREE;
  for (let z = minZoom; z <= maxZoom; z++) {
    const n = 2 ** z;
    const width = 360 / n;
    for (const point of points) {
      const widest = Math.min(MERCATOR_LIMIT, Math.abs(point.lat) + dLat);
      const dLng = dLat / Math.cos((widest * Math.PI) / 180);
      const first = dLng >= 180 ? 0 : xOf(point.lng - dLng, n);
      const last = dLng >= 180 ? n - 1 : xOf(point.lng + dLng, n);
      const top = yOf(point.lat + dLat, n);
      const bottom = yOf(point.lat - dLat, n);
      for (let column = first; column <= last; column++) {
        const x = ((column % n) + n) % n;
        // Abstand zur nächsten Stelle der Kachel.
        const center = -180 + (x + 0.5) * width;
        const offset = wrapLng(point.lng - center);
        const lng = center + clamp(offset, -width / 2, width / 2);
        for (let y = top; y <= bottom; y++) {
          const key = tileKey(z, x, y);
          if (into.has(key)) continue;
          const lat = clamp(point.lat, latOfRow(y + 1, n), latOfRow(y, n));
          if (distanceMeters(point, { lat, lng }) <= radiusKm * 1000) {
            into.add(key);
          }
        }
      }
    }
  }
  return into;
}

export interface Station {
  id: string;
  name: string;
  coordinates: Coordinates | null;
}

export interface Leg {
  key: string;
  fromName: string;
  toName: string;
  path: Coordinates[];
  meters: number;
  /** Lange Etappe ohne gespeicherte Route, abwählbar. */
  jump: boolean;
}

/**
 * Die geplante Route: die Stationen in ihrer Reihenfolge, auch über Tage
 * hinweg, dazu gespeicherte geplante Strecken. Wo eine Straßenroute berechnet
 * ist, entfällt die gerade Verbindung.
 */
export function tripLegs(
  stations: Station[],
  routes: Coordinates[][],
  /** Berechnete Straßenrouten: Was sie abdecken, braucht keine Gerade. */
  computed: Coordinates[][] = [],
): Leg[] {
  const located = stations.filter(
    (s, i): s is Station & { coordinates: Coordinates } =>
      !!s.coordinates && s.id !== stations[i - 1]?.id,
  );
  const saved = [...routes, ...computed].filter((path) => path.length > 0);
  const roads = computed.map((path) => densify(path, 1));
  const onRoad = (from: Coordinates, to: Coordinates) =>
    roads.some((road) =>
      [from, to].every((point) =>
        road.some((p) => distanceMeters(p, point) <= 2000),
      ),
    );
  const near = (path: Coordinates[], point: Coordinates) =>
    densify(path, 10).some((p) => distanceMeters(p, point) <= 25_000);
  const legs: Leg[] = saved.map((path, i) => ({
    key: `route:${i}`,
    fromName: "",
    toName: "",
    path,
    meters: pathLength(path),
    jump: false,
  }));
  const pairs = located.length === 1 ? [[located[0], located[0]]] : [];
  for (let i = 1; i < located.length; i++) {
    pairs.push([located[i - 1], located[i]]);
  }
  for (const [from, to] of pairs) {
    if (onRoad(from.coordinates, to.coordinates)) continue;
    const path = [from.coordinates, to.coordinates];
    const meters = pathLength(path);
    legs.push({
      // Hin- und Rückweg gemeinsam abwählbar.
      key: [from.id, to.id].sort().join("~"),
      fromName: from.name,
      toName: to.name,
      path,
      meters,
      jump:
        meters > JUMP_METERS &&
        !saved.some(
          (route) =>
            near(route, from.coordinates) && near(route, to.coordinates),
        ),
    });
  }
  return legs;
}

export function routeTiles(legs: Leg[], skipped: string[] = []): Set<number> {
  const tiles = new Set<number>();
  for (const leg of legs) {
    const paths =
      leg.jump && skipped.includes(leg.key)
        ? leg.path.map((p) => [p])
        : [leg.path];
    for (const path of paths) {
      tilesAround(path, ROUTE_COVERAGE.coarse, tiles);
      tilesAround(path, ROUTE_COVERAGE.fine, tiles);
    }
  }
  return tiles;
}

export function areaTiles(center: Coordinates): Set<number> {
  const tiles = tilesAround([center], AREA_COVERAGE.coarse);
  return tilesAround([center], AREA_COVERAGE.fine, tiles);
}

/** Ausschnitt in grober Stufe; `null`, wenn er zu groß ist. */
export function regionTiles([
  west,
  south,
  east,
  north,
]: Bounds): Set<number> | null {
  const tiles = new Set<number>();
  // Die Karte liefert über die Datumsgrenze hinaus Längen jenseits von 180.
  const span = east >= west ? east - west : east - west + 360;
  for (let z = 0; z <= REGION_MAX_ZOOM; z++) {
    const n = 2 ** z;
    const first = span >= 360 ? 0 : xOf(wrapLng(west), n);
    const last =
      span >= 360 ? n - 1 : xOf(wrapLng(west) + Math.min(span, 360), n);
    const top = yOf(north, n);
    const bottom = yOf(south, n);
    const count = (last - first + 1) * (bottom - top + 1);
    if (tiles.size + count > REGION_TILE_LIMIT) return null;
    for (let column = first; column <= last; column++) {
      for (let y = top; y <= bottom; y++) {
        tiles.add(tileKey(z, column % n, y));
      }
    }
  }
  return tiles;
}

export interface Dismissal {
  day: string;
  signature: string;
}

/** Fragt die App von sich aus nach der Karte einer Reise? */
export function shouldPrompt(input: {
  today: string;
  firstDay: string;
  lastDay: string;
  bytes: number;
  signature: string;
  dismissed: Dismissal | null;
}): boolean {
  const { today, firstDay, lastDay, bytes, signature, dismissed } = input;
  const days = (Date.parse(firstDay) - Date.parse(today)) / 86_400_000;
  return (
    lastDay >= today &&
    days <= PROMPT_DAYS &&
    bytes >= PROMPT_MIN_BYTES &&
    !(dismissed?.day === today && dismissed.signature === signature)
  );
}

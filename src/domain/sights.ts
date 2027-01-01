/** Sehenswürdigkeiten entlang einer Tagesstrecke. */
import { findSame } from "./discovery";
import { distanceMeters, pathLength } from "./geo";
import type { Coordinates } from "./places";
import { samplePath } from "./scenery";

export const SIGHT_KINDS = {
  sight: "Sehenswürdigkeit",
  nature: "Natur",
  waterfall: "Wasserfall",
  viewpoint: "Aussicht",
} as const;
export type SightKind = keyof typeof SIGHT_KINDS;

export interface FoundSight {
  name: string;
  kind: SightKind;
  coordinates: Coordinates;
  address: string;
  countryCode: string | null;
  website: string;
  openingHours: string | null;
  sourceUrl: string | null;
  /** Kennung wie „Q37387“. */
  wikidata: string | null;
  /** Sprache und Titel wie „no:Låtefossen“. */
  wikipedia: string | null;
}

export interface SavedSight {
  id: string;
  name: string;
  kind: SightKind;
  coordinates: Coordinates | null;
  sourceUrls: string[];
  dayId: string | null;
}

export interface Sight {
  key: string;
  name: string;
  kind: SightKind;
  coordinates: Coordinates | null;
  /** Gesetzt, wenn der Ort schon in der Reise steht. */
  placeId: string | null;
  dayId: string | null;
  wikidata: string | null;
  wikipedia: string | null;
  /** Luftlinie zur Strecke und deren nächster Punkt. */
  distanceM: number | null;
  nearest: Coordinates | null;
  found: FoundSight | null;
}

export function distanceToPath(
  point: Coordinates,
  path: Coordinates[],
): { distanceM: number; nearest: Coordinates } | null {
  if (path.length === 0) return null;
  // Auf kurzen Stücken genügt eine ebene Rechnung um den gesuchten Punkt.
  const scale = Math.cos((point.lat * Math.PI) / 180);
  let best = { distanceM: Infinity, nearest: path[0] };
  for (let i = 0; i < path.length; i++) {
    const a = path[i];
    const b = path[i + 1] ?? a;
    const dx = (b.lng - a.lng) * scale;
    const dy = b.lat - a.lat;
    const length = dx * dx + dy * dy;
    const along = (point.lng - a.lng) * scale * dx + (point.lat - a.lat) * dy;
    const t = length ? Math.max(0, Math.min(1, along / length)) : 0;
    const nearest = {
      lat: a.lat + (b.lat - a.lat) * t,
      lng: a.lng + (b.lng - a.lng) * t,
    };
    const distanceM = distanceMeters(point, nearest);
    if (distanceM < best.distanceM) best = { distanceM, nearest };
  }
  return best;
}

export const MAX_CIRCLES = 30;
const RADIUS_M = 10_000;
const STEP_M = 15_000;

/** Kreise, die die Strecke abdecken; lange Strecken bekommen größere. */
export function searchCircles(path: Coordinates[]) {
  const step = Math.max(STEP_M, pathLength(path) / (MAX_CIRCLES - 2));
  return {
    centers: samplePath(path, step).slice(0, MAX_CIRCLES),
    radiusM: Math.round((RADIUS_M * step) / STEP_M),
  };
}

export function dedupeSights(hits: FoundSight[]): FoundSight[] {
  const kept: FoundSight[] = [];
  const seen = new Set<string>();
  for (const hit of hits) {
    const ids = [hit.wikidata, hit.sourceUrl].filter((id) => id !== null);
    if (ids.some((id) => seen.has(id))) continue;
    if (findSame(hit, kept)) continue;
    ids.forEach((id) => seen.add(id));
    kept.push(hit);
  }
  return kept;
}

const WIKIDATA_URL = "https://www.wikidata.org/wiki/";
export const wikidataUrl = (id: string) => `${WIKIDATA_URL}${id}`;

export interface SightFilter {
  kind?: SightKind | "";
  withinM?: number | null;
  /** Blendet Funde ohne Eintrag aus, außer Wasserfällen und Aussichten. */
  notableOnly?: boolean;
}

/**
 * In OpenStreetMap heißt auch jede alte Almhütte „Sehenswürdigkeit“. Wasserfälle
 * und Aussichten lohnen meist auch ohne Wikidata- oder Wikipedia-Eintrag.
 */
const isNotable = (s: Pick<Sight, "kind" | "wikidata" | "wikipedia">) =>
  !!(s.wikidata || s.wikipedia) ||
  s.kind === "waterfall" ||
  s.kind === "viewpoint";

/** Gespeicherte Ziele und neue Funde, die nächsten an der Strecke zuerst. */
export function sightList(
  saved: SavedSight[],
  found: FoundSight[],
  path: Coordinates[],
  filter: SightFilter,
): Sight[] {
  const matched = new Set<FoundSight>();
  const measure = (coordinates: Coordinates | null) =>
    (coordinates && distanceToPath(coordinates, path)) || {
      distanceM: null,
      nearest: null,
    };
  const own: Sight[] = saved.map((place) => {
    const candidates = found.map((f) => ({
      ...f,
      sourceUrls: f.sourceUrl ? [f.sourceUrl] : [],
      hit: f,
    }));
    const hit = findSame(place, candidates)?.hit ?? null;
    if (hit) matched.add(hit);
    const stored = place.sourceUrls.find((u) => u.startsWith(WIKIDATA_URL));
    return {
      key: place.id,
      name: place.name,
      // Der Fund kennt die Art genauer als die Kategorie des Ortes.
      kind: hit?.kind ?? place.kind,
      coordinates: place.coordinates,
      placeId: place.id,
      dayId: place.dayId,
      wikidata: stored?.slice(WIKIDATA_URL.length) ?? hit?.wikidata ?? null,
      wikipedia: hit?.wikipedia ?? null,
      ...measure(place.coordinates),
      found: null,
    };
  });
  const fresh: Sight[] = found
    .filter((f) => !matched.has(f))
    .map((f) => ({
      key: f.sourceUrl ?? `${f.name}|${f.coordinates.lat},${f.coordinates.lng}`,
      name: f.name,
      kind: f.kind,
      coordinates: f.coordinates,
      placeId: null,
      dayId: null,
      wikidata: f.wikidata,
      wikipedia: f.wikipedia,
      ...measure(f.coordinates),
      found: f,
    }))
    .filter(
      (s) =>
        (!filter.kind || s.kind === filter.kind) &&
        (!filter.notableOnly || isNotable(s)) &&
        (!filter.withinM ||
          (s.distanceM !== null && s.distanceM <= filter.withinM)),
    );
  return [...own, ...fresh].sort(
    (a, b) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity),
  );
}

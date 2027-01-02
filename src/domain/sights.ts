/** Sehenswürdigkeiten entlang einer Tagesstrecke. */
import { findSame } from "./discovery";
import { distanceMeters, pathLength } from "./geo";
import type { Coordinates } from "./places";
import { samplePath } from "./scenery";
import { ACTIVITY_KINDS } from "./travel-modules";

/** Arten, die die Suche findet. */
export type SightKind = "sight" | "nature" | "waterfall" | "viewpoint";

export const CATEGORIES = {
  sight: "Sehenswert",
  wild: "Freistehen",
  hiking: "Wandern",
  water: "Kajak & Wasser",
  riding: "Reiten",
  wildlife: "Tiere",
  other: "Sonstiges",
} as const;
export type Category = keyof typeof CATEGORIES;

const KINDS = {
  sight: ["Sehenswürdigkeit", "sight"],
  nature: ["Natur", "sight"],
  waterfall: ["Wasserfall", "sight"],
  viewpoint: ["Aussicht", "sight"],
  hiking: [ACTIVITY_KINDS.hiking, "hiking"],
  mountaineering: [ACTIVITY_KINDS.mountaineering, "hiking"],
  kayak: [ACTIVITY_KINDS.kayak, "water"],
  rafting: [ACTIVITY_KINDS.rafting, "water"],
  canyoning: [ACTIVITY_KINDS.canyoning, "water"],
  riding: [ACTIVITY_KINDS.riding, "riding"],
  whale_watching: [ACTIVITY_KINDS.whale_watching, "wildlife"],
  wildlife: [ACTIVITY_KINDS.nature, "wildlife"],
  cycling: [ACTIVITY_KINDS.cycling, "other"],
  fishing: [ACTIVITY_KINDS.fishing, "other"],
  activity: ["Aktivität", "other"],
  wild: ["Freistehplatz", "wild"],
} as const satisfies Record<string, readonly [string, Category]>;
export type Kind = keyof typeof KINDS;

export const kindLabel = (kind: Kind) => KINDS[kind][0];
export const categoryOf = (kind: Kind): Category => KINDS[kind][1];

/** Freistehplatz, sonst Art einer Aktivität oder die der Ortskategorie. */
export function kindFor(
  activity: string | null | undefined,
  category: string | null | undefined,
  wildSpot?: boolean | null,
): Kind | null {
  if (wildSpot) return "wild";
  // „nature“ heißt bei Aktivitäten Tiere beobachten, bei Orten Landschaft.
  if (activity === "nature") return "wildlife";
  if (activity === "sightseeing") return "sight";
  if (activity && activity !== "other" && activity in KINDS) {
    return activity as Kind;
  }
  if (category === "sight" || category === "nature") return category;
  return category === "activity" || activity ? "activity" : null;
}

export interface Rating {
  stars: number;
  /** Eigene Sterne gehen der Einschätzung von Claude vor. */
  own: boolean;
}

export const ratingOf = (
  own: number | null | undefined,
  research: number | null | undefined,
): Rating | null =>
  own
    ? { stars: own, own: true }
    : research
      ? { stars: research, own: false }
      : null;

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

/** Gespeicherter Ort oder Aktivität der Reise. */
export interface SavedSight {
  /** Kennung des Ortes, ohne Ort die der Aktivität. */
  id: string;
  placeId: string | null;
  name: string;
  kind: Kind;
  coordinates: Coordinates | null;
  sourceUrls: string[];
  dayId: string | null;
  rating: Rating | null;
}

export interface Sight {
  key: string;
  name: string;
  kind: Kind;
  coordinates: Coordinates | null;
  /** Gesetzt, wenn der Ort schon in der Reise steht. */
  placeId: string | null;
  /** Schon in der Reise, als Ort oder Aktivität. */
  saved: boolean;
  dayId: string | null;
  wikidata: string | null;
  wikipedia: string | null;
  rating: Rating | null;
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

/** Gespeichertes und neue Funde, jeder Ort einmal. */
export function sightList(
  saved: SavedSight[],
  found: FoundSight[],
  path: Coordinates[],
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
    // Der Fund kennt die Art der Landschaft genauer als die Ortskategorie.
    const vague = place.kind === "sight" || place.kind === "nature";
    return {
      key: place.id,
      name: place.name,
      kind: (vague && hit?.kind) || place.kind,
      coordinates: place.coordinates,
      placeId: place.placeId,
      saved: true,
      dayId: place.dayId,
      wikidata: stored?.slice(WIKIDATA_URL.length) ?? hit?.wikidata ?? null,
      wikipedia: hit?.wikipedia ?? null,
      rating: place.rating,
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
      saved: false,
      dayId: null,
      wikidata: f.wikidata,
      wikipedia: f.wikipedia,
      rating: null,
      ...measure(f.coordinates),
      found: f,
    }));
  return [...own, ...fresh];
}

export interface SightFilter {
  category?: Category | "";
  /** Ab so vielen Sternen; Unbewertetes fällt dann weg. */
  minStars?: number;
  withinM?: number;
  /** Blendet Funde ohne Eintrag aus, außer Wasserfällen und Aussichten. */
  notableOnly?: boolean;
}

/**
 * In OpenStreetMap heißt auch jede alte Almhütte „Sehenswürdigkeit“. Wasserfälle
 * und Aussichten lohnen meist auch ohne Wikidata- oder Wikipedia-Eintrag.
 */
const isNotable = (s: Sight) =>
  s.saved ||
  !!(s.wikidata || s.wikipedia) ||
  s.kind === "waterfall" ||
  s.kind === "viewpoint";

/** Beste Sterne zuerst, dann was näher an der Strecke liegt. */
export function filterSights(list: Sight[], filter: SightFilter): Sight[] {
  return list
    .filter(
      (s) =>
        (!filter.category || categoryOf(s.kind) === filter.category) &&
        (!filter.minStars || (s.rating?.stars ?? 0) >= filter.minStars) &&
        (!filter.notableOnly || isNotable(s)) &&
        // Ohne Lage lässt sich kein Abstand prüfen.
        (!filter.withinM ||
          s.distanceM === null ||
          s.distanceM <= filter.withinM),
    )
    .sort(
      (a, b) =>
        (b.rating?.stars ?? 0) - (a.rating?.stars ?? 0) ||
        (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity),
    );
}

/** Schnell, sparsam oder schön: Werte und Wahl unter mehreren Varianten. */
import type { Coordinates } from "./places";

export const ROUTE_PROFILES = ["fast", "eco", "scenic"] as const;
export type RouteProfile = (typeof ROUTE_PROFILES)[number];

export const PROFILE_LABELS: Record<RouteProfile, string> = {
  fast: "Schnell",
  eco: "Sparsam",
  scenic: "Schön",
};

export const isRouteProfile = (value: unknown): value is RouteProfile =>
  ROUTE_PROFILES.includes(value as RouteProfile);

/** Ohne extreme Umwege: höchstens so viel länger als die schnellste Route. */
export const MAX_DETOUR = 1.3;
/** Tempo, mit dem die sparsame Fahrt gerechnet wird. */
export const ECO_SPEED_KMH = 90;

/** Erster und letzter Punkt eines Abschnitts. */
export type IndexRange = [number, number];

/** Ein eigener Ort, der an einer schönen Route liegen darf. */
export interface Highlight extends Coordinates {
  name: string;
}

/** Warum eine Route gewählt wurde. */
export interface ProfileInfo {
  /** Fähr-Abschnitte als Punktnummern im gespeicherten Verlauf. */
  ferries?: IndexRange[];
  /** Anteil der Strecke am Wasser und im Wald in Prozent. */
  water?: number;
  forest?: number;
  viewpoints?: number;
  /** Eigene Highlights, die als Zwischenziel dienen oder am Weg liegen. */
  highlights?: string[];
  /** Mit diesem Höchsttempo gerechnet. */
  maxKmh?: number;
  /** Geschätzte Ersparnis gegenüber der schnellsten Route in Prozent. */
  savedPercent?: number;
  /** Zu lang, um Varianten zu vergleichen. */
  long?: boolean;
  /** Wasser und Wald ließen sich nicht prüfen. */
  unrated?: boolean;
}

/**
 * Geschätzter Verbrauch in Litern für einen gewöhnlichen Wagen. Dient nur dem
 * Vergleich: Stadtverkehr und hohes Tempo kosten mehr als die Landstraße.
 * Steigungen zählen nicht.
 */
export function fuelEstimate(distanceM: number, durationS: number): number {
  if (distanceM <= 0 || durationS <= 0) return 0;
  const speed = (distanceM / durationS) * 3.6;
  const per100 = 2 + 150 / speed + 0.0005 * speed * speed;
  return (per100 * distanceM) / 100_000;
}

export interface Scenery {
  /** Anteile von 0 bis 1. */
  water: number;
  forest: number;
  unpaved: number;
  viewpoints: number;
  highlights: number;
}

export const scenicScore = (s: Scenery) =>
  3 * s.water +
  2 * s.forest +
  s.unpaved +
  Math.min(s.viewpoints, 5) / 5 +
  (1.5 * Math.min(s.highlights, 3)) / 3;

/**
 * Der beste Kandidat ohne extremen Umweg. Der erste ist die schnellste Route
 * und bleibt bei Gleichstand die Wahl.
 */
export function pickRoute<T extends { durationS: number }>(
  candidates: T[],
  value: (candidate: T) => number,
): T {
  const limit = candidates[0].durationS * MAX_DETOUR;
  return candidates
    .filter((c) => c.durationS <= limit)
    .reduce((best, c) => (value(c) > value(best) ? c : best), candidates[0]);
}

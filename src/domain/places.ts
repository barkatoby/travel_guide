import type { TripRole } from "./trip-permissions";

export const VERIFICATION_STATUSES = [
  "unverified",
  "researched",
  "verified",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];
export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  unverified: "Ungeprüft",
  researched: "Recherchiert",
  verified: "Verifiziert",
};

export const PLANNING_STATUSES = [
  "saved",
  "planned",
  "visited",
  "discarded",
] as const;
export type PlanningStatus = (typeof PLANNING_STATUSES)[number];
export const PLANNING_LABELS: Record<PlanningStatus, string> = {
  saved: "Vorgemerkt",
  planned: "Geplant",
  visited: "Besucht",
  discarded: "Nicht mehr relevant",
};

export interface Coordinates {
  lat: number;
  lng: number;
}

/**
 * Liest „Breite, Länge“ in Dezimalgrad, wie Kartendienste sie kopieren.
 * Dezimaltrenner ist der Punkt.
 */
export function parseCoordinates(input: string): Coordinates | null {
  const match = input
    .trim()
    .match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

export function formatCoordinates({ lat, lng }: Coordinates): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

/** Liest einen GeoJSON-Punkt, wie ihn die Datenbank liefert. */
export function pointToCoordinates(value: unknown): Coordinates | null {
  if (typeof value !== "object" || value === null) return null;
  const { type, coordinates } = value as {
    type?: unknown;
    coordinates?: unknown;
  };
  if (type !== "Point" || !Array.isArray(coordinates)) return null;
  const [lng, lat] = coordinates;
  return typeof lat === "number" && typeof lng === "number"
    ? { lat, lng }
    : null;
}

export function coordinatesToEwkt({ lat, lng }: Coordinates): string {
  return `SRID=4326;POINT(${lng} ${lat})`;
}

/**
 * Spiegelt private.can_edit_place für die Oberfläche. `linkRoles` enthält je
 * Reise, in der der Ort liegt, die eigene Rolle oder null ohne Mitgliedschaft.
 */
export function canEditPlace(
  linkRoles: (TripRole | null)[],
  isCreator: boolean,
): boolean {
  if (linkRoles.includes("viewer")) return false;
  if (linkRoles.some((role) => role === "owner" || role === "editor")) {
    return true;
  }
  return linkRoles.length === 0 && isCreator;
}

/** Derselbe Ort oder eine unveränderte Kopie davon. */
export const isSamePlace = (
  a: { name: string; coordinates: Coordinates | null },
  b: { name: string; coordinates: Coordinates | null },
) =>
  a.name === b.name &&
  a.coordinates?.lat === b.coordinates?.lat &&
  a.coordinates?.lng === b.coordinates?.lng;

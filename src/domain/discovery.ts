import { distanceMeters } from "./geo";
import type { Coordinates } from "./places";

/** Suchbare Arten mit ihren Geoapify-Kategorien und der Kategorie der App. */
export const SEARCH_KINDS = {
  camping: {
    label: "Camping und Stellplatz",
    categories: "camping.camp_site,camping.caravan_site",
    categoryKey: "camping",
  },
  hut: {
    label: "Hütte",
    categories: "accommodation.hut",
    categoryKey: "accommodation",
  },
  waterfall: {
    label: "Wasserfall",
    categories: "waterway.whitewater",
    categoryKey: "nature",
  },
  viewpoint: {
    label: "Aussichtspunkt",
    categories: "tourism.attraction.viewpoint",
    categoryKey: "nature",
  },
  fuel: {
    label: "Tankstelle",
    categories: "service.vehicle.fuel",
    categoryKey: "supply",
  },
  beach: { label: "Strand", categories: "beach", categoryKey: "nature" },
  sight: {
    label: "Sehenswürdigkeit",
    categories: "tourism.sights",
    categoryKey: "sight",
  },
  indoor: {
    label: "Drinnen (Museum, Therme, Aquarium)",
    categories: "entertainment.museum,entertainment.aquarium,leisure.spa",
    categoryKey: "sight",
  },
} as const;

export type SearchKind = keyof typeof SEARCH_KINDS;
export const RADII_KM = [5, 10, 25, 50] as const;

export interface NearbyHit {
  name: string;
  coordinates: Coordinates;
  address: string;
  countryCode: string | null;
  website: string;
  openingHours: string | null;
  sourceUrl: string | null;
  /** Luftlinie zum Mittelpunkt. */
  distanceM: number;
}

export interface Known {
  name: string;
  coordinates: Coordinates | null;
  sourceUrls?: string[];
}

const SAME_PLACE_M = 100;
const key = (name: string) => name.trim().toLocaleLowerCase("de");

/** Gleiche Quelle, sonst gleicher Name in der Nähe oder ohne Lage. */
export function findSame<T extends Known>(
  candidate: Known,
  existing: T[],
): T | null {
  const urls = new Set(candidate.sourceUrls);
  return (
    existing.find((other) => other.sourceUrls?.some((u) => urls.has(u))) ??
    existing.find(
      (other) =>
        key(other.name) === key(candidate.name) &&
        (!other.coordinates ||
          !candidate.coordinates ||
          distanceMeters(other.coordinates, candidate.coordinates) <=
            SAME_PLACE_M),
    ) ??
    null
  );
}

/** In der Suche zählt ein Ort ohne Lage nicht allein wegen seines Namens. */
export function isAlreadySaved(
  hit: { name: string; coordinates: Coordinates; sourceUrl: string | null },
  known: Known[],
): boolean {
  const sourceUrls = hit.sourceUrl ? [hit.sourceUrl] : [];
  return (
    known.some((k) => k.sourceUrls?.some((u) => sourceUrls.includes(u))) ||
    findSame(
      { name: hit.name, coordinates: hit.coordinates },
      known.filter((k) => k.coordinates),
    ) !== null
  );
}

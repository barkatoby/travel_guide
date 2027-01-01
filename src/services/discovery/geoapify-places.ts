/** Orte in der Nähe über Geoapify. Läuft nur auf dem Server. */
import {
  SEARCH_KINDS,
  type NearbyHit,
  type SearchKind,
} from "@/domain/discovery";
import { distanceMeters } from "@/domain/geo";
import { storable } from "@/domain/text";
import type { Coordinates } from "@/domain/places";
import { rateLimited, unavailable } from "../routing/errors";

const URL_BASE = "https://api.geoapify.com/v2/places";
const WHAT = "Die Ortssuche";
export const MAX_HITS = 60;

const OSM_TYPES: Record<string, string> = {
  n: "node",
  w: "way",
  r: "relation",
};

interface Feature {
  properties: {
    name?: string;
    lat: number;
    lon: number;
    formatted?: string;
    country_code?: string;
    website?: string;
    opening_hours?: string;
    datasource?: {
      raw?: {
        osm_type?: string;
        osm_id?: number;
        waterway?: string;
        opening_hours?: string;
      };
    };
  };
}

export interface NearbyQuery {
  kind: SearchKind;
  center: Coordinates;
  radiusKm: number;
}

function toHit({ properties: p }: Feature, center: Coordinates): NearbyHit {
  const raw = p.datasource?.raw ?? {};
  const coordinates = { lat: p.lat, lng: p.lon };
  const type = OSM_TYPES[raw.osm_type ?? ""];
  const website = p.website ?? "";
  const country = (p.country_code ?? "").toUpperCase();
  return {
    name: storable((p.name ?? "").trim(), 300),
    coordinates,
    address: storable(p.formatted ?? "", 500),
    countryCode: /^[A-Z]{2}$/.test(country) ? country : null,
    website: /^https?:\/\/\S+$/.test(website) ? storable(website, 500) : "",
    openingHours:
      storable(p.opening_hours ?? raw.opening_hours ?? "", 500) || null,
    sourceUrl:
      type && raw.osm_id
        ? `https://www.openstreetmap.org/${type}/${raw.osm_id}`
        : null,
    distanceM: Math.round(distanceMeters(center, coordinates)),
  };
}

export async function searchNearby(
  { kind, center, radiusKm }: NearbyQuery,
  key: string | undefined,
  fetcher: typeof fetch = fetch,
): Promise<{ hits: NearbyHit[]; truncated: boolean }> {
  if (!key) throw unavailable(WHAT);
  const at = `${center.lng},${center.lat}`;
  const query = new URLSearchParams({
    categories: SEARCH_KINDS[kind].categories,
    filter: `circle:${at},${radiusKm * 1000}`,
    bias: `proximity:${at}`,
    limit: String(MAX_HITS + 1),
    lang: "de",
    apiKey: key,
  });
  const response = await fetcher(`${URL_BASE}?${query}`, {
    signal: AbortSignal.timeout(10_000),
  }).catch(() => {
    // Die Ursache nennt die Adresse samt Schlüssel und bleibt deshalb weg.
    throw unavailable(WHAT);
  });
  if (response.status === 429) throw rateLimited(WHAT);
  if (!response.ok) throw unavailable(WHAT);
  const { features = [] } = (await response.json()) as {
    features?: Feature[];
  };
  const hits = features
    .filter(
      (f) =>
        kind !== "waterfall" ||
        f.properties.datasource?.raw?.waterway === "waterfall",
    )
    // Unter den Bädern stehen auch solche im Freien.
    .filter(
      (f) =>
        kind !== "indoor" ||
        !/strandbad|freibad|waldbad|liegewiese/i.test(f.properties.name ?? ""),
    )
    .map((f) => toHit(f, center))
    // Viele Tankstellen tragen keinen Namen, gebraucht werden sie trotzdem.
    .map((hit) =>
      kind === "fuel" && !hit.name ? { ...hit, name: "Tankstelle" } : hit,
    )
    .filter((hit) => hit.name)
    .sort((a, b) => a.distanceM - b.distanceM);
  return {
    hits: hits.slice(0, MAX_HITS),
    truncated: features.length > MAX_HITS,
  };
}

/** Aussichtspunkte in einem Ausschnitt, für die Bewertung schöner Routen. */
export async function viewpointsIn(
  box: { west: number; south: number; east: number; north: number },
  key: string | undefined,
  fetcher: typeof fetch = fetch,
): Promise<Coordinates[]> {
  if (!key) return [];
  const query = new URLSearchParams({
    categories: SEARCH_KINDS.viewpoint.categories,
    filter: `rect:${box.west},${box.north},${box.east},${box.south}`,
    limit: "200",
    apiKey: key,
  });
  const response = await fetcher(`${URL_BASE}?${query}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw unavailable(WHAT);
  const { features = [] } = (await response.json()) as {
    features?: Feature[];
  };
  return features.map((f) => ({
    lat: f.properties.lat,
    lng: f.properties.lon,
  }));
}

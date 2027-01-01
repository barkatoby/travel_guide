/** Sehenswürdigkeiten entlang einer Strecke über Geoapify. Nur auf dem Server. */
import type { Coordinates } from "@/domain/places";
import {
  dedupeSights,
  searchCircles,
  type FoundSight,
  type SightKind,
} from "@/domain/sights";
import { storable } from "@/domain/text";
import { rateLimited, unavailable } from "../routing/errors";

const URL_BASE = "https://api.geoapify.com/v2/places";
const WHAT = "Die Suche nach Sehenswürdigkeiten";
const CATEGORIES = [
  "tourism.sights",
  "tourism.attraction",
  "natural.mountain.cliff",
  "natural.mountain.glacier",
  "natural.water.whitewater",
  "beach",
].join(",");
const PER_CIRCLE = 60;
/** Der kostenlose Tarif erlaubt 5 Anfragen je Sekunde. */
const BATCH = 4;
const BATCH_PAUSE_MS = 1000;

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
    categories?: string[];
    formatted?: string;
    country_code?: string;
    website?: string;
    opening_hours?: string;
    wiki_and_media?: { wikidata?: string; wikipedia?: string };
    datasource?: {
      raw?: { osm_type?: string; osm_id?: number; waterway?: string };
    };
  };
}

function kindOf({ properties: p }: Feature): SightKind | null {
  const categories = p.categories ?? [];
  const has = (prefix: string) => categories.some((c) => c.startsWith(prefix));
  if (p.datasource?.raw?.waterway === "waterfall") return "waterfall";
  if (has("tourism.attraction.viewpoint")) return "viewpoint";
  if (has("natural") || has("beach")) {
    // Stromschnellen sind nichts zum Anschauen.
    const rapids =
      has("natural.water.whitewater") &&
      !has("tourism") &&
      !has("natural.mountain");
    return rapids ? null : "nature";
  }
  return "sight";
}

function toSight(feature: Feature): FoundSight | null {
  const p = feature.properties;
  const name = storable((p.name ?? "").trim(), 300);
  const kind = kindOf(feature);
  if (!name || !kind) return null;
  const raw = p.datasource?.raw ?? {};
  const type = OSM_TYPES[raw.osm_type ?? ""];
  const website = p.website ?? "";
  const country = (p.country_code ?? "").toUpperCase();
  const { wikidata = "", wikipedia = "" } = p.wiki_and_media ?? {};
  return {
    name,
    kind,
    coordinates: { lat: p.lat, lng: p.lon },
    address: storable(p.formatted ?? "", 500),
    countryCode: /^[A-Z]{2}$/.test(country) ? country : null,
    website: /^https?:\/\/\S+$/.test(website) ? storable(website, 500) : "",
    openingHours: storable(p.opening_hours ?? "", 500) || null,
    sourceUrl:
      type && raw.osm_id
        ? `https://www.openstreetmap.org/${type}/${raw.osm_id}`
        : null,
    wikidata: /^Q\d+$/.test(wikidata) ? wikidata : null,
    wikipedia: /^[a-z-]{2,12}:[^\n]{1,200}$/.test(wikipedia) ? wikipedia : null,
  };
}

async function circle(
  center: Coordinates,
  radiusM: number,
  key: string,
  fetcher: typeof fetch,
): Promise<Feature[]> {
  const at = `${center.lng},${center.lat}`;
  const query = new URLSearchParams({
    categories: CATEGORIES,
    filter: `circle:${at},${radiusM}`,
    bias: `proximity:${at}`,
    limit: String(PER_CIRCLE),
    lang: "de",
    apiKey: key,
  });
  const response = await fetcher(`${URL_BASE}?${query}`, {
    signal: AbortSignal.timeout(8000),
  }).catch(() => {
    // Die Ursache nennt die Adresse samt Schlüssel und bleibt deshalb weg.
    throw unavailable(WHAT);
  });
  if (response.status === 429) throw rateLimited(WHAT);
  if (!response.ok) throw unavailable(WHAT);
  return ((await response.json()) as { features?: Feature[] }).features ?? [];
}

export async function sightsAlong(
  path: Coordinates[],
  key: string | undefined,
  fetcher: typeof fetch = fetch,
  pauseMs: number = BATCH_PAUSE_MS,
): Promise<{ hits: FoundSight[]; failed: number }> {
  if (!key) throw unavailable(WHAT);
  const { centers, radiusM } = searchCircles(path);
  const results: PromiseSettledResult<Feature[]>[] = [];
  for (let i = 0; i < centers.length; i += BATCH) {
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, pauseMs));
    results.push(
      ...(await Promise.allSettled(
        centers
          .slice(i, i + BATCH)
          .map((center) => circle(center, radiusM, key, fetcher)),
      )),
    );
  }
  const errors = results.filter((r) => r.status === "rejected");
  if (errors.length === results.length) throw errors[0].reason;
  const features = results.flatMap((r) =>
    r.status === "fulfilled" ? r.value : [],
  );
  return {
    hits: dedupeSights(
      features.map(toSight).filter((s): s is FoundSight => s !== null),
    ),
    failed: errors.length,
  };
}

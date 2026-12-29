/** Adresssuche über Geoapify. Läuft nur auf dem Server (ADR 0011). */
import { rateLimited, unavailable } from "./errors";
import type { AddressHit } from "./types";

const URL_BASE = "https://api.geoapify.com/v1/geocode/autocomplete";
const WHAT = "Die Adresssuche";

interface Result {
  lat: number;
  lon: number;
  name?: string;
  address_line1?: string;
  formatted?: string;
  country_code?: string;
}

export async function searchAddress(
  text: string,
  key: string | undefined,
  fetcher: typeof fetch = fetch,
): Promise<AddressHit[]> {
  if (!key) throw unavailable(WHAT);
  const query = new URLSearchParams({
    text,
    lang: "de",
    limit: "5",
    format: "json",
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
  const { results = [] } = (await response.json()) as { results?: Result[] };
  return results.map((r) => ({
    name: r.name ?? r.address_line1 ?? r.formatted ?? "",
    address: r.formatted ?? "",
    coordinates: { lat: r.lat, lng: r.lon },
    countryCode: (r.country_code ?? "").toUpperCase(),
  }));
}

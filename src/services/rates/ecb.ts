/** Referenzkurse der Europäischen Zentralbank, kostenlos und ohne Schlüssel. */
import { rateFromCsv } from "@/domain/rates";
import { unavailable } from "../routing/errors";

const BASE = "https://data-api.ecb.europa.eu/service/data/EXR";

export async function fetchRate(currency: string, date: string) {
  const query = new URLSearchParams({
    endPeriod: date,
    lastNObservations: "1",
    detail: "dataonly",
    format: "csvdata",
  });
  const response = await fetch(`${BASE}/D.${currency}.EUR.SP00.A?${query}`, {
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  // 404 heißt: zu dieser Währung gibt es keine Reihe.
  if (response?.status === 404) return null;
  if (!response?.ok) throw unavailable("Die Europäische Zentralbank");
  return rateFromCsv(await response.text(), date);
}

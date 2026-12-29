/** Kurse über die eigene Route, mit dem zuletzt geladenen Stand für unterwegs. */
import { HOME_CURRENCY, type Rate } from "@/domain/rates";
import { call, RequestError } from "../routing/client";

const key = (currency: string) => `rate:${currency}`;

function stored(currency: string): Rate | null {
  try {
    return JSON.parse(localStorage.getItem(key(currency)) ?? "null");
  } catch {
    return null;
  }
}

/** Wert einer Einheit in Euro, `date` leer für den neuesten Stand. */
export async function getRate(
  currency: string,
  date?: string,
): Promise<number | null> {
  if (currency === HOME_CURRENCY) return 1;
  const query = new URLSearchParams(
    date ? { currency, date } : { currency },
  ).toString();
  try {
    const found = await call<Rate>(`/api/rates?${query}`, {
      // Speichern soll bei schlechtem Netz nicht hängen.
      signal: AbortSignal.timeout(4000),
    });
    if ((stored(currency)?.date ?? "") <= found.date) {
      try {
        localStorage.setItem(key(currency), JSON.stringify(found));
      } catch {
        // Voller oder gesperrter Speicher: dann eben ohne Vorrat.
      }
    }
    return found.rate;
  } catch (error) {
    if (error instanceof RequestError && error.status === 404) return null;
    return stored(currency)?.rate ?? null;
  }
}

export async function getLatestRates(currencies: string[]) {
  const unique = [...new Set(currencies)];
  return Object.fromEntries(
    await Promise.all(
      unique.map(async (c) => [c, await getRate(c)] as const),
    ),
  );
}

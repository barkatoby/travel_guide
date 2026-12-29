/** Alle Beträge erscheinen in dieser Währung (ADR 0012). */
export const HOME_CURRENCY = "EUR";

/** Älter heißt: die Zentralbank führt die Währung nicht mehr. */
const MAX_AGE_MS = 14 * 86_400_000;

export interface Rate {
  /** Wert einer Einheit der Währung in Euro. */
  rate: number;
  date: string;
}

/**
 * Liest die CSV-Antwort der Europäischen Zentralbank (`detail=dataonly`, ohne
 * Anführungszeichen). Dort steht, wie viele Einheiten ein Euro wert ist.
 */
export function rateFromCsv(csv: string, date: string): Rate | null {
  const [header = "", ...lines] = csv.trim().split(/\r?\n/);
  const columns = header.split(",");
  const when = columns.indexOf("TIME_PERIOD");
  const value = columns.indexOf("OBS_VALUE");
  if (when < 0 || value < 0) return null;
  const latest = lines
    .map((line) => line.split(","))
    .filter((row) => row[when] <= date && Number(row[value]) > 0)
    .sort((a, b) => a[when].localeCompare(b[when]))
    .at(-1);
  if (!latest) return null;
  if (Date.parse(date) - Date.parse(latest[when]) > MAX_AGE_MS) return null;
  return {
    rate: Math.round(1e8 / Number(latest[value])) / 1e8,
    date: latest[when],
  };
}

/**
 * Welcher Kurs einer Ausgabe beim Speichern gilt. `null` heißt: neu holen.
 * Ein selbst geänderter Kurs bleibt immer.
 */
export function keepRate(
  input: {
    currency: string;
    spent_on: string;
    exchange_rate: number | null;
  },
  previous?: {
    currency: string;
    date: string;
    exchangeRate: number | null;
  },
) {
  if (input.currency === HOME_CURRENCY) return null;
  const untouched =
    previous !== undefined && input.exchange_rate === previous.exchangeRate;
  const moved =
    previous !== undefined &&
    (input.currency !== previous.currency || input.spent_on !== previous.date);
  return untouched && moved ? null : input.exchange_rate;
}

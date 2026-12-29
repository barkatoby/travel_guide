/**
 * Einzige Stelle, die den Wetterdienst kennt (docs/adr/0008). Open-Meteo braucht
 * keinen Schlüssel; die Daten stehen unter CC BY 4.0 und müssen genannt werden.
 */
import { z } from "zod";
import type { DayWeather } from "@/domain/weather";
import type { Coordinates } from "@/domain/places";

export const WEATHER_SOURCE = {
  label: "Open-Meteo.com",
  url: "https://open-meteo.com/",
};

const ENDPOINT = "https://api.open-meteo.com/v1/forecast";
/** So weit reicht die Vorhersage höchstens. */
const FORECAST_DAYS = 16;

const DAILY = {
  code: "weather_code",
  minC: "temperature_2m_min",
  maxC: "temperature_2m_max",
  precipitationMm: "precipitation_sum",
  uvIndex: "uv_index_max",
  gustsMs: "wind_gusts_10m_max",
  windMs: "wind_speed_10m_max",
} as const;

const values = z.array(z.number().nullable());
const location = z.object({
  daily: z.object({
    time: z.array(z.string()),
    weather_code: values,
    temperature_2m_min: values,
    temperature_2m_max: values,
    precipitation_sum: values,
    uv_index_max: values,
    wind_gusts_10m_max: values,
    wind_speed_10m_max: values,
  }),
});

/** Gröber als etwa einen Kilometer braucht die Vorhersage keine Position. */
export const roundPosition = ({ lat, lng }: Coordinates): Coordinates => ({
  lat: Math.round(lat * 100) / 100,
  lng: Math.round(lng * 100) / 100,
});

export function forecastUrl(points: Coordinates[]): string {
  const rounded = points.map(roundPosition);
  const params = new URLSearchParams({
    latitude: rounded.map((p) => p.lat).join(","),
    longitude: rounded.map((p) => p.lng).join(","),
    daily: Object.values(DAILY).join(","),
    timezone: "auto",
    wind_speed_unit: "ms",
    forecast_days: String(FORECAST_DAYS),
  });
  return `${ENDPOINT}?${params}`;
}

/** Bei mehreren Orten antwortet der Dienst mit einer Liste, sonst mit einem Objekt. */
export function parseForecast(body: unknown): DayWeather[][] {
  return z
    .array(location)
    .parse(Array.isArray(body) ? body : [body])
    .map(({ daily }) =>
      daily.time.map((date, i) => ({
        date,
        code: daily.weather_code[i] ?? null,
        minC: daily.temperature_2m_min[i] ?? null,
        maxC: daily.temperature_2m_max[i] ?? null,
        precipitationMm: daily.precipitation_sum[i] ?? null,
        uvIndex: daily.uv_index_max[i] ?? null,
        gustsMs: daily.wind_gusts_10m_max[i] ?? null,
        windMs: daily.wind_speed_10m_max[i] ?? null,
      })),
    );
}

/** Vorhersage ab heute, je Ort eine Liste in der Reihenfolge der Anfrage. */
export async function fetchForecast(
  points: Coordinates[],
): Promise<DayWeather[][]> {
  if (points.length === 0) return [];
  const response = await fetch(forecastUrl(points), {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Wetterdienst: ${response.status}`);
  return parseForecast(await response.json());
}

/**
 * Vorhersage mit Zwischenspeicher auf dem Gerät: Ohne Verbindung bleibt der
 * letzte Stand sichtbar. Der Speicher wird beim Abmelden mit gelöscht.
 */
import type { Coordinates } from "@/domain/places";
import type { DayWeather } from "@/domain/weather";
import { localDb } from "../sync/session";
import { fetchForecast, roundPosition } from "./open-meteo";

const MAX_AGE_MS = 60 * 60_000;

export interface Forecast {
  /** Zeitpunkt des Abrufs. */
  fetchedAt: string;
  /** Je angefragtem Ort eine Liste ab dem Abruftag. */
  locations: DayWeather[][];
  /** Der Abruf schlug fehl, gezeigt wird der gespeicherte Stand. */
  stale: boolean;
}

interface Stored {
  places: string;
  fetchedAt: string;
  locations: DayWeather[][];
}

export async function getForecast(
  cacheKey: string,
  points: Coordinates[],
  { refresh = false } = {},
): Promise<Forecast> {
  const db = await localDb();
  // Die Nummer steigt, wenn sich Einheiten oder Felder der Werte ändern.
  const key = `weather2:${cacheKey}`;
  const places = JSON.stringify(points.map(roundPosition));
  const saved = (await db.meta.get(key))?.value as Stored | undefined;
  const usable = saved?.places === places ? saved : undefined;
  const fresh =
    usable && Date.now() - Date.parse(usable.fetchedAt) < MAX_AGE_MS;
  if (usable && fresh && !refresh) return { ...usable, stale: false };
  try {
    const value: Stored = {
      places,
      fetchedAt: new Date().toISOString(),
      locations: await fetchForecast(points),
    };
    await db.meta.put({ key, value });
    return { ...value, stale: false };
  } catch (error) {
    if (usable) return { ...usable, stale: true };
    throw new Error(
      navigator.onLine
        ? "Der Wetterdienst antwortet gerade nicht."
        : "Für das Wetter brauchst du einmal eine Verbindung.",
      { cause: error },
    );
  }
}

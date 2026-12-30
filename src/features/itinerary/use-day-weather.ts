"use client";

import type { Coordinates } from "@/domain/places";
import type { DayDistance } from "@/domain/routing";
import type { DayWeather } from "@/domain/weather";
import { useQuery } from "@/lib/use-query";
import { getForecast } from "@/services/weather/forecast";

export interface DayForecast {
  day: DayWeather;
  /** Wo der Tag endet; dort gilt die Vorhersage. */
  at: Coordinates;
}

/** So weit reicht die Vorhersage. */
const DAYS_AHEAD = 16;

/** Vorhersage je kommendem Reisetag, am letzten Ort des Tages. */
export function useDayWeather(
  tripId: string,
  distances: DayDistance[] | undefined,
  today: string,
): Map<string, DayForecast> {
  const wanted = (distances ?? [])
    .filter((d) => d.date >= today && d.points.length > 0)
    .slice(0, DAYS_AHEAD)
    .map((d) => ({ dayId: d.dayId, date: d.date, at: d.points.at(-1)! }));
  const query = useQuery(
    `dayweather:${tripId}:${JSON.stringify(wanted)}`,
    async () => {
      if (wanted.length === 0) return new Map<string, DayForecast>();
      const forecast = await getForecast(
        `days:${tripId}`,
        wanted.map((w) => w.at),
      );
      return new Map(
        wanted.flatMap((w, i) => {
          const day = forecast.locations[i]?.find((d) => d.date === w.date);
          return day ? [[w.dayId, { day, at: w.at }] as const] : [];
        }),
      );
    },
  );
  // Ohne Vorhersage bleibt der Tagesplan, wie er ist.
  return query.data ?? new Map();
}

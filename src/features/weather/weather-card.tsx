"use client";

import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  LocateFixed,
  RefreshCw,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { createElement, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Coordinates } from "@/domain/places";
import {
  conditionLabel,
  dayFor,
  type DayWeather,
  type Station,
} from "@/domain/weather";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { getForecast, type Forecast } from "@/services/weather/forecast";
import { roundPosition, WEATHER_SOURCE } from "@/services/weather/open-meteo";

export interface NamedStation extends Station {
  name: string;
}

function icon(code: number | null): LucideIcon {
  if (code === null) return Cloud;
  if (code <= 1) return Sun;
  if (code === 2) return CloudSun;
  if (code === 3) return Cloud;
  if (code <= 48) return CloudFog;
  if (code <= 57) return CloudDrizzle;
  if (code <= 67 || (code >= 80 && code <= 82)) return CloudRain;
  if (code <= 86) return CloudSnow;
  return CloudLightning;
}

const round = (value: number | null) =>
  value === null ? "–" : formatNumber(Math.round(value));

function Values({ day }: { day: DayWeather }) {
  const rain =
    day.precipitationMm === null
      ? "–"
      : formatNumber(Math.round(day.precipitationMm * 10) / 10);
  return (
    <>
      <p className="flex items-center gap-2">
        {createElement(icon(day.code), {
          "aria-hidden": true,
          className: "size-6 shrink-0 text-primary",
        })}
        <span className="font-medium">
          {round(day.minC)} bis {round(day.maxC)} °C
        </span>
        <span>{conditionLabel(day.code)}</span>
      </p>
      <p className="text-sm text-muted-foreground">
        Niederschlag {rain} mm · UV {round(day.uvIndex)} · Wind{" "}
        {round(day.windKmh)} km/h · Böen {round(day.gustsKmh)} km/h
      </p>
    </>
  );
}

function useForecast(cacheKey: string, points: Coordinates[]) {
  const [state, setState] = useState<{
    data?: Forecast;
    error?: string;
    loading: boolean;
  }>({ loading: true });
  // Die Liste entsteht bei jedem Rendern neu; entscheidend ist ihr Inhalt.
  const wanted = JSON.stringify(points);

  const load = useCallback(
    async (refresh: boolean) => {
      const list = JSON.parse(wanted) as Coordinates[];
      if (list.length === 0) return;
      setState((old) => ({ ...old, loading: true }));
      try {
        const data = await getForecast(cacheKey, list, { refresh });
        setState({ data, loading: false });
      } catch (error) {
        setState({ error: (error as Error).message, loading: false });
      }
    },
    [cacheKey, wanted],
  );
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lädt von außen
    void load(false);
  }, [load]);
  return { ...state, refresh: () => load(true) };
}

/** Wetter am eigenen Standort, erst auf Knopfdruck. */
function Here() {
  const [position, setPosition] = useState<Coordinates | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const forecast = useForecast("here", position ? [position] : []);
  const day = position && forecast.data?.locations[0]?.[0];

  function locate() {
    setMessage(null);
    if (!navigator.geolocation) {
      setMessage("Dieses Gerät liefert keinen Standort.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const next = roundPosition({
          lat: coords.latitude,
          lng: coords.longitude,
        });
        // Gleicher Ort noch einmal gedrückt: neu abrufen.
        if (next.lat === position?.lat && next.lng === position.lng) {
          forecast.refresh();
        }
        setPosition(next);
      },
      (error) =>
        setMessage(
          error.code === error.PERMISSION_DENIED
            ? "Der Standort ist nicht freigegeben. Du kannst ihn in den Einstellungen des Browsers erlauben."
            : "Der Standort lässt sich gerade nicht bestimmen.",
        ),
      { timeout: 10_000 },
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <Button variant="outline" className="self-start" onClick={locate}>
        <LocateFixed aria-hidden /> Wetter an meinem Standort
      </Button>
      {(message ?? forecast.error) && (
        <p role="alert" className="text-sm text-destructive">
          {message ?? forecast.error}
        </p>
      )}
      {day && (
        <div aria-label="Wetter an meinem Standort" role="group">
          <h3>Mein Standort heute</h3>
          <Values day={day} />
        </div>
      )}
    </div>
  );
}

export function WeatherCard({
  tripId,
  stations,
}: {
  tripId: string;
  stations: NamedStation[];
}) {
  const forecast = useForecast(
    `trip:${tripId}`,
    stations.map((s) => s.coordinates),
  );
  const { data } = forecast;

  return (
    <section
      aria-label="Wetter"
      className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl">Wetter</h2>
        {stations.length > 0 && (
          <Button
            variant="ghost"
            onClick={forecast.refresh}
            disabled={forecast.loading}
          >
            <RefreshCw
              aria-hidden
              className={forecast.loading ? "animate-spin" : ""}
            />
            Aktualisieren
          </Button>
        )}
      </div>

      {stations.length === 0 && (
        <p className="text-muted-foreground">
          Sobald Reisetage Orte mit Koordinaten haben, steht hier das Wetter je
          Station.
        </p>
      )}
      {stations.length > 0 && !data && !forecast.error && (
        <p role="status" className="text-muted-foreground">
          Wetter wird geladen …
        </p>
      )}
      {forecast.error && (
        <p role="alert" className="text-destructive">
          {forecast.error}
        </p>
      )}
      {data && (
        <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
          {stations.map((station, i) => {
            const shown = dayFor(data.locations[i] ?? [], station.date);
            if (!shown) return null;
            return (
              <li key={station.placeId} className="border-t py-2">
                <h3 className="break-words">{station.name}</h3>
                <p className="text-sm">
                  {shown.isTravelDay
                    ? `Am Reisetag, ${formatDate(shown.day.date)}`
                    : `Am ${formatDate(shown.day.date)}, nicht am Reisetag`}
                </p>
                <Values day={shown.day} />
              </li>
            );
          })}
        </ul>
      )}

      <Here />

      <p className="text-xs text-muted-foreground">
        {data &&
          `Stand ${formatDateTime(data.fetchedAt)}${data.stale ? " (gespeichert, der Abruf ging nicht)" : ""}. `}
        Die Vorhersage reicht höchstens 16 Tage. Wetterdaten von{" "}
        <a href={WEATHER_SOURCE.url} className="underline">
          {WEATHER_SOURCE.label}
        </a>{" "}
        (CC BY 4.0).
      </p>
    </section>
  );
}

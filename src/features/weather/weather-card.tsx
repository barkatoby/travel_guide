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
import { CollapsibleCard } from "@/components/collapsible-card";
import { Button } from "@/components/ui/button";
import type { Coordinates } from "@/domain/places";
import {
  conditionLabel,
  dayFor,
  fromToday,
  type DayWeather,
  type Station,
} from "@/domain/weather";
import {
  formatDate,
  formatDateTime,
  formatNumber,
  formatShortDay,
} from "@/lib/format";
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

const HERE_KEY = "weather:here";

interface Row {
  key: string;
  name: string;
  when: string;
  day: DayWeather;
  here?: boolean;
}

/** Eine Zeile je Ort, damit sich die Werte untereinander vergleichen lassen. */
function WeatherTable({ rows }: { rows: Row[] }) {
  const cell = "px-1.5 py-2 align-top whitespace-nowrap";
  const head = "px-1.5 py-1 text-left font-medium";
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-muted-foreground">
          <tr>
            <th scope="col" className={`${head} pl-0`}>
              Ort
            </th>
            <th scope="col" className={head}>
              Wetter °C
            </th>
            <th scope="col" className={head}>
              Regen mm
            </th>
            <th scope="col" className={head}>
              UV
            </th>
            <th scope="col" className={`${head} pr-0`}>
              Wind m/s
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, name, when, day, here }) => (
            <tr key={key} className={`border-t ${here ? "bg-muted" : ""}`}>
              <th
                scope="row"
                className="w-full py-2 pr-1.5 text-left align-top font-medium break-words"
              >
                {name}
                <span className="block text-xs font-normal text-muted-foreground">
                  {when}
                </span>
              </th>
              <td className={cell}>
                <span className="flex items-center gap-1 font-medium">
                  {createElement(icon(day.code), {
                    "aria-hidden": true,
                    className: "size-5 shrink-0 text-primary",
                  })}
                  {round(day.minC)} / {round(day.maxC)}°
                </span>
                <span className="block max-w-24 text-xs whitespace-normal text-muted-foreground">
                  {conditionLabel(day.code)}
                </span>
              </td>
              <td className={cell}>
                {day.precipitationMm === null
                  ? "–"
                  : formatNumber(Math.round(day.precipitationMm * 10) / 10)}
              </td>
              <td className={cell}>{round(day.uvIndex)}</td>
              <td className={`${cell} pr-0`}>
                {round(day.windMs)}
                <span className="block text-xs text-muted-foreground">
                  Böen {round(day.gustsMs)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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

/**
 * Vorhersage am eigenen Standort. Beim ersten Mal erst auf Knopfdruck, danach
 * bestimmt die Karte ihn beim Öffnen selbst.
 */
function useHere() {
  const [position, setPosition] = useState<Coordinates | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const forecast = useForecast("here", position ? [position] : []);

  const locate = useCallback((onSame?: () => void) => {
    setMessage(null);
    if (!navigator.geolocation) {
      setMessage("Dieses Gerät liefert keinen Standort.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        localStorage.setItem(HERE_KEY, "1");
        const next = roundPosition({
          lat: coords.latitude,
          lng: coords.longitude,
        });
        setPosition((old) => {
          if (old?.lat !== next.lat || old.lng !== next.lng) return next;
          onSame?.();
          return old;
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          localStorage.removeItem(HERE_KEY);
          setMessage(
            "Der Standort ist nicht freigegeben. Du kannst ihn in den Einstellungen des Browsers erlauben.",
          );
        } else {
          setMessage("Der Standort lässt sich gerade nicht bestimmen.");
        }
      },
      { timeout: 10_000 },
    );
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fragt das Gerät
    if (localStorage.getItem(HERE_KEY)) locate();
  }, [locate]);

  return {
    day: position ? forecast.data?.locations[0]?.[0] : undefined,
    data: forecast.data,
    error: message ?? forecast.error,
    // Gleicher Ort noch einmal gedrückt: neu abrufen.
    locate: () => locate(() => void forecast.refresh()),
  };
}

export function WeatherCard({
  tripId,
  stations,
  today,
}: {
  tripId: string;
  stations: NamedStation[];
  today: string;
}) {
  const forecast = useForecast(
    `trip:${tripId}`,
    stations.map((s) => s.coordinates),
  );
  const here = useHere();
  const { data } = forecast;

  // Abgerufen wird in Reisereihenfolge, erst die Anzeige stellt um: So bleibt
  // der gespeicherte Stand auch am nächsten Tag ohne Verbindung gültig.
  const found = fromToday(
    stations.map((station, index) => ({ ...station, index })),
    today,
  ).flatMap((station) => {
    const shown = dayFor(data?.locations[station.index] ?? [], station.date);
    return shown ? [{ station, ...shown }] : [];
  });
  const rows: Row[] = found.map(({ station, day, isTravelDay }) => ({
    key: station.placeId,
    name: station.name,
    when:
      (station.date === today ? "heute" : formatShortDay(station.date)) +
      (isTravelDay ? "" : " *"),
    day,
  }));
  if (here.day) {
    rows.unshift({
      key: "here",
      name: "Mein Standort",
      when: "heute",
      day: here.day,
      here: true,
    });
  }
  const outside = found.find((f) => !f.isTravelDay);
  const first = rows[0];
  const fetched = data ?? here.data;

  return (
    <CollapsibleCard
      name="weather"
      title="Wetter"
      summary={
        first &&
        `${first.name}, ${first.when}: ${round(first.day.minC)} / ${round(first.day.maxC)}°, ${conditionLabel(first.day.code)}`
      }
      action={
        stations.length > 0 && (
          <Button
            variant="ghost"
            onClick={() => {
              void forecast.refresh();
              if (here.day) here.locate();
            }}
            disabled={forecast.loading}
          >
            <RefreshCw
              aria-hidden
              className={forecast.loading ? "animate-spin" : ""}
            />
            Aktualisieren
          </Button>
        )
      }
    >
      {!here.day && (
        <Button variant="outline" className="self-start" onClick={here.locate}>
          <LocateFixed aria-hidden /> Wetter an meinem Standort
        </Button>
      )}
      {here.error && (
        <p role="alert" className="text-sm text-destructive">
          {here.error}
        </p>
      )}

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
      {rows.length > 0 && <WeatherTable rows={rows} />}
      {outside && (
        <p className="text-xs text-muted-foreground">
          * Der Reisetag liegt außerhalb der Vorhersage, gezeigt werden die
          Werte vom {formatDate(outside.day.date)}.
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        {fetched &&
          `Stand ${formatDateTime(fetched.fetchedAt)}${fetched.stale ? " (gespeichert, der Abruf ging nicht)" : ""}. `}
        Die Vorhersage reicht höchstens 16 Tage. Wetterdaten von{" "}
        <a href={WEATHER_SOURCE.url} className="underline">
          {WEATHER_SOURCE.label}
        </a>{" "}
        (CC BY 4.0).
      </p>
    </CollapsibleCard>
  );
}

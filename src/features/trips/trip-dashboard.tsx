"use client";

import { Bed, ChevronRight, CloudRain, Ticket } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PalmHeader } from "@/components/palm-header";
import { ErrorState, Loading } from "@/components/states";
import { summarize } from "@/domain/budget";
import { tripBudget } from "@/domain/budget-plan";
import { doneCount } from "@/domain/checklist";
import {
  daysLeft,
  drivenMeters,
  packingDone,
  tripCountries,
} from "@/domain/dashboard";
import { formatDistance } from "@/domain/geo";
import { tripProgress, type Progress } from "@/domain/overview";
import { HOME_CURRENCY } from "@/domain/rates";
import { daySummary, totalNote } from "@/domain/routing";
import { canOnTrip } from "@/domain/trip-permissions";
import { localToday } from "@/domain/trips";
import { conditionLabel, weatherStations } from "@/domain/weather";
import { useUser } from "@/features/auth/session";
import { RouteAttribution } from "@/features/itinerary/route-attribution";
import { useDayWeather } from "@/features/itinerary/use-day-weather";
import { useRouteUpdates } from "@/features/itinerary/use-route-updates";
import { MapCanvas } from "@/features/map/map-canvas";
import { PhotoImage } from "@/features/media/photo";
import { WeatherCard } from "@/features/weather/weather-card";
import {
  formatDate,
  formatMoney,
  formatRange,
  formatShortDay,
  formatTime,
} from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { photoByPath } from "@/services/data/media";
import type { TripWithRole } from "@/services/data/trips";
import { appointmentsOn, loadTripData, type TripData } from "./trip-data";

/** So viele Tage zeigt der Zeitstrahl, beginnend mit gestern. */
const TIMELINE_DAYS = 6;

/** Kachel; der Pfeil oben rechts führt in den Bereich. */
export function Tile({
  title,
  href,
  className = "",
  children,
}: {
  title: string;
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={`relative flex min-w-0 flex-col gap-2 rounded-2xl bg-card p-4 hover:bg-accent ${className}`}
    >
      <h3 className="font-sans text-sm font-normal tracking-normal text-muted-foreground">
        <Link href={href} className="after:absolute after:inset-0">
          {title}
        </Link>
      </h3>
      <ChevronRight
        aria-hidden
        className="absolute top-4 right-3 size-4 text-muted-foreground"
      />
      {children}
    </section>
  );
}

export function Meter({
  value,
  max,
  label,
}: {
  value: number;
  max: number;
  label: string;
}) {
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className="h-1.5 overflow-hidden rounded-full bg-muted"
    >
      <div
        className="h-full bg-primary"
        style={{
          width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%`,
        }}
      />
    </div>
  );
}

const big = "font-display text-3xl leading-none font-bold break-words";

function countryName(code: string) {
  try {
    return new Intl.DisplayNames(["de"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Titelbild der Reise, sonst die gezeichneten Palmen, mit dem Namen darauf. */
export function Hero({ trip }: { trip: TripWithRole }) {
  const photo = useQuery(`cover:${trip.id}:${trip.cover_path}`, async () =>
    trip.cover_path ? photoByPath(trip.cover_path) : null,
  );
  return (
    <header className="relative -mx-4 -mt-5 h-64 overflow-hidden md:mx-0 md:mt-0 md:rounded-2xl">
      {photo.data ? (
        <PhotoImage
          photo={photo.data}
          alt={`Titelbild von ${trip.name}`}
          className="size-full object-cover"
        />
      ) : (
        <PalmHeader className="size-full" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent to-60%" />
      <div className="absolute right-4 bottom-2 left-4">
        <h1 className="break-words">{trip.name}</h1>
        <p className="mt-1">{formatRange(trip.start_date, trip.end_date)}</p>
      </div>
    </header>
  );
}

function DayBar({ data, today }: { data: TripData; today: string }) {
  const { days } = data.plan;
  if (days.length === 0) return null;
  return (
    <ol
      aria-label="Fortschritt der Reise"
      className="-mt-2 flex gap-1 text-xs text-muted-foreground"
    >
      {days.map((day) => (
        <li
          key={day.id}
          className={`min-w-0 flex-1 ${day.date === today ? "font-semibold text-signal" : ""}`}
        >
          <span
            aria-hidden
            className={`block h-1.5 rounded-full ${day.date < today ? "bg-primary" : day.date === today ? "bg-signal" : "bg-muted"}`}
          />
          {days.length <= 7 && (
            <span className="mt-1 block truncate">
              {formatShortDay(day.date)}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

function Stats({
  data,
  progress,
  today,
  base,
  tripId,
}: {
  data: TripData;
  progress: Progress;
  today: string;
  base: string;
  tripId: string;
}) {
  const total = data.legs.reduce((sum, l) => sum + l.meters, 0);
  const driven = drivenMeters(data.legs, data.driven, today);
  const upcoming = progress.phase === "upcoming";
  const [title, value, note] = upcoming
    ? [
        "Bis zur Abfahrt",
        String(progress.daysUntilStart ?? "–"),
        progress.daysUntilStart === 1 ? "Tag" : "Tage",
      ]
    : progress.today
      ? ["Verbleibende Tage", String(daysLeft(progress)), "mit heute"]
      : [
          "Dauer",
          progress.total ? String(progress.total) : "–",
          progress.phase === "past" ? "Tage, Reise beendet" : "Tage",
        ];
  return (
    <div className="grid grid-cols-2 gap-3">
      <Tile title={title} href={`${base}/planung`}>
        <p className={`${big} text-primary`}>{value}</p>
        <p className="text-sm text-muted-foreground">{note}</p>
      </Tile>
      <Tile
        title={`Gefahren${totalNote(data.legs)}`}
        href={`/karte?reise=${tripId}`}
      >
        <p className={`${big} text-primary`}>
          {total ? formatDistance(driven) : "–"}
        </p>
        <p className="text-sm text-muted-foreground">
          {total ? `von ${formatDistance(total)}` : "Noch keine Strecke"}
        </p>
        {total > 0 && (
          <Meter value={driven} max={total} label="Gefahrene Strecke" />
        )}
      </Tile>
    </div>
  );
}

const via = (data: TripData, dayId: string) =>
  data.plan.places
    .filter((p) => p.dayId === dayId && p.status !== "discarded")
    .map((p) => p.name);

export const legRoute = (data: TripData, i: number) =>
  [...new Set([data.legs[i]?.fromId, data.legs[i]?.toId])]
    .map((id) => id && data.names.get(id))
    .filter(Boolean)
    .join(" → ");

/** Die heutige Etappe mit Wetter, Übernachtung und nächstem Termin. */
function TodayBlock({
  trip,
  data,
  today,
}: {
  trip: TripWithRole;
  data: TripData;
  today: string;
}) {
  const weather = useDayWeather(trip.id, data.legs, today);
  const index = data.plan.days.findIndex((d) => d.date === today);
  const day = data.plan.days[index];
  const base = `/reisen/${trip.id}`;
  if (!day) return null;
  const leg = data.legs[index];
  const forecast = weather.get(day.id)?.day;
  const night =
    day.overnight_place_id && data.names.get(day.overnight_place_id);
  const next = appointmentsOn(data, today)[0];
  const stops = via(data, day.id);
  const small = "min-w-0 rounded-2xl bg-card p-3 text-sm";
  return (
    <section aria-label="Heute" className="flex flex-col gap-3">
      <h2>Heute, Tag {index + 1}</h2>
      <Link
        href={`${base}/planung?tag=${index + 1}`}
        className="block rounded-2xl bg-signal p-4 text-background"
      >
        <span className="block font-display text-2xl font-bold break-words">
          {day.title || legRoute(data, index) || formatDate(day.date)}
        </span>
        <span className="block text-sm break-words">
          {[legRoute(data, index), leg.meters > 0 && daySummary(leg)]
            .filter(Boolean)
            .join(", ")}
        </span>
        {stops.length > 0 && (
          <span className="block text-sm break-words opacity-80">
            über {stops.join(", ")}
          </span>
        )}
      </Link>
      <div className="grid grid-cols-3 gap-3">
        <div className={small}>
          <CloudRain aria-hidden className="mb-2 size-6 text-primary" />
          <b className="block text-lg">
            {forecast?.maxC == null ? "–" : `${Math.round(forecast.maxC)}°`}
          </b>
          <span className="text-muted-foreground">
            {forecast ? conditionLabel(forecast.code) : "Keine Vorhersage"}
          </span>
        </div>
        <div className={small}>
          <Bed aria-hidden className="mb-2 size-6 text-primary" />
          <b className="block break-words">{night || "offen"}</b>
          <span className="text-muted-foreground">Übernachtung</span>
        </div>
        <Link href={`${base}/buchungen`} className={small}>
          <Ticket aria-hidden className="mb-2 size-6 text-primary" />
          <b className="block text-lg">
            {next ? formatTime(next.starts_at!) : "–"}
          </b>
          <span className="break-words text-muted-foreground">
            {next?.title ?? "Kein Termin"}
          </span>
        </Link>
      </div>
    </section>
  );
}

function Timeline({
  data,
  today,
  base,
}: {
  data: TripData;
  today: string;
  base: string;
}) {
  const { days } = data.plan;
  const current = days.findIndex((d) => d.date >= today);
  const from = Math.max(
    0,
    Math.min(
      current < 0 ? days.length : current - 1,
      days.length - TIMELINE_DAYS,
    ),
  );
  const shown = days.slice(from, from + TIMELINE_DAYS);
  return (
    <Tile title="Zeitstrahl" href={`${base}/planung`}>
      {days.length === 0 && (
        <p className="text-muted-foreground">Noch keine Reisetage.</p>
      )}
      <ol className="spine">
        {shown.map((day, i) => {
          const index = from + i;
          const leg = data.legs[index];
          return (
            <li key={day.id} data-end={day.date <= today}>
              <span
                className={`block font-medium break-words ${day.date === today ? "text-signal" : ""}`}
              >
                {formatShortDay(day.date)} {day.title || `Tag ${index + 1}`}
              </span>
              <span className="block text-sm break-words text-muted-foreground">
                {[legRoute(data, index), leg.meters > 0 && daySummary(leg)]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </li>
          );
        })}
      </ol>
      {days.length > shown.length && (
        <p className="text-sm text-muted-foreground">
          {days.length} Tage insgesamt
        </p>
      )}
    </Tile>
  );
}

function Countries({
  trip,
  data,
  today,
}: {
  trip: TripWithRole;
  data: TripData;
  today: string;
}) {
  const list = tripCountries(trip.country_codes, data.countries, today);
  if (list.length === 0) return null;
  const visited = list.filter((c) => c.visited).length;
  return (
    <Tile title="Länder" href={`/reisen/${trip.id}`}>
      <ul className="flex flex-wrap gap-2">
        {list.map((c) => (
          <li
            key={c.code}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${c.visited ? "bg-primary text-primary-foreground" : "bg-muted"}`}
          >
            {c.visited && "✓ "}
            {countryName(c.code)}
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        {visited} von {list.length} bereist
      </p>
    </Tile>
  );
}

export const spentText = (trip: TripWithRole, data: TripData) => {
  const sum = summarize(data.expenses, HOME_CURRENCY);
  const money = (value: number) => formatMoney(value, HOME_CURRENCY);
  const spent = sum.shared + sum.personal;
  const booked = data.booked.total;
  const budget = tripBudget(trip);
  return {
    used: spent + booked,
    budget,
    unconverted: sum.unconverted.length + data.booked.unconverted,
    text:
      `${money(spent)} ausgegeben` +
      (booked > 0 ? `, ${money(booked)} gebucht` : "") +
      (budget !== null ? ` von ${money(budget)} Budget` : ""),
  };
};

function Figures({ trip, data }: { trip: TripWithRole; data: TripData }) {
  const base = `/reisen/${trip.id}`;
  const costs = spentText(trip, data);
  const open = data.todos.filter((t) => !t.done);
  const waiting = data.bookings.filter((b) => b.status !== "confirmed").length;
  return (
    <div className="grid grid-cols-2 gap-3 [&>:last-child:nth-child(odd)]:col-span-2">
      <Tile title="Kosten" href={`${base}/budget`}>
        <p className={big}>{formatMoney(costs.used, HOME_CURRENCY)}</p>
        <p className="text-sm text-muted-foreground">{costs.text}</p>
        {costs.budget !== null && costs.budget > 0 && (
          <Meter
            value={costs.used}
            max={costs.budget}
            label="Verbrauchtes Budget"
          />
        )}
        {costs.unconverted > 0 && (
          <p className="text-sm text-muted-foreground">
            Ohne Wechselkurs nicht mitgerechnet: {costs.unconverted}
          </p>
        )}
      </Tile>
      <Tile title="Buchungen" href={`${base}/buchungen`}>
        <p className={big}>{data.bookings.length}</p>
        <p className="text-sm text-muted-foreground">
          {data.bookings.length === 0
            ? "Noch keine Buchungen"
            : waiting
              ? `${waiting} noch zu buchen`
              : "alle gebucht"}
        </p>
      </Tile>
      {!packingDone(data.packing) && (
        <Tile title="Packliste" href={`${base}/packliste`}>
          <p className={big}>
            {data.packing.length
              ? `${doneCount(data.packing)}/${data.packing.length}`
              : "–"}
          </p>
          <p className="text-sm text-muted-foreground">
            {data.packing.length
              ? `${doneCount(data.packing)} von ${data.packing.length} gepackt`
              : "Noch leer."}
          </p>
          {data.packing.length > 0 && (
            <Meter
              value={doneCount(data.packing)}
              max={data.packing.length}
              label="Gepackt"
            />
          )}
        </Tile>
      )}
      <Tile title="Offene Punkte" href={`${base}/offen`}>
        <p className={big}>{open.length}</p>
        <p className="text-sm break-words text-muted-foreground">
          {open.length === 0
            ? "Nichts offen."
            : open
                .slice(0, 3)
                .map((t) => t.title)
                .join(", ")}
        </p>
      </Tile>
    </div>
  );
}

export function LinkRows({
  rows,
}: {
  rows: { title: string; value: string; href: string }[];
}) {
  return (
    <ul className="divide-y rounded-2xl bg-card">
      {rows.map((row) => (
        <li key={row.title}>
          <Link
            href={row.href}
            className="flex min-h-12 items-center gap-3 px-4 py-2 hover:bg-accent"
          >
            <span className="font-semibold">{row.title}</span>
            <span className="ml-auto min-w-0 text-right text-sm break-words text-muted-foreground">
              {row.value}
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Lädt die Reisedaten und rechnet dabei fehlende Routen nach. */
export function useTripData(trip: TripWithRole) {
  const user = useUser();
  const query = useQuery(`overview:${trip.id}`, () =>
    loadTripData(user.id, trip.id),
  );
  useRouteUpdates(
    trip.id,
    query.data?.legs,
    canOnTrip(trip.role, "trip:edit-content"),
    undefined,
    query.data?.transfers,
  );
  return query;
}

/** Dashboard einer Reise: Heute und die ganze Reise auf einen Blick. */
export function TripDashboard({ trip }: { trip: TripWithRole }) {
  const router = useRouter();
  const query = useTripData(trip);
  const today = localToday();
  const progress = tripProgress(trip, today);

  if (query.error && !query.data) {
    return <ErrorState error={query.error} onRetry={query.reload} />;
  }
  if (!query.data) return <Loading />;
  const data = query.data;
  const base = `/reisen/${trip.id}`;

  return (
    <div className="flex flex-col gap-4">
      {progress.today && <DayBar data={data} today={today} />}
      <Stats
        data={data}
        progress={progress}
        today={today}
        base={base}
        tripId={trip.id}
      />
      {progress.today && <TodayBlock trip={trip} data={data} today={today} />}

      <h2>Die Reise</h2>
      <section
        aria-label="Route"
        className="flex flex-col gap-3 rounded-2xl bg-card p-3"
      >
        <MapCanvas
          places={data.mapPlaces}
          lines={data.lines}
          selectedId={null}
          position={null}
          fitKey={trip.id}
          heightClass="h-64 lg:h-96"
          onSelect={(id) => router.push(`/orte/${id}`)}
          onCenter={() => {}}
        />
        {data.legs.some((l) => l.road) && <RouteAttribution />}
        <Link href={`/karte?reise=${trip.id}`} className="py-1 underline">
          Große Karte
        </Link>
        {trip.description && (
          <p className="max-w-prose text-sm whitespace-pre-line">
            {trip.description}
          </p>
        )}
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <Countries trip={trip} data={data} today={today} />
          <Timeline data={data} today={today} base={base} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Figures trip={trip} data={data} />
          <WeatherCard
            tripId={trip.id}
            today={today}
            stations={weatherStations(data.legs, data.coordinates, today).map(
              (s) => ({
                ...s,
                name: data.names.get(s.placeId) ?? "Ohne Namen",
              }),
            )}
          />
          <LinkRows
            rows={[
              {
                title: "Entdecken",
                value: "Sehenswertes an der Strecke",
                href: `${base}/sehenswuerdigkeiten`,
              },
              {
                title: "Fahrzeug",
                value: "Maße und Verbrauch",
                href: "/fahrzeug",
              },
              {
                title: "Journal",
                value:
                  data.journal === 1 ? "1 Eintrag" : `${data.journal} Einträge`,
                href: `${base}/journal`,
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}

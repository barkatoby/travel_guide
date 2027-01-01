"use client";

import { Bed, CloudRain, Map as MapIcon } from "lucide-react";
import Link from "next/link";
import {
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
} from "@/components/states";
import { buttonVariants } from "@/components/ui/button";
import { doneCount } from "@/domain/checklist";
import { packingDone } from "@/domain/dashboard";
import { formatDistance } from "@/domain/geo";
import { tripProgress } from "@/domain/overview";
import { daySummary } from "@/domain/routing";
import { localToday } from "@/domain/trips";
import { conditionLabel } from "@/domain/weather";
import { OffroadHint } from "@/features/itinerary/offroad-hint";
import { useDayWeather } from "@/features/itinerary/use-day-weather";
import { NewTripButton } from "@/features/trips/trip-list";
import { appointmentsOn, type TripData } from "@/features/trips/trip-data";
import {
  legRoute,
  LinkRows,
  spentText,
  useTripData,
} from "@/features/trips/trip-dashboard";
import { useCurrentTrip } from "@/features/trips/use-current-trip";
import { formatDateTime, formatDay } from "@/lib/format";
import type { TripWithRole } from "@/services/data/trips";

/** „Heute“: die Tagesetappe der laufenden oder nächsten Reise. */
export function Today() {
  const { data, trip, error, reload } = useCurrentTrip();
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  if (!trip) {
    return (
      <>
        <PageHeader title="Heute" />
        <EmptyState title="Keine Reise geplant">
          <NewTripButton />
        </EmptyState>
      </>
    );
  }
  return <TripToday trip={trip} />;
}

function TripToday({ trip }: { trip: TripWithRole }) {
  const query = useTripData(trip);
  if (query.error && !query.data) {
    return <ErrorState error={query.error} onRetry={query.reload} />;
  }
  if (!query.data) return <Loading />;
  return <Stage trip={trip} data={query.data} />;
}

function Stage({ trip, data }: { trip: TripWithRole; data: TripData }) {
  const today = localToday();
  const progress = tripProgress(trip, today);
  const weather = useDayWeather(trip.id, data.legs, today);
  const base = `/reisen/${trip.id}`;
  // Vor der Reise steht der erste Tag da.
  const index = data.plan.days.findIndex((d) => d.date >= today);
  const day = data.plan.days[index];
  const leg = day && data.legs[index];
  const forecast = day && weather.get(day.id)?.day;
  const night =
    day?.overnight_place_id && data.names.get(day.overnight_place_id);
  const appointments = appointmentsOn(data, today);
  const tomorrow = data.plan.days[index + 1];
  const costs = spentText(trip, data);
  const open = data.todos.filter((t) => !t.done).length;

  const headline = progress.today
    ? `${formatDay(today)}, Tag ${progress.today} von ${progress.total}`
    : progress.daysUntilStart === 1
      ? "Morgen geht es los"
      : progress.daysUntilStart
        ? `Start in ${progress.daysUntilStart} Tagen`
        : progress.phase === "past"
          ? "Reise beendet"
          : "Noch ohne Termin";

  const stations = day
    ? [
        ["Start", leg.fromId && data.names.get(leg.fromId)],
        ...data.plan.places
          .filter((p) => p.dayId === day.id && p.status !== "discarded")
          .map((p) => ["Zwischenstopp", p.name]),
        ["Ziel", leg.toId && data.names.get(leg.toId)],
      ].filter(([, name], i, all) => name && all[i - 1]?.[1] !== name)
    : [];

  return (
    <>
      <PageHeader title="Heute" meta={`${trip.name}. ${headline}`} />
      {day ? (
        <section
          aria-label="Etappe"
          className="flex flex-col gap-3 rounded-2xl border-l-4 border-l-signal bg-card p-4"
        >
          <div>
            <h2 className="break-words">
              {day.title || legRoute(data, index)}
            </h2>
            <p className="text-sm text-muted-foreground">
              {[
                day.date !== today && formatDay(day.date),
                leg.meters > 0 && daySummary(leg),
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>
          <ol className="spine">
            {stations.map(([kind, name], i) => (
              <li key={i} data-end={kind !== "Zwischenstopp"}>
                <span className="block font-semibold break-words">{name}</span>
                <span className="block text-sm text-muted-foreground">
                  {kind}
                </span>
              </li>
            ))}
          </ol>
          <OffroadHint day={leg} />
          <div className="grid grid-cols-2 gap-2 text-sm">
            <p className="flex items-center gap-2 rounded-xl bg-muted p-3">
              <Bed aria-hidden className="size-5 shrink-0 text-primary" />
              <span className="min-w-0">
                <b className="block break-words">{night || "offen"}</b>
                Übernachtung
              </span>
            </p>
            <p className="flex items-center gap-2 rounded-xl bg-muted p-3">
              <CloudRain aria-hidden className="size-5 shrink-0 text-primary" />
              <span className="min-w-0">
                <b className="block">
                  {forecast?.maxC == null
                    ? "–"
                    : `${Math.round(forecast.minC ?? 0)} / ${Math.round(forecast.maxC)}°`}
                </b>
                {forecast ? conditionLabel(forecast.code) : "Keine Vorhersage"}
              </span>
            </p>
          </div>
          {appointments.length > 0 && (
            <ul className="text-sm">
              {appointments.map((e) => (
                <li key={e.id} className="break-words">
                  {formatDateTime(e.starts_at!)}: {e.title}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/karte?reise=${trip.id}`}
              className={buttonVariants({ className: "flex-1" })}
            >
              <MapIcon aria-hidden /> Auf der Karte zeigen
            </Link>
            <Link
              href={`${base}/planung?tag=${index + 1}`}
              className={buttonVariants({ variant: "outline" })}
            >
              Tag öffnen
            </Link>
          </div>
        </section>
      ) : (
        <p className="text-muted-foreground">
          {progress.phase === "past"
            ? "Die Reise ist vorbei."
            : "Noch keine Reisetage."}
        </p>
      )}
      <LinkRows
        rows={[
          ...(tomorrow
            ? [
                {
                  title: "Danach",
                  value: [
                    tomorrow.title || legRoute(data, index + 1),
                    data.legs[index + 1].meters > 0 &&
                      formatDistance(data.legs[index + 1].meters),
                  ]
                    .filter(Boolean)
                    .join(", "),
                  href: `${base}/planung?tag=${index + 2}`,
                },
              ]
            : []),
          {
            title: "Buchungen",
            value: data.bookings.length
              ? `${data.bookings.length} eingetragen`
              : "keine",
            href: `${base}/buchungen`,
          },
          { title: "Kosten", value: costs.text, href: `${base}/budget` },
          ...(packingDone(data.packing)
            ? []
            : [
                {
                  title: "Packliste",
                  value: data.packing.length
                    ? `${doneCount(data.packing)} von ${data.packing.length} gepackt`
                    : "noch leer",
                  href: `${base}/packliste`,
                },
              ]),
          {
            title: "Offene Punkte",
            value: open ? `${open} offen` : "nichts offen",
            href: `${base}/offen`,
          },
        ]}
      />
    </>
  );
}

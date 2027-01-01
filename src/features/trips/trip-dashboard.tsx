"use client";

import Link from "next/link";
import { tripBudget } from "@/domain/budget-plan";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { CollapsibleCard } from "@/components/collapsible-card";
import { ErrorState, Loading } from "@/components/states";
import { addByCategory, categoryLabel, summarize } from "@/domain/budget";
import { doneCount } from "@/domain/checklist";
import { formatDistance } from "@/domain/geo";
import {
  metersUntil,
  nextDestination,
  stations,
  tripProgress,
  type Leg,
  type Progress,
} from "@/domain/overview";
import { daySummary, totalNote } from "@/domain/routing";
import { HOME_CURRENCY } from "@/domain/rates";
import { BOOKING_KINDS, BOOKING_STATUS, label } from "@/domain/travel-modules";
import { canOnTrip } from "@/domain/trip-permissions";
import { localToday } from "@/domain/trips";
import { weatherStations } from "@/domain/weather";
import { useUser } from "@/features/auth/session";
import { RouteAttribution } from "@/features/itinerary/route-attribution";
import { useRouteUpdates } from "@/features/itinerary/use-route-updates";
import { MapCanvas } from "@/features/map/map-canvas";
import { dayLines, visibleLines, visiblePlaces } from "@/features/map/map-data";
import { WeatherCard } from "@/features/weather/weather-card";
import {
  formatDate,
  formatDateTime,
  formatDay,
  formatInEuro,
  formatMoney,
} from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { getLatestRates } from "@/services/rates/client";
import { listChecklist } from "@/services/data/checklist";
import { getBookedCosts } from "@/services/data/booked";
import { listExpenses } from "@/services/data/expenses";
import {
  listActivities,
  listBookings,
  type Booking,
} from "@/services/data/modules";
import { listCategories } from "@/services/data/places";
import { getTripDistances } from "@/services/data/trip-distances";
import { OffroadHint } from "@/features/itinerary/offroad-hint";
import type { TripWithRole } from "@/services/data/trips";

async function load(userId: string, tripId: string) {
  const [trip, categories, bookings, activities, expenses, packing, todos] =
    await Promise.all([
      getTripDistances(userId, tripId),
      listCategories(),
      listBookings(tripId),
      listActivities(tripId),
      listExpenses(tripId),
      listChecklist(tripId, "packing"),
      listChecklist(tripId, "todo"),
    ]);
  const { plan, places, coordinates, routes, distances: legs } = trip;
  const keys = new Map(categories.map((c) => [c.id, c.key]));
  const mapped = places.map((p) => ({
    ...p,
    categoryKey: keys.get(p.category_id ?? "") ?? null,
  }));
  return {
    plan,
    legs,
    transfers: trip.transfers,
    coordinates,
    names: new Map(places.map((p) => [p.id, p.name])),
    mapPlaces: visiblePlaces(mapped, {
      tripId,
      hiddenCategories: [],
      text: "",
      radiusKm: null,
      center: null,
    }),
    // Dieselben Etappen wie bei den Kilometern.
    lines: visibleLines(
      dayLines(legs, tripId),
      routes,
      tripId,
      ["days", "transfer", "planned", "alternative", "actual"],
      [],
      trip.transfers.map(({ path }) => ({ tripId, path })),
    ),
    bookings: bookings.filter((b) => b.status !== "cancelled"),
    activities,
    expenses,
    booked: await getBookedCosts(bookings, expenses),
    packing,
    todos,
  };
}

type Data = Awaited<ReturnType<typeof load>>;

/** Tag einer Zeitangabe in der Zeitzone des Geräts. */
const dayOf = (iso: string) => localToday(new Date(iso));

function Card({
  title,
  href,
  link,
  className = "",
  children,
}: {
  title: string;
  href?: string;
  link?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={`flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4 ${className}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl">{title}</h2>
        {href && (
          <Link href={href} className="shrink-0 py-2 text-sm underline">
            {link}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** Kennzahl als Kachel; ein Tipp auf die ganze Fläche öffnet den Bereich. */
function Stat({
  name,
  value,
  href,
}: {
  name: string;
  value: string;
  href: string;
}) {
  return (
    <div className="relative flex min-w-0 flex-col rounded-xl border bg-card px-4 py-3 hover:bg-accent">
      <dt className="text-sm text-muted-foreground">{name}</dt>
      <dd className="font-display text-xl font-medium break-words text-primary">
        <Link
          href={href}
          aria-label={`${name}: ${value}`}
          className="after:absolute after:inset-0 after:rounded-xl"
        >
          {value}
        </Link>
      </dd>
    </div>
  );
}

function headline(progress: Progress) {
  if (progress.today) return `Reisetag ${progress.today} von ${progress.total}`;
  if (progress.daysUntilStart === 1) return "Morgen geht es los";
  if (progress.daysUntilStart) {
    return `Start in ${progress.daysUntilStart} Tagen`;
  }
  return progress.phase === "past" ? "Reise beendet" : "Noch ohne Termin";
}

function Today({
  trip,
  data,
  progress,
  today,
}: {
  trip: TripWithRole;
  data: Data;
  progress: Progress;
  today: string;
}) {
  const base = `/reisen/${trip.id}`;
  const day = data.plan.days.find((d) => d.date === today);
  const leg = data.legs.find((l) => l.date === today);
  const to = leg?.toId && leg.toId !== leg.fromId && data.names.get(leg.toId);
  const appointments = [...data.bookings, ...data.activities]
    .filter((e) => e.starts_at && dayOf(e.starts_at) === today)
    .sort((a, b) => a.starts_at!.localeCompare(b.starts_at!));

  return (
    <Card title="Heute" className="border-l-4 border-l-signal">
      <p className="text-lg font-medium">
        {headline(progress)}
        {progress.today && `, ${formatDay(today)}`}
      </p>
      {day?.title && <p>{day.title}</p>}
      {to && (
        <p>
          Fahrt nach {to}
          {leg.meters > 0 && ` (${daySummary(leg)})`}
        </p>
      )}
      {leg && <OffroadHint day={leg} />}
      {appointments.length > 0 && (
        <ul>
          {appointments.map((e) => (
            <li key={e.id}>
              {formatDateTime(e.starts_at!)}: {e.title}
            </li>
          ))}
        </ul>
      )}
      {progress.today && !to && appointments.length === 0 && (
        <p className="text-muted-foreground">Für heute ist nichts geplant.</p>
      )}
      <p>
        {progress.today ? (
          <Link href={`${base}/planung`} className="underline">
            Tagesplan öffnen
          </Link>
        ) : progress.phase === "past" ? (
          <Link href={`${base}/journal`} className="underline">
            Journal ansehen
          </Link>
        ) : (
          <Link href={`${base}/packliste`} className="underline">
            Zur Packliste
          </Link>
        )}
      </p>
    </Card>
  );
}

function Days({
  trip,
  data,
  today,
}: {
  trip: TripWithRole;
  data: Data;
  today: string;
}) {
  const base = `/reisen/${trip.id}`;
  const route = (leg: Leg) => {
    const names = [...new Set([leg.fromId, leg.toId])]
      .map((id) => id && data.names.get(id))
      .filter(Boolean);
    return names.join(" → ");
  };
  // Zugeklappt steht der heutige oder nächste Reisetag da.
  const next = data.plan.days.findIndex((d) => d.date >= today);
  return (
    <CollapsibleCard
      name="days"
      title="Tagesplan"
      summary={
        next < 0
          ? `${data.plan.days.length} Reisetage`
          : [
              `Tag ${next + 1}`,
              data.plan.days[next].title,
              formatDate(data.plan.days[next].date),
              route(data.legs[next]),
            ]
              .filter(Boolean)
              .join(" · ")
      }
      action={
        <Link
          href={`${base}/planung`}
          className="shrink-0 py-2 text-sm underline"
        >
          Bearbeiten und Details
        </Link>
      }
    >
      {data.plan.days.length === 0 ? (
        <p className="text-muted-foreground">
          Noch keine Reisetage. Lege sie im Tagesplan an.
        </p>
      ) : (
        <ol className="spine">
          {data.plan.days.map((day, i) => {
            const leg = data.legs[i];
            const tags = data.bookings.filter(
              (b) =>
                b.trip_day_id === day.id ||
                (b.starts_at && dayOf(b.starts_at) === day.date),
            );
            return (
              <li key={day.id} data-end={day.date === today}>
                <Link
                  href={`${base}/planung#tag-${i + 1}`}
                  aria-current={day.date === today ? "date" : undefined}
                  className="block rounded-lg px-2 py-1 hover:bg-accent aria-[current=date]:bg-accent"
                >
                  <span className="font-medium break-words">
                    Tag {i + 1}
                    {day.title && `: ${day.title}`}
                  </span>
                  <span className="block text-sm break-words text-muted-foreground">
                    {[formatDate(day.date), route(leg), daySummary(leg)]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {tags.map((b) => (
                    <span
                      key={b.id}
                      className="mt-1 mr-1 inline-block rounded-full bg-secondary px-2 text-xs"
                    >
                      {label(BOOKING_KINDS, b.kind)}
                    </span>
                  ))}
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </CollapsibleCard>
  );
}

function Appointments({
  trip,
  bookings,
}: {
  trip: TripWithRole;
  bookings: Booking[];
}) {
  const currencies = [
    ...new Set(bookings.flatMap((b) => b.currency ?? [])),
  ].sort();
  const rates = useQuery(`rates:${currencies}`, () =>
    getLatestRates(currencies),
  );
  const sections = [
    ["Gebucht", bookings.filter((b) => b.status === "confirmed")],
    ["Noch zu buchen", bookings.filter((b) => b.status !== "confirmed")],
  ] as const;
  return (
    <Card
      title="Termine"
      href={`/reisen/${trip.id}/buchungen`}
      link="Alle Buchungen"
    >
      {bookings.length === 0 && (
        <p className="text-muted-foreground">Noch keine Buchungen.</p>
      )}
      {sections.map(
        ([name, list]) =>
          list.length > 0 && (
            <div key={name}>
              <h3>{name}</h3>
              <ul className="divide-y">
                {list.map((b) => (
                  <li key={b.id} className="py-2">
                    <p className="font-medium break-words">{b.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {[
                        b.starts_at
                          ? formatDateTime(b.starts_at)
                          : "Ohne Termin",
                        b.status !== "confirmed" && BOOKING_STATUS[b.status],
                        b.price !== null &&
                          formatInEuro(
                            Number(b.price),
                            b.currency ?? HOME_CURRENCY,
                            rates.data?.[b.currency ?? HOME_CURRENCY] ?? null,
                            true,
                          ),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ),
      )}
    </Card>
  );
}

function Costs({ trip, data }: { trip: TripWithRole; data: Data }) {
  const sum = summarize(data.expenses, HOME_CURRENCY);
  const money = (value: number) => formatMoney(value, HOME_CURRENCY);
  const booked = data.booked.total;
  const spent = sum.shared + sum.personal;
  const used = spent + booked;
  const byCategory = addByCategory(sum.byCategory, data.booked.byCategory);
  const budget = tripBudget(trip);
  return (
    <Card title="Kosten" href={`/reisen/${trip.id}/budget`} link="Zum Budget">
      <p>
        {money(spent)} ausgegeben
        {booked > 0 && `, ${money(booked)} gebucht`}
        {budget !== null && ` von ${money(budget)} Budget`}
      </p>
      {budget !== null && budget > 0 && (
        <div
          role="meter"
          aria-label="Verbrauchtes Budget"
          aria-valuemin={0}
          aria-valuemax={budget}
          aria-valuenow={Math.min(used, budget)}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full bg-primary"
            style={{
              width: `${Math.min(100, (used / budget) * 100)}%`,
            }}
          />
        </div>
      )}
      {byCategory.length > 0 && (
        <dl className="grid grid-cols-[1fr_max-content] gap-x-4 gap-y-1 text-sm">
          {byCategory.map(([key, value]) => (
            <div key={key} className="contents">
              <dt>{categoryLabel(key)}</dt>
              <dd className="text-right">{money(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {sum.unconverted.length + data.booked.unconverted > 0 && (
        <p className="text-sm text-muted-foreground">
          Ohne Wechselkurs nicht mitgerechnet:{" "}
          {sum.unconverted.length + data.booked.unconverted}
        </p>
      )}
    </Card>
  );
}

/** Übersicht einer Reise: Stand, heute, Karte, Route, Tage, Termine, Kosten. */
export function TripDashboard({ trip }: { trip: TripWithRole }) {
  const user = useUser();
  const router = useRouter();
  const query = useQuery(`overview:${trip.id}`, () => load(user.id, trip.id));
  useRouteUpdates(
    trip.id,
    query.data?.legs,
    canOnTrip(trip.role, "trip:edit-content"),
    undefined,
    query.data?.transfers,
  );
  const today = localToday();
  const progress = tripProgress(trip, today);
  const route = useMemo(
    () =>
      query.data
        ? stations(query.data.legs)
            .map((id) => query.data!.names.get(id))
            .filter(Boolean)
        : [],
    [query.data],
  );

  if (query.error && !query.data) {
    return <ErrorState error={query.error} onRetry={query.reload} />;
  }
  if (!query.data) return <Loading />;
  const data = query.data;
  const base = `/reisen/${trip.id}`;
  const total = data.legs.reduce((sum, l) => sum + l.meters, 0);
  const destination = nextDestination(data.legs, today);
  const spent = summarize(data.expenses, HOME_CURRENCY);
  const open = data.todos.filter((t) => !t.done);

  return (
    <>
      <dl
        aria-label="Stand der Reise"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <Stat
          href={`${base}/planung`}
          name={progress.today ? "Verbleibende Tage" : "Dauer"}
          value={
            progress.today
              ? String(progress.remaining)
              : progress.total
                ? `${progress.total} ${progress.total === 1 ? "Tag" : "Tage"}`
                : "–"
          }
        />
        <Stat
          name="Nächstes Ziel"
          href={destination ? `/orte/${destination}` : `${base}/planung`}
          value={(destination && data.names.get(destination)) || "–"}
        />
        <Stat
          href={`/karte?reise=${trip.id}`}
          name={
            (progress.today ? "Strecke bis heute" : "Strecke") +
            totalNote(
              progress.today
                ? data.legs.filter((l) => l.date <= today)
                : data.legs,
            )
          }
          value={
            total === 0
              ? "–"
              : progress.today
                ? `${formatDistance(metersUntil(data.legs, today))} von ${formatDistance(total)}`
                : formatDistance(total)
          }
        />
        <Stat
          name="Kosten"
          href={`${base}/budget`}
          value={formatMoney(
            spent.shared + spent.personal + data.booked.total,
            HOME_CURRENCY,
          )}
        />
      </dl>

      <Today trip={trip} data={data} progress={progress} today={today} />

      <Card title="Karte" href={`/karte?reise=${trip.id}`} link="Große Karte">
        <MapCanvas
          places={data.mapPlaces}
          lines={data.lines}
          selectedId={null}
          position={null}
          fitKey={trip.id}
          heightClass="h-80 lg:h-[28rem]"
          onSelect={(id) => router.push(`/orte/${id}`)}
          onCenter={() => {}}
        />
        {data.legs.some((l) => l.road) && <RouteAttribution />}
        {route.length > 1 && (
          <p className="text-sm break-words">
            <span className="text-muted-foreground">Route: </span>
            {route.join(" → ")}
          </p>
        )}
        {trip.description && (
          <p className="max-w-prose text-sm whitespace-pre-line">
            {trip.description}
          </p>
        )}
      </Card>

      <WeatherCard
        tripId={trip.id}
        today={today}
        stations={weatherStations(data.legs, data.coordinates, today).map(
          (s) => ({ ...s, name: data.names.get(s.placeId) ?? "Ohne Namen" }),
        )}
      />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Days trip={trip} data={data} today={today} />
        <div className="flex min-w-0 flex-col gap-4">
          <Appointments trip={trip} bookings={data.bookings} />
          <Costs trip={trip} data={data} />
          <Card title="Packliste" href={`${base}/packliste`} link="Öffnen">
            <p className="text-muted-foreground">
              {data.packing.length
                ? `${doneCount(data.packing)} von ${data.packing.length} gepackt`
                : "Noch leer."}
            </p>
          </Card>
          <Card title="Offene Punkte" href={`${base}/offen`} link="Öffnen">
            {open.length === 0 ? (
              <p className="text-muted-foreground">Nichts offen.</p>
            ) : (
              <ul className="list-disc pl-5">
                {open.slice(0, 4).map((t) => (
                  <li key={t.id} className="break-words">
                    {t.title}
                  </li>
                ))}
              </ul>
            )}
            {open.length > 4 && (
              <p className="text-sm text-muted-foreground">
                und {open.length - 4} weitere
              </p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

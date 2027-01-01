"use client";

import { Proposals } from "@/features/import/proposals";
import Link from "next/link";
import { tripBudget } from "@/domain/budget-plan";
import {
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
} from "@/components/states";
import { summarize } from "@/domain/budget";
import { HOME_CURRENCY } from "@/domain/rates";
import { localToday, sortTrips, tripPhase } from "@/domain/trips";
import { useUser } from "@/features/auth/session";
import { useSyncStatus } from "@/features/offline/use-sync-status";
import { NewTripButton, TripRows } from "@/features/trips/trip-list";
import { formatDate, formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { getBookedCosts } from "@/services/data/booked";
import { listExpenses } from "@/services/data/expenses";
import { listActivities, listBookings } from "@/services/data/modules";
import { listPlaces } from "@/services/data/places";
import { listTrips, type TripWithRole } from "@/services/data/trips";
import { offlineStore } from "@/services/maps/offline/store";

/** Kennzahlen je Reise für die Übersicht (Lastenheft 3.1). */
async function figures(trips: TripWithRole[]) {
  // Ohne Kartenspeicher (etwa privates Fenster) bleibt der Rest sichtbar.
  const maps = await offlineStore()
    .maps()
    .catch(() => []);
  return Promise.all(
    trips.map(async (trip) => {
      const [activities, bookings, expenses] = await Promise.all([
        listActivities(trip.id),
        listBookings(trip.id),
        listExpenses(trip.id),
      ]);
      const sum = summarize(expenses, HOME_CURRENCY);
      const own = maps.filter((m) => m.tripId === trip.id);
      return {
        trip,
        activities: activities.length,
        confirmed: bookings.filter((b) => b.status === "confirmed").length,
        open: bookings.filter(
          (b) => b.status === "planned" || b.status === "requested",
        ).length,
        spent:
          sum.shared +
          sum.personal +
          (await getBookedCosts(bookings, expenses)).total,
        map:
          own.length === 0
            ? "nicht geladen"
            : own.some((m) => m.complete)
              ? "geladen"
              : "unvollständig",
      };
    }),
  );
}

export function Dashboard() {
  const user = useUser();
  const { lastSync, pending } = useSyncStatus();
  const overview = useQuery(`dashboard:${user.id}`, async () => {
    const [trips, places] = await Promise.all([
      listTrips(user.id),
      listPlaces(user.id),
    ]);
    const current = sortTrips(trips, localToday()).filter((t) =>
      ["active", "upcoming", "undated"].includes(tripPhase(t, localToday())),
    );
    return { trips, places, current, figures: await figures(current) };
  });
  const today = localToday();

  if (overview.error) {
    return <ErrorState error={overview.error} onRetry={overview.reload} />;
  }
  if (!overview.data) return <Loading />;
  const { trips, places, current } = overview.data;
  const changes = [
    ...trips.map((t) => ({
      key: t.id,
      href: `/reisen/${t.id}`,
      name: t.name,
      kind: "Reise",
      at: t.updated_at,
    })),
    ...places.map((p) => ({
      key: p.id,
      href: `/orte/${p.id}`,
      name: p.name,
      kind: "Ort",
      at: p.updated_at,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 5);

  return (
    <>
      <PageHeader title="Übersicht">
        <NewTripButton />
      </PageHeader>
      <Proposals />
      <section className="flex flex-col gap-3">
        <h2>Aktuelle und kommende Reisen</h2>
        {current.length ? (
          <TripRows trips={current} today={today} />
        ) : (
          <EmptyState title="Keine Reise geplant">
            <p>Lege eine neue Reise an, dann erscheint sie hier.</p>
          </EmptyState>
        )}
      </section>
      {overview.data.figures.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2>Stand der Planung</h2>
          <ul className="grid gap-3 lg:grid-cols-2">
            {overview.data.figures.map((f) => (
              <li key={f.trip.id} className="rounded-xl border bg-card p-4">
                <h3 className="break-words">
                  <Link href={`/reisen/${f.trip.id}`} className="underline">
                    {f.trip.name}
                  </Link>
                </h3>
                <dl
                  aria-label={`Stand ${f.trip.name}`}
                  className="mt-2 grid grid-cols-[1fr_max-content] gap-x-4 gap-y-1 text-sm"
                >
                  <dt>Aktivitäten</dt>
                  <dd className="text-right">{f.activities}</dd>
                  <dt>Buchungen</dt>
                  <dd className="text-right">
                    {f.confirmed} bestätigt, {f.open} offen
                  </dd>
                  <dt>Kosten</dt>
                  <dd className="text-right">
                    {formatMoney(f.spent, HOME_CURRENCY)}
                    {tripBudget(f.trip) !== null &&
                      ` von ${formatMoney(tripBudget(f.trip)!, "EUR")}`}
                  </dd>
                  <dt>Offline-Karte</dt>
                  <dd className="text-right">{f.map}</dd>
                </dl>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <section className="flex flex-col gap-3">
          <h2>Zuletzt geändert</h2>
          {changes.length === 0 ? (
            <p className="text-muted-foreground">Noch keine Änderungen.</p>
          ) : (
            <ul className="divide-y border-y">
              {changes.map((c) => (
                <li key={c.key}>
                  <Link
                    href={c.href}
                    className="flex justify-between gap-3 py-3 hover:underline"
                  >
                    <span className="min-w-0 break-words">{c.name}</span>
                    <span className="shrink-0 text-sm text-muted-foreground">
                      {c.kind}, {formatDate(c.at)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="flex flex-col gap-3">
          <h2>Bestand</h2>
          <dl className="grid grid-cols-[1fr_max-content] gap-x-4 gap-y-2">
            <dt>Reisen</dt>
            <dd className="text-right">{trips.length}</dd>
            <dt>Gespeicherte Orte</dt>
            <dd className="text-right">{places.length}</dd>
            <dt>Daten offline, Stand</dt>
            <dd className="text-right">
              {lastSync ? formatDate(lastSync) : "noch nicht geladen"}
            </dd>
            {pending > 0 && (
              <>
                <dt>Noch nicht übertragen</dt>
                <dd className="text-right">{pending}</dd>
              </>
            )}
          </dl>
        </section>
      </div>
    </>
  );
}

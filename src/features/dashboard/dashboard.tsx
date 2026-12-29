"use client";

import Link from "next/link";
import {
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
} from "@/components/states";
import { localToday, sortTrips, tripPhase } from "@/domain/trips";
import { useUser } from "@/features/auth/session";
import { NewTripButton, TripRows } from "@/features/trips/trip-list";
import { formatDate, formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { listPlaces } from "@/services/data/places";
import { listTrips } from "@/services/data/trips";

export function Dashboard() {
  const user = useUser();
  const overview = useQuery(`dashboard:${user.id}`, async () => {
    const [trips, places] = await Promise.all([
      listTrips(user.id),
      listPlaces(user.id),
    ]);
    return { trips, places };
  });
  const today = localToday();

  if (overview.error) {
    return <ErrorState error={overview.error} onRetry={overview.reload} />;
  }
  if (!overview.data) return <Loading />;
  const { trips, places } = overview.data;
  const current = sortTrips(trips, today).filter((t) =>
    ["active", "upcoming", "undated"].includes(tripPhase(t, today)),
  );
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
            {current
              .filter((t) => t.budget !== null)
              .map((t) => (
                <div key={t.id} className="contents">
                  <dt className="min-w-0 break-words">Budget {t.name}</dt>
                  <dd className="text-right">
                    {formatMoney(t.budget!, t.currency)}
                  </dd>
                </div>
              ))}
          </dl>
        </section>
      </div>
    </>
  );
}

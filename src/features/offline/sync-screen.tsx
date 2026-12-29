"use client";

import Link from "next/link";
import { useState } from "react";
import { ErrorState, Loading, PageHeader } from "@/components/states";
import { Button } from "@/components/ui/button";
import { datesBetween } from "@/domain/trips";
import { useUser } from "@/features/auth/session";
import { useQuery } from "@/lib/use-query";
import { getItinerary } from "@/services/data/itinerary";
import { keepPhotosOffline, tripPhotos } from "@/services/data/media";
import { listPlaces } from "@/services/data/places";
import { listTrips } from "@/services/data/trips";
import type { Operation } from "@/services/local-db/db";
import {
  discardOperation,
  openOperations,
  resolveConflict,
  syncNow,
} from "@/services/sync/session";
import { useOnline, useSyncStatus } from "./use-sync-status";
import { FIELD_LABELS } from "./field-labels";

const TABLE_LABELS: Partial<Record<Operation["table"], string>> = {
  trips: "Reise",
  places: "Ort",
  trip_places: "Ort in einer Reise",
  trip_days: "Reisetag",
  place_user_data: "Persönliche Angaben",
  sources: "Quelle",
  profiles: "Profil",
};

const show = (value: unknown) =>
  value === null || value === undefined || value === ""
    ? "leer"
    : typeof value === "object"
      ? JSON.stringify(value)
      : String(value);

const dateTime = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeStyle: "short",
});

async function diagnosis(userId: string) {
  const [operations, trips, places] = await Promise.all([
    openOperations(),
    listTrips(userId),
    listPlaces(userId),
  ]);
  const summaries = await Promise.all(
    trips.map(async (trip) => {
      const plan = await getItinerary(trip.id);
      const own = places.filter((p) =>
        p.trips.some((t) => t.tripId === trip.id),
      );
      const expected =
        trip.start_date && trip.end_date
          ? datesBetween(trip.start_date, trip.end_date).length
          : 0;
      return {
        id: trip.id,
        name: trip.name,
        days: plan.days.length,
        places: own.length,
        photos: await tripPhotos(trip.id),
        missing: [
          expected > plan.days.length &&
            `${expected - plan.days.length} Reisetage noch nicht angelegt`,
          own.some((p) => !p.coordinates) &&
            `${own.filter((p) => !p.coordinates).length} Orte ohne Koordinaten`,
        ].filter(Boolean) as string[],
      };
    }),
  );
  return { operations, summaries, storage: await storage() };
}

async function storage() {
  const estimate = await navigator.storage?.estimate?.();
  return {
    used: estimate?.usage ?? null,
    quota: estimate?.quota ?? null,
    persisted: (await navigator.storage?.persisted?.()) ?? false,
  };
}

const megabytes = (bytes: number) =>
  `${(bytes / 1_000_000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} MB`;

export function SyncScreen() {
  const user = useUser();
  const online = useOnline();
  const status = useSyncStatus();
  const data = useQuery(
    `diagnosis:${user.id}:${status.pending}:${status.problems}`,
    () => diagnosis(user.id),
  );
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    data.reload();
  }

  return (
    <>
      <PageHeader
        title="Abgleich und Offline"
        meta={
          status.lastSync
            ? `Zuletzt abgeglichen: ${dateTime.format(new Date(status.lastSync))}`
            : "Noch nie abgeglichen"
        }
      >
        <Button
          disabled={!online || status.syncing}
          onClick={() => run(() => syncNow({ full: true }))}
        >
          {status.syncing ? "Wird abgeglichen …" : "Jetzt abgleichen"}
        </Button>
      </PageHeader>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {data.error && <ErrorState error={data.error} onRetry={data.reload} />}
      {!data.data && !data.error && <Loading />}
      {data.data && (
        <>
          <Operations operations={data.data.operations} run={run} />
          {status.uploads > 0 && (
            <p>
              {status.uploads === 1
                ? "1 Foto wartet auf das Hochladen."
                : `${status.uploads} Fotos warten auf das Hochladen.`}
            </p>
          )}
          <section className="flex flex-col gap-3">
            <h2>Offline verfügbar</h2>
            {data.data.summaries.length === 0 ? (
              <p className="text-muted-foreground">Noch keine Reise.</p>
            ) : (
              <ul className="divide-y rounded-xl border bg-card">
                {data.data.summaries.map((trip) => (
                  <li key={trip.id} className="p-3">
                    <span className="font-medium">{trip.name}</span>
                    <span className="block text-sm text-muted-foreground">
                      {trip.days} Reisetage, {trip.places} Orte gespeichert
                      {trip.missing.length > 0 &&
                        `. Es fehlen: ${trip.missing.join(", ")}`}
                    </span>
                    {trip.photos.total > 0 && (
                      <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        {trip.photos.total - trip.photos.missing.length} von{" "}
                        {trip.photos.total} Fotos auf diesem Gerät
                        {trip.photos.missing.length > 0 && (
                          <Button
                            variant="outline"
                            disabled={!online}
                            aria-label={`Fotos offline speichern, ${trip.name}`}
                            onClick={() =>
                              run(() => keepPhotosOffline(trip.id))
                            }
                          >
                            Fotos offline speichern
                          </Button>
                        )}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="max-w-prose text-sm text-muted-foreground">
              Kartenbilder zeigt die Karte ohne Verbindung nur dort, wo eine
              Offline-Karte geladen ist (
              <Link href="/einstellungen" className="underline">
                Einstellungen
              </Link>
              ). Einladungen und Mitgliederrollen lassen sich nur online ändern.
            </p>
          </section>
          <section className="flex flex-col items-start gap-2">
            <h2>Speicher</h2>
            <p>
              {data.data.storage.used === null
                ? "Der Browser nennt den belegten Speicher nicht."
                : `${megabytes(data.data.storage.used)} belegt von etwa ${megabytes(data.data.storage.quota ?? 0)}.`}
            </p>
            <p className="max-w-prose text-sm text-muted-foreground">
              {data.data.storage.persisted
                ? "Der Browser behält die Daten dauerhaft."
                : "Der Browser darf die Daten bei Platzmangel oder langer Nichtnutzung löschen. Als App auf dem Home-Bildschirm ist das Risiko kleiner."}
            </p>
            {!data.data.storage.persisted && (
              <Button
                variant="outline"
                onClick={() =>
                  run(async () => {
                    if (!(await navigator.storage?.persist?.())) {
                      throw new Error(
                        "Der Browser hat dauerhaftes Speichern nicht zugesagt.",
                      );
                    }
                  })
                }
              >
                Dauerhaft speichern
              </Button>
            )}
          </section>
        </>
      )}
    </>
  );
}

function Operations({
  operations,
  run,
}: {
  operations: Operation[];
  run: (action: () => Promise<void>) => Promise<void>;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2>Noch nicht übertragen</h2>
      {operations.length === 0 && (
        <p className="text-muted-foreground">Alles ist übertragen.</p>
      )}
      <ul className="flex flex-col gap-3">
        {operations.map((op) => (
          <li key={op.id} className="rounded-xl border bg-card p-4">
            <p className="font-medium">
              {TABLE_LABELS[op.table] ?? "Eintrag"}
              {typeof op.local.name === "string" && `: ${op.local.name}`}
              {typeof op.local.title === "string" && `: ${op.local.title}`}
            </p>
            {(op.status === "pending" || op.status === "sending") && (
              <p className="text-sm text-muted-foreground">
                Wartet auf die Übertragung.
              </p>
            )}
            {op.status === "conflict" && op.server && (
              <>
                <p className="text-sm">
                  Jemand anderes hat dasselbe inzwischen geändert.
                </p>
                <dl className="my-2 text-sm">
                  {Object.entries(op.local)
                    .filter(([key]) => key in FIELD_LABELS)
                    .map(([key, value]) => (
                      <div key={key} className="py-1">
                        <dt className="text-muted-foreground">
                          {FIELD_LABELS[key]}
                        </dt>
                        <dd className="break-words">Deine: {show(value)}</dd>
                        <dd className="break-words">
                          Server: {show(op.server![key])}
                        </dd>
                      </div>
                    ))}
                </dl>
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() => run(() => resolveConflict(op.seq!, "mine"))}
                  >
                    Meine Fassung behalten
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      run(() => resolveConflict(op.seq!, "server"))
                    }
                  >
                    Fassung des Servers übernehmen
                  </Button>
                </div>
              </>
            )}
            {op.status === "failed" && (
              <>
                <p className="text-sm">
                  Der Server hat diese Änderung abgelehnt, etwa weil dir die
                  Berechtigung fehlt oder der Eintrag gelöscht wurde.
                </p>
                <Button
                  variant="outline"
                  className="mt-2"
                  onClick={() => run(() => discardOperation(op.seq!))}
                >
                  Änderung verwerfen
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

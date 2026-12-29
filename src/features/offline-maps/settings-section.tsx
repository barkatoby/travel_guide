"use client";

import Link from "next/link";
import { useState } from "react";
import { ConfirmButton } from "@/components/form-dialog";
import { ErrorState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { useUser } from "@/features/auth/session";
import { useQuery } from "@/lib/use-query";
import { offlineStore, type OfflineMap } from "@/services/maps/offline/store";
import { loadCoverage, type TripCoverage } from "./coverage";
import { DownloadCard } from "./download-card";
import { deleteMap, formatSize } from "./manager";
import type { Request } from "./requests";
import { testOffline, type Check } from "./self-test";

async function load(userId: string) {
  const store = offlineStore();
  await store.verify();
  const [stored, total, trips] = await Promise.all([
    store.maps(),
    store.totalBytes(),
    loadCoverage(userId),
  ]);
  const maps = stored.map((map) => ({
    ...map,
    name: trips.find((t) => t.tripId === map.tripId)?.name ?? map.name,
  }));
  return { maps, total, trips };
}

function update(map: OfflineMap, trips: TripCoverage[]): Request {
  const trip = trips.find((t) => t.tripId === map.tripId);
  // Nach dem Abmelden fehlt der Name; die Reise bringt ihn zurück.
  return {
    kind: "update",
    map: { ...map, name: trip?.name ?? map.name },
    legs: trip?.legs,
  };
}

export function OfflineMapsSection() {
  const user = useUser();
  const data = useQuery(`offline-maps:${user.id}`, () => load(user.id));
  const [request, setRequest] = useState<Request | null>(null);
  const [checks, setChecks] = useState<Check[] | null>(null);

  return (
    <section className="flex max-w-xl flex-col items-start gap-3">
      <h2>Offline-Karten</h2>
      {data.error && <ErrorState error={data.error} onRetry={data.reload} />}
      {!data.data && !data.error && <Loading />}
      {data.data && (
        <>
          {data.data.maps.length === 0 ? (
            <p>Noch keine Karte auf diesem Gerät.</p>
          ) : (
            <ul
              aria-label="Gespeicherte Karten"
              className="w-full divide-y rounded-xl border bg-card"
            >
              {data.data.maps.map((map) => (
                <li
                  key={map.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium break-words">{map.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatSize(map.bytes)}, geladen am{" "}
                      {new Date(map.updatedAt).toLocaleDateString("de-DE")}
                      {map.dataDate &&
                        `, Kartenstand ${new Date(map.dataDate).toLocaleDateString("de-DE")}`}
                      {!map.complete && ", unvollständig"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      aria-label={`${map.name} aktualisieren`}
                      onClick={() => setRequest(update(map, data.data!.trips))}
                    >
                      Aktualisieren
                    </Button>
                    <ConfirmButton
                      trigger="Löschen"
                      triggerProps={{ variant: "outline" }}
                      triggerLabel={`${map.name} löschen`}
                      title="Karte löschen?"
                      description={`„${map.name}“ wird von diesem Gerät entfernt. Teile, die eine andere Karte braucht, bleiben.`}
                      confirmLabel="Löschen"
                      onConfirm={() => deleteMap(map.id)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="text-sm text-muted-foreground">
            Belegt: {formatSize(data.data.total)}
          </p>
          <Button
            variant="outline"
            onClick={async () => setChecks(await testOffline())}
          >
            Offline-Funktion prüfen
          </Button>
          {checks && (
            <ul aria-label="Ergebnis der Prüfung" className="w-full text-sm">
              {checks.map((check) => (
                <li key={check.label} className="py-1">
                  {check.ok ? "✓" : "✗"} {check.label}
                  {!check.ok && (
                    <span className="block text-muted-foreground">
                      {check.hint}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {request ? (
            <DownloadCard
              key={JSON.stringify(request)}
              request={request}
              onClose={() => setRequest(null)}
            />
          ) : (
            <div className="flex flex-col items-start gap-2">
              {data.data.trips.map((trip) => (
                <Button
                  key={trip.tripId}
                  variant="outline"
                  className="h-auto min-h-11 text-left whitespace-normal"
                  onClick={() => setRequest({ kind: "trip", ...trip })}
                >
                  Ganze Route laden: {trip.name}
                </Button>
              ))}
              <Button
                variant="outline"
                onClick={() => setRequest({ kind: "area" })}
              >
                Umgebung laden
              </Button>
              <Link href="/karte" className="py-2 underline">
                Region auf der Karte wählen
              </Link>
            </div>
          )}
        </>
      )}
    </section>
  );
}

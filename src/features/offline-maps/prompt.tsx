"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useOnline } from "@/features/offline/use-sync-status";
import {
  AREA_REFRESH_METERS,
  shouldPrompt,
  type Dismissal,
} from "@/domain/offline-maps";
import { distanceMeters } from "@/domain/geo";
import { localToday } from "@/domain/trips";
import { offlineStore } from "@/services/maps/offline/store";
import { loadCoverage } from "./coverage";
import { DownloadCard, DownloadProgress } from "./download-card";
import { cancelDownload, useDownload } from "./manager";
import {
  currentPosition,
  prepare,
  type Prepared,
  type Request,
} from "./requests";

type Offer =
  | {
      kind: "trip";
      id: string;
      signature: string;
      name: string;
      request: Request;
      prepared: Prepared;
    }
  | { kind: "area"; id: "area"; signature: "" };

const STORAGE_KEY = "offline-maps-later";

function dismissals(): Record<string, Dismissal> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function dismiss(offer: Offer) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...dismissals(),
        [offer.id]: { day: localToday(), signature: offer.signature },
      }),
    );
  } catch {
    // Voller Speicher: Dann fragt die App beim nächsten Start wieder.
  }
}

/** Beim Abmelden: auch „Später“ vergessen. */
export const clearDismissals = () => localStorage.removeItem(STORAGE_KEY);

async function findOffer(userId: string): Promise<Offer | null> {
  await offlineStore().verify();
  const later = dismissals();
  const today = localToday();
  const trips = await loadCoverage(userId);
  for (const trip of trips) {
    const due = {
      today,
      firstDay: trip.firstDay,
      lastDay: trip.lastDay,
      signature: trip.signature,
      dismissed: later[trip.tripId] ?? null,
    };
    // Erst Termin und „Später“ prüfen: Die Größe zu berechnen kostet Daten.
    if (!shouldPrompt({ ...due, bytes: Infinity })) continue;
    const request: Request = { kind: "trip", ...trip };
    const prepared = await prepare(request);
    if (shouldPrompt({ ...due, bytes: prepared.plan.bytes })) {
      return {
        kind: "trip",
        id: trip.tripId,
        signature: trip.signature,
        name: trip.name,
        request,
        prepared,
      };
    }
  }
  if (trips.length > 0 || later.area?.day === today) return null;
  const areas = (await offlineStore().maps()).filter((m) => m.kind === "area");
  if (areas.length === 0) return { kind: "area", id: "area", signature: "" };
  // Weiter weg nur, wenn die App den Standort schon lesen darf.
  const permission = await navigator.permissions?.query({
    name: "geolocation",
  });
  if (permission?.state !== "granted") return null;
  const here = await currentPosition();
  const near = areas.some(
    (m) => m.center && distanceMeters(m.center, here) <= AREA_REFRESH_METERS,
  );
  return near ? null : { kind: "area", id: "area", signature: "" };
}

/** Fragt beim Öffnen, ob fehlende Karten geladen werden sollen. */
export function MapPrompt({ userId }: { userId: string }) {
  const online = useOnline();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [asked, setAsked] = useState(false);
  const running = !!useDownload().running;

  useEffect(() => {
    // Während des Ladens wäre die Rechnung schon veraltet.
    if (!online || running) return;
    let current = true;
    // Ohne Daten oder Kartenquelle bleibt es still; laden geht in den Einstellungen.
    findOffer(userId).then(
      (found) => current && setOffer(found),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [userId, online, running]);

  const later = () => {
    if (offer) dismiss(offer);
    setOffer(null);
    setAsked(false);
  };

  return (
    <>
      <DownloadProgress onCancel={cancelDownload} />
      {online && !running && offer?.kind === "trip" && (
        <DownloadCard
          title={`Offline-Karte für ${offer.name}`}
          request={offer.request}
          initial={offer.prepared}
          closeLabel="Später"
          onClose={later}
        />
      )}
      {online &&
        !running &&
        offer?.kind === "area" &&
        (asked ? (
          <DownloadCard
            title="Karte deiner Umgebung"
            request={{ kind: "area" }}
            closeLabel="Später"
            onClose={later}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border-l-4 border-signal bg-card p-3 text-sm">
            <p>
              Es ist keine Route geplant. Karte deiner Umgebung für unterwegs
              laden?
            </p>
            <Button onClick={() => setAsked(true)}>Umgebung laden</Button>
            <Button variant="outline" onClick={later}>
              Später
            </Button>
          </div>
        ))}
    </>
  );
}

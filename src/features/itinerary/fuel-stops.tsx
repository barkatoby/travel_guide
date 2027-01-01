"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { NearbyHit } from "@/domain/discovery";
import type { FuelStop } from "@/domain/fuel";
import { formatDistance } from "@/domain/geo";
import { requestNearby } from "@/services/routing/client";

const RADIUS_KM = 25;
const SHOWN = 5;

const mapLink = ({ lat, lng }: { lat: number; lng: number }) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${lat}/${lng}`;

function Stop({
  stop,
  dayLabel,
  straight,
}: {
  stop: FuelStop;
  dayLabel: string;
  straight: boolean;
}) {
  const [hits, setHits] = useState<NearbyHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { point } = stop;

  async function search() {
    if (!point) return;
    setBusy(true);
    setError(null);
    try {
      const found = await requestNearby({
        kind: "fuel",
        center: point,
        radiusKm: RADIUS_KM,
      });
      setHits(found.hits.slice(0, SHOWN));
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <li className="flex flex-col items-start gap-1">
      <p className="font-medium">
        <span aria-hidden>⛽ </span>
        {stop.meters < 1000
          ? "Vor der Abfahrt tanken"
          : `Spätestens nach etwa ${formatDistance(stop.meters)} tanken`}
        {straight && " (grob, nach Luftlinie)"}
      </p>
      {point && (
        <Button
          variant="outline"
          size="sm"
          aria-label={`Tankstellen dort suchen, ${dayLabel}`}
          disabled={busy}
          onClick={search}
        >
          {busy ? "Suche läuft …" : "Tankstellen dort suchen"}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {hits?.length === 0 && (
        <p>
          Keine Tankstelle im Umkreis von {RADIUS_KM} km. Tanke früher, etwa vor
          der Abfahrt.
        </p>
      )}
      {hits && hits.length > 0 && (
        <ul className="flex flex-col gap-1">
          {hits.map((hit) => (
            <li key={`${hit.coordinates.lat},${hit.coordinates.lng}`}>
              <a
                href={mapLink(hit.coordinates)}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                {hit.name}
              </a>
              <span className="text-muted-foreground">
                {" "}
                {formatDistance(hit.distanceM)} vom Punkt
                {hit.address && `, ${hit.address}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** Tankstopps eines Tages, mit Suche nach Tankstellen an der Stelle. */
export function FuelStops({
  stops,
  dayLabel,
  straight,
}: {
  stops: FuelStop[];
  dayLabel: string;
  straight: boolean;
}) {
  return (
    <ul aria-label={`Tanken ${dayLabel}`} className="flex flex-col gap-2">
      {stops.map((stop) => (
        // Neuer Punkt, neue Suche: alte Treffer sollen nicht stehen bleiben.
        <Stop
          key={`${stop.meters}:${stop.point?.lat}`}
          stop={stop}
          dayLabel={dayLabel}
          straight={straight}
        />
      ))}
      <li className="text-muted-foreground">
        Gerechnet ab vollem Tank zu Reisebeginn, mit einem Viertel als Reserve.
      </li>
    </ul>
  );
}

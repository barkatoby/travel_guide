"use client";

import { CloudRain } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { badWeather } from "@/domain/bad-weather";
import { findSame, type NearbyHit } from "@/domain/discovery";
import { formatDistance } from "@/domain/geo";
import type { Coordinates } from "@/domain/places";
import { useUser } from "@/features/auth/session";
import { saveHit } from "@/services/data/discovery";
import { setRainPlace } from "@/services/data/itinerary";
import { listCategories, type Place } from "@/services/data/places";
import { requestNearby } from "@/services/routing/client";
import type { DayForecast } from "./use-day-weather";

const RADIUS_KM = 25;
const SHOWN = 3;

/** Je Ort nur eine Suche, solange die App offen ist. */
const searched = new Map<string, Promise<NearbyHit[]>>();

function indoorNear(center: Coordinates) {
  const key = `${center.lat.toFixed(3)},${center.lng.toFixed(3)}`;
  let hits = searched.get(key);
  if (!hits) {
    hits = requestNearby({
      kind: "indoor",
      center,
      radiusKm: RADIUS_KM,
    }).then((found) => found.hits.slice(0, SHOWN));
    searched.set(key, hits);
    hits.catch(() => searched.delete(key));
  }
  return hits;
}

/** Plan B eines Tages und bei schlechter Vorhersage Vorschläge für drinnen. */
export function RainPlan({
  tripId,
  dayId,
  label,
  planB,
  forecast,
  places,
  canEdit,
  busy,
  run,
}: {
  tripId: string;
  dayId: string;
  label: string;
  planB: { placeId: string; name: string } | null;
  forecast: DayForecast | undefined;
  /** Alle sichtbaren Orte, um Vorgemerktes wiederzuerkennen. */
  places: Place[];
  canEdit: boolean;
  busy: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
}) {
  const user = useUser();
  const reasons = forecast ? badWeather(forecast.day) : [];
  const bad = reasons.length > 0;
  const suggest = bad && !planB && canEdit;
  const [found, setFound] = useState<NearbyHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lat = forecast?.at.lat;
  const lng = forecast?.at.lng;

  useEffect(() => {
    if (!suggest || lat === undefined || lng === undefined) return;
    let current = true;
    indoorNear({ lat, lng }).then(
      (hits) => current && (setFound(hits), setError(null)),
      (e: Error) => current && setError(e.message),
    );
    return () => {
      current = false;
    };
  }, [suggest, lat, lng]);

  async function take(hit: NearbyHit) {
    const inTrip = places.filter((p) =>
      p.trips.some((t) => t.tripId === tripId),
    );
    const known = findSame(
      { name: hit.name, coordinates: hit.coordinates },
      inTrip,
    );
    const category = (await listCategories()).find((c) => c.key === "sight");
    const placeId =
      known?.id ?? (await saveHit(user.id, tripId, hit, category?.id ?? null));
    await setRainPlace(dayId, placeId);
  }

  if (!bad && !planB) return null;
  return (
    <section
      aria-label={`Schlechtes Wetter ${label}`}
      className={`mt-3 flex flex-col gap-2 rounded-lg border p-3 text-sm ${bad ? "border-l-4 border-l-signal" : ""}`}
    >
      {bad && (
        <p className="flex items-center gap-2 font-medium">
          <CloudRain aria-hidden className="size-5 shrink-0" />
          Vorhersage: {reasons.join(", ")}
        </p>
      )}
      {planB && (
        <div className="flex flex-wrap items-center justify-between gap-1">
          <p>
            Plan B:{" "}
            <Link href={`/orte/${planB.placeId}`} className="underline">
              {planB.name}
            </Link>
          </p>
          {canEdit && (
            <Button
              variant="ghost"
              aria-label={`Plan B entfernen, ${label}`}
              disabled={busy}
              onClick={() => run(() => setRainPlace(dayId, null))}
            >
              Entfernen
            </Button>
          )}
        </div>
      )}
      {suggest && error && <p className="text-muted-foreground">{error}</p>}
      {suggest && found?.length === 0 && (
        <p className="text-muted-foreground">
          Im Umkreis von {RADIUS_KM} km nichts für drinnen gefunden.
        </p>
      )}
      {suggest && !!found?.length && (
        <>
          <ul className="flex flex-col gap-2">
            {found.map((hit) => (
              <li
                key={`${hit.name}-${hit.coordinates.lat}`}
                className="flex flex-wrap items-center justify-between gap-1"
              >
                <span>
                  {hit.name}{" "}
                  <span className="text-muted-foreground">
                    {formatDistance(hit.distanceM)}
                  </span>
                </span>
                <Button
                  variant="outline"
                  aria-label={`${hit.name} als Plan B, ${label}`}
                  disabled={busy}
                  onClick={() => run(() => take(hit))}
                >
                  Als Plan B
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Öffnungszeiten vorher prüfen.{" "}
            <a href="https://www.geoapify.com/" className="underline">
              Powered by Geoapify
            </a>
            , © OpenStreetMap
          </p>
        </>
      )}
    </section>
  );
}

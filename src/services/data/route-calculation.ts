/**
 * Hält die Straßenrouten einer Reise aktuell: rechnet Tage neu, deren
 * Stationen, Schalter oder Fahrzeugmaße sich geändert haben.
 */
import {
  MAX_WAYPOINTS,
  ROUTE_SOURCE,
  type DayDistance,
} from "@/domain/routing";
import { emitDataChanged } from "@/lib/data-events";
import { RequestError, requestRoute } from "../routing/client";
import type { RouteResult } from "../routing/types";
import { localDb, save } from "../sync/session";
import { getTripDistances } from "./trip-distances";

const RETRY_AFTER_MS = 5 * 60_000;
const SPACING_MS = 1100;

/** Fehlschläge je Eingabe, damit nichts in einer Schleife angefragt wird. */
const failed = new Map<string, { message: string; until: number }>();
/** Nach Limit oder Ausfall ruht die Berechnung insgesamt. */
let pausedUntil = 0;
let pauseMessage = "";
const running = new Set<string>();

export function routeProblem(key: string | null): string | null {
  if (!key) return null;
  const known = failed.get(key);
  if (known && known.until > Date.now()) return known.message;
  return pausedUntil > Date.now() ? pauseMessage : null;
}

async function store(tripId: string, day: DayDistance, result: RouteResult) {
  const line = result.path.map((p) => [p.lng, p.lat]);
  const fields = {
    trip_day_id: day.dayId,
    kind: "planned",
    distance_m: result.distanceM,
    duration_s: result.durationS,
    has_ferry: result.hasFerry,
    calculation_source: ROUTE_SOURCE,
    input_key: day.key,
    deleted_at: null,
  };
  const exists = await (await localDb()).rows("routes").get(day.dayId);
  await save([
    {
      table: "routes",
      id: day.dayId,
      action: exists ? "update" : "insert",
      fields: {
        ...fields,
        ...(!exists && { trip_id: tripId }),
        path: `SRID=4326;LINESTRING(${line.map((p) => p.join(" ")).join(", ")})`,
      },
      local: {
        ...fields,
        trip_id: tripId,
        path: { type: "LineString", coordinates: line },
      },
    },
  ]);
}

/** Entfernt Routen von Tagen, für die es nichts mehr zu berechnen gibt. */
async function dropObsolete(
  distances: DayDistance[],
  routes: { id: string; source: string | null }[],
) {
  const without = new Set(distances.filter((d) => !d.key).map((d) => d.dayId));
  await save(
    routes
      .filter((r) => r.source === ROUTE_SOURCE && without.has(r.id))
      .map((r) => ({
        table: "routes",
        id: r.id,
        action: "update",
        fields: { deleted_at: new Date().toISOString() },
      })),
  );
}

/** Nur für Mitglieder mit Schreibrecht aufrufen. */
export async function updateTripRoutes(userId: string, tripId: string) {
  if (!navigator.onLine || running.has(tripId)) return;
  running.add(tripId);
  try {
    const { distances, routes } = await getTripDistances(userId, tripId);
    await dropObsolete(distances, routes);
    for (const day of distances) {
      if (!navigator.onLine || pausedUntil > Date.now()) return;
      if (!day.key || day.road || routeProblem(day.key)) continue;
      if (day.waypoints.length > MAX_WAYPOINTS) {
        failed.set(day.key, {
          message: `Mehr als ${MAX_WAYPOINTS} Stationen an einem Tag lassen sich nicht berechnen.`,
          until: Infinity,
        });
        emitDataChanged();
        continue;
      }
      const { avoidFerries, vehicle } = day.options;
      try {
        const result = await requestRoute({
          points: day.waypoints,
          avoidFerries,
          ...(vehicle && {
            height: vehicle.height,
            width: vehicle.width,
            ...(vehicle.topSpeed && { topSpeed: vehicle.topSpeed }),
          }),
        });
        await store(tripId, day, result);
      } catch (error) {
        const status = error instanceof RequestError ? error.status : null;
        const message = (error as Error).message;
        if (status === 422) {
          failed.set(day.key, { message, until: Infinity });
        } else if (status === null) {
          // Speichern abgelehnt, etwa weil ein anderes Gerät schneller war.
          failed.set(day.key, { message, until: Date.now() + RETRY_AFTER_MS });
        } else {
          pausedUntil = Date.now() + RETRY_AFTER_MS;
          pauseMessage = message;
        }
        emitDataChanged();
      }
      await new Promise((resolve) => setTimeout(resolve, SPACING_MS));
    }
  } finally {
    running.delete(tripId);
  }
}

/**
 * Hält die Straßenrouten einer Reise aktuell: rechnet Tage neu, deren
 * Stationen, Schalter oder Fahrzeugmaße sich geändert haben.
 */
import { drivenId, type DrivenDay } from "@/domain/driven";
import {
  alternativeId,
  MAX_WAYPOINTS,
  needsFerries,
  ROUTE_SOURCE,
  transferId,
  type DayDistance,
  type Transfer,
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
/** Ausfälle in Folge; erst der zweite hält alles an. */
let outages = 0;
/** Unvollständige Routen nicht sofort noch einmal holen. */
const incomplete = new Map<string, number>();
const recentlyTried = (key: string) => (incomplete.get(key) ?? 0) >= Date.now();

export function routeProblem(key: string | null): string | null {
  if (!key) return null;
  const known = failed.get(key);
  if (known && known.until > Date.now()) return known.message;
  return pausedUntil > Date.now() ? pauseMessage : null;
}

/** Eine Route, die noch fehlt: geplant, Alternative oder gefahren. */
interface Job {
  day: Pick<DayDistance, "dayId" | "waypoints" | "options">;
  id: string;
  kind: "planned" | "alternative" | "actual";
  /** Seeweg einer Überfahrt statt Straße. */
  sea?: boolean;
  key: string;
  unpaved: boolean;
}

function jobs(
  distances: DayDistance[],
  driven: DrivenDay[],
  transfers: Transfer[],
): Job[] {
  const sea = transfers
    .filter((t) => !t.known)
    .map((t): Job => ({
      day: {
        dayId: t.dayId,
        waypoints: t.waypoints,
        options: { avoidFerries: false, unpaved: false, vehicle: null },
      },
      id: transferId(t.dayId),
      kind: "planned",
      key: t.key,
      unpaved: false,
      sea: true,
    }));
  const actual = driven.flatMap((day): Job[] =>
    day.key && (!day.road || (day.stale && !recentlyTried(day.key)))
      ? [
          {
            day,
            id: drivenId(day.dayId),
            kind: "actual",
            key: day.key,
            unpaved: day.options.unpaved,
          },
        ]
      : [],
  );
  const planned = distances.flatMap((day): Job[] => {
    if (day.key && !day.road) {
      const { unpaved } = day.options;
      return [{ day, id: day.dayId, kind: "planned", key: day.key, unpaved }];
    }
    // Ohne Schotterangabe lässt sich nichts vergleichen, ohne Fähr-Abschnitte
    // nicht zeichnen: beides nachholen.
    if (
      day.road &&
      ((day.alternativeKey && day.unpavedM === null) || needsFerries(day)) &&
      !recentlyTried(day.key!)
    ) {
      return [
        {
          day,
          id: day.dayId,
          kind: "planned",
          key: day.key!,
          unpaved: day.options.unpaved,
        },
      ];
    }
    // Die Alternative erst, wenn die Route des Tages steht.
    const staleAlternative =
      day.alternative &&
      needsFerries(day.alternative) &&
      !recentlyTried(day.alternativeKey!);
    if (
      day.road &&
      day.alternativeKey &&
      (!day.alternativeChecked || staleAlternative)
    ) {
      return [
        {
          day,
          id: alternativeId(day.dayId),
          kind: "alternative",
          key: day.alternativeKey,
          unpaved: true,
        },
      ];
    }
    return [];
  });
  return [...planned, ...actual, ...sea];
}

async function store(tripId: string, job: Job, result: RouteResult) {
  const line = result.path.map((p) => [p.lng, p.lat]);
  const fields = {
    profile_info: result.info ? { ...result.info } : null,
    trip_day_id: job.day.dayId,
    kind: job.kind,
    distance_m: result.distanceM,
    duration_s: result.durationS,
    has_ferry: result.hasFerry,
    unpaved_m: result.unpavedM,
    calculation_source: ROUTE_SOURCE,
    input_key: job.key,
    deleted_at: null,
  };
  const exists = await (await localDb()).rows("routes").get(job.id);
  // Eine gelöschte Aufzeichnung darf die Berechnung nicht zurückholen.
  if (job.kind === "actual" && (!exists || exists.deleted_at)) return;
  await save([
    {
      table: "routes",
      id: job.id,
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
  transfers: Transfer[],
  routes: { id: string; source: string | null }[],
) {
  const without = new Set(
    distances
      .filter((d) => !d.key)
      .flatMap((d) => [d.dayId, alternativeId(d.dayId)]),
  );
  const crossed = new Set(transfers.map((t) => t.dayId));
  for (const day of distances) {
    if (!crossed.has(day.dayId)) without.add(transferId(day.dayId));
  }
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

async function calculate(tripId: string, job: Job) {
  const { day, key } = job;
  if (day.waypoints.length > MAX_WAYPOINTS) {
    failed.set(key, {
      message: `Mehr als ${MAX_WAYPOINTS} Stationen an einem Tag lassen sich nicht berechnen.`,
      until: Infinity,
    });
    emitDataChanged();
    return;
  }
  const { avoidFerries, vehicle, profile, highlights } = day.options;
  try {
    const result = await requestRoute({
      points: day.waypoints,
      avoidFerries,
      ...(job.sea && { sea: true }),
      ...(job.unpaved && { unpaved: true }),
      ...(profile && profile !== "fast" && { profile }),
      ...(highlights?.length && { highlights }),
      ...(vehicle && {
        height: vehicle.height,
        width: vehicle.width,
        ...(vehicle.topSpeed && { topSpeed: vehicle.topSpeed }),
      }),
    });
    outages = 0;
    if (result.unpavedM === null || needsFerries(result)) {
      incomplete.set(key, Date.now() + RETRY_AFTER_MS);
    }
    await store(tripId, job, result);
  } catch (error) {
    const status = error instanceof RequestError ? error.status : null;
    const message = (error as Error).message;
    // Ohne Netz geht es beim nächsten „online“ sofort weiter.
    if (status === 0) return;
    const until = status === 422 ? Infinity : Date.now() + RETRY_AFTER_MS;
    failed.set(key, { message, until });
    // Ein einzelner Tag soll die übrigen nicht aufhalten.
    // 504 ist das Zeitlimit für genau diesen Tag, kein Ausfall des Dienstes.
    const outage = status !== null && status >= 500 && status !== 504;
    if (status === 429 || (outage && ++outages > 1)) {
      pausedUntil = Date.now() + RETRY_AFTER_MS;
      pauseMessage = message;
    }
    emitDataChanged();
  }
}

/** Nur für Mitglieder mit Schreibrecht aufrufen. */
export async function updateTripRoutes(userId: string, tripId: string) {
  if (!navigator.onLine || running.has(tripId)) return;
  running.add(tripId);
  try {
    const first = await getTripDistances(userId, tripId);
    let { distances, driven, transfers } = first;
    await dropObsolete(distances, transfers, first.routes);
    const done = new Set<string>();
    // Nach jeder Route neu lesen: Die Tage können sich inzwischen ändern.
    for (;;) {
      if (!navigator.onLine || pausedUntil > Date.now()) return;
      const all = jobs(distances, driven, transfers).filter(
        (j) => !done.has(`${j.id}:${j.key}`) && !routeProblem(j.key),
      );
      // Zuerst alle Tagesrouten, dann Gefahrenes und Alternativen.
      const job =
        all.find((j) => j.kind === "planned" && !j.sea) ??
        all.find((j) => j.kind === "actual") ??
        all[0];
      if (!job) return;
      done.add(`${job.id}:${job.key}`);
      await calculate(tripId, job);
      await new Promise((resolve) => setTimeout(resolve, SPACING_MS));
      ({ distances, driven, transfers } = await getTripDistances(
        userId,
        tripId,
      ));
    }
  } finally {
    running.delete(tripId);
  }
}

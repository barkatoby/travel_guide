/**
 * Gefahrene Etappen: Je Reisetag wird festgehalten, an welchen Orten man
 * wirklich war. Daraus rechnet die App die Straßenroute und vergleicht sie mit
 * dem Plan (ADR 0014).
 */
import { pathLength } from "./geo";
import type { Coordinates } from "./places";
import type { ProfileInfo } from "./route-profile";
import {
  needsFerries,
  ROUTE_SOURCE,
  routeKey,
  type ComputedRoute,
  type DayDistance,
  type PlanDay,
  type RouteOptions,
} from "./routing";
import type { TripVehicle } from "./vehicle";

/** Kennung der gefahrenen Route, aus der des Reisetags abgeleitet. */
export function drivenId(dayId: string): string {
  const head = (parseInt(dayId.slice(0, 8), 16) ^ 0xd21e0000) >>> 0;
  return head.toString(16).padStart(8, "0") + dayId.slice(8);
}

export interface DrivenDay {
  dayId: string;
  date: string;
  /** Besuchte Orte in ihrer Reihenfolge, der erste ist der Start. */
  visited: string[];
  /** Geplant, aber nicht besucht. */
  skipped: string[];
  /** Besucht, aber nicht geplant. */
  added: string[];
  waypoints: Coordinates[];
  options: RouteOptions;
  /** Null, wenn es nichts zu berechnen gibt. */
  key: string | null;
  road: boolean;
  meters: number;
  durationS: number | null;
  path: Coordinates[];
  info?: ProfileInfo | null;
  /** Mit Fähre, aber noch ohne ihre Abschnitte: neu rechnen. */
  stale?: boolean;
}

type Stop = { dayId: string | null; placeId: string; status?: string };

/** Was für einen Tag vorgesehen ist, ohne den Start. */
export function plannedPlaces(day: PlanDay, stops: Stop[]): string[] {
  const ids = [
    ...stops
      .filter((s) => s.dayId === day.id && s.status !== "discarded")
      .map((s) => s.placeId),
    day.end_place_id,
    day.overnight_place_id,
  ].filter((id): id is string => !!id);
  return [...new Set(ids)];
}

const withoutRepeats = (ids: (string | null | undefined)[]) =>
  ids.filter((id, i): id is string => !!id && id !== ids[i - 1]);

/**
 * Vorschlag zum Abhaken, solange ein Tag nicht erfasst ist: dort beginnen, wo
 * der vorige Tag wirklich endete, dann alles Geplante.
 */
export function suggestedVisit(
  day: PlanDay,
  stops: Stop[],
  previousEnd: string | null,
): string[] {
  return withoutRepeats([
    previousEnd ?? day.start_place_id,
    ...plannedPlaces(day, stops),
  ]);
}

/** Die erfassten Tage in der Reihenfolge der Reise. */
export function drivenDays(
  days: PlanDay[],
  stops: Stop[],
  records: Map<string, string[]>,
  coordinates: Map<string, Coordinates | null>,
  routes: ComputedRoute[],
  vehicle: TripVehicle | null,
): DrivenDay[] {
  const byId = new Map(routes.map((r) => [r.id, r]));
  return days.flatMap((day) => {
    const visited = records.get(day.id);
    if (!visited) return [];
    const planned = plannedPlaces(day, stops);
    const points = visited.flatMap((id) => coordinates.get(id) ?? []);
    const waypoints = points.filter(
      (p, i) =>
        i === 0 || p.lat !== points[i - 1].lat || p.lng !== points[i - 1].lng,
    );
    const options = {
      avoidFerries: !!day.avoid_ferries,
      unpaved: !!day.use_unpaved,
      vehicle,
    };
    const key = waypoints.length > 1 ? routeKey(waypoints, options) : null;
    const route = byId.get(drivenId(day.id));
    const road =
      !!key &&
      route?.source === ROUTE_SOURCE &&
      route.inputKey === key &&
      route.path.length > 1;
    return [
      {
        dayId: day.id,
        date: day.date,
        visited,
        skipped: planned.filter((id) => !visited.includes(id)),
        added: [...new Set(visited.slice(1))].filter(
          (id) => !planned.includes(id),
        ),
        waypoints,
        options,
        key,
        road,
        meters: road
          ? (route.distanceM ?? pathLength(waypoints))
          : pathLength(waypoints),
        durationS: road ? route.durationS : null,
        path: road ? route.path : waypoints,
        ...(road && route.info && { info: route.info }),
        ...(road && needsFerries(route) && { stale: true }),
      },
    ];
  });
}

/** Geplante und gefahrene Strecke der erfassten Tage. */
export function drivenTotals(driven: DrivenDay[], planned: DayDistance[]) {
  const days = new Set(driven.map((d) => d.dayId));
  const plan = planned.filter((d) => days.has(d.dayId));
  return {
    days: driven.length,
    meters: driven.reduce((sum, d) => sum + d.meters, 0),
    plannedMeters: plan.reduce((sum, d) => sum + d.meters, 0),
    /** Nur Straßenkilometer lassen sich ehrlich vergleichen. */
    straight:
      driven.some((d) => d.meters > 0 && !d.road) ||
      plan.some((d) => d.meters > 0 && !d.road),
  };
}

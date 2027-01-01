/**
 * Routen vom Valhalla-Server des FOSSGIS e.V. (ADR 0011). Läuft nur auf dem
 * Server. Freiwilligen-Dienst: höchstens eine Anfrage je Sekunde.
 */
import { pathLength } from "@/domain/geo";
import type { Coordinates } from "@/domain/places";
import type { IndexRange } from "@/domain/route-profile";
import {
  decodePolyline6,
  isLongDay,
  simplifyWithFerries,
} from "@/domain/routing";
import { rateLimited, ServiceError, unavailable } from "./errors";
import type { RouteRequest, RouteResult } from "./types";

const BASE = "https://valhalla1.openstreetmap.de";
const CLIENT_ID = "travel-guide-dashboard";
const SPACING_MS = 1100;
const TOLERANCE_M = 20;
/** Die Streckenauswertung nimmt höchstens 200 km je Anfrage. */
const TRACE_CHUNK_M = 150_000;
const TRACE_CHUNK_POINTS = 15_000;
const WHAT = "Die Routenberechnung";

const MAX_QUEUED = 20;
let queue: Promise<unknown> = Promise.resolve();
let queued = 0;

/** Hält den Abstand, auch wenn mehrere Anfragen gleichzeitig kommen. */
function spaced<T>(task: () => Promise<T>): Promise<T> {
  if (queued >= MAX_QUEUED) return Promise.reject(rateLimited(WHAT));
  queued++;
  const result = queue.then(task).finally(() => queued--);
  queue = result
    .catch(() => {})
    .then(() => new Promise((r) => setTimeout(r, SPACING_MS)));
  return result;
}

interface Trip {
  summary: { length: number; time: number; has_ferry?: boolean };
  legs: {
    shape: string;
    maneuvers?: {
      ferry?: boolean;
      begin_shape_index: number;
      end_shape_index: number;
    }[];
  }[];
}

/** Zusätze für die Varianten sparsamer und schöner Routen. */
export interface CostingExtra {
  use_ferry?: number;
  use_highways?: number;
  use_tolls?: number;
  shortest?: boolean;
}

function autoOptions(request: RouteRequest, extra: CostingExtra = {}) {
  const { avoidFerries, unpaved, height, width, topSpeed } = request;
  return {
    ...(height && { height }),
    ...(width && { width }),
    ...(topSpeed && { top_speed: topSpeed }),
    ...(avoidFerries && { use_ferry: 0 }),
    ...(unpaved && { shortest: true }),
    ...extra,
  };
}

export function valhallaBody(request: RouteRequest, extra?: CostingExtra) {
  return {
    locations: request.points.map((p) => ({ lat: p.lat, lon: p.lng })),
    costing: "auto",
    costing_options: { auto: autoOptions(request, extra) },
    units: "kilometers",
    directions_type: "maneuvers",
  };
}

function post(endpoint: string, body: unknown, fetcher: typeof fetch) {
  return spaced(() =>
    fetcher(`${BASE}/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": CLIENT_ID,
        "X-Client-Id": CLIENT_ID,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    }),
  );
}

/** Teilt den Verlauf in Stücke, die sich in einer Anfrage auswerten lassen. */
export function chunks(path: Coordinates[]): Coordinates[][] {
  const result: Coordinates[][] = [];
  let start = 0;
  let meters = 0;
  for (let i = 1; i < path.length; i++) {
    meters += pathLength([path[i - 1], path[i]]);
    if (meters >= TRACE_CHUNK_M || i - start >= TRACE_CHUNK_POINTS) {
      result.push(path.slice(start, i + 1));
      start = i;
      meters = 0;
    }
  }
  if (start < path.length - 1) result.push(path.slice(start));
  return result;
}

/** Unbefestigte Meter entlang der Route. Ohne Antwort bleibt es offen. */
export async function unpavedMeters(
  path: Coordinates[],
  request: RouteRequest,
  fetcher: typeof fetch,
  extra?: CostingExtra,
): Promise<number | null> {
  let kilometers = 0;
  for (const part of chunks(path)) {
    const response = await post(
      "trace_attributes",
      {
        shape: part.map((p) => ({ lat: p.lat, lon: p.lng })),
        costing: "auto",
        costing_options: { auto: autoOptions(request, extra) },
        shape_match: "map_snap",
        units: "kilometers",
        filters: {
          attributes: ["edge.length", "edge.unpaved"],
          action: "include",
        },
      },
      fetcher,
    ).catch(() => null);
    if (!response?.ok) return null;
    const { edges = [] } = (await response.json()) as {
      edges?: { length: number; unpaved?: boolean }[];
    };
    for (const edge of edges) if (edge.unpaved) kilometers += edge.length;
  }
  return Math.round(kilometers * 1000);
}

export type RawRoute = Omit<RouteResult, "unpavedM" | "info"> & {
  /** Punktnummern im vollen Verlauf. */
  ferries?: IndexRange[];
};

/** Verbindet die Teilstrecken und merkt sich, wo eine Fähre fährt. */
function joinLegs(legs: Trip["legs"]) {
  const path: Coordinates[] = [];
  const ferries: IndexRange[] = [];
  for (const leg of legs) {
    const offset = path.length;
    for (const m of leg.maneuvers ?? []) {
      if (!m.ferry) continue;
      ferries.push([offset + m.begin_shape_index, offset + m.end_shape_index]);
    }
    for (const point of decodePolyline6(leg.shape)) path.push(point);
  }
  return { path, ...(ferries.length && { ferries }) };
}

/** Eine Route mit vollem Verlauf, ohne Auswertung des Schotters. */
export async function fetchRoute(
  request: RouteRequest,
  fetcher: typeof fetch = fetch,
  extra?: CostingExtra,
): Promise<RawRoute> {
  const response = await post(
    "route",
    valhallaBody(request, extra),
    fetcher,
  ).catch((error) => {
    throw error instanceof ServiceError ? error : unavailable(WHAT);
  });
  if (response.status === 429) throw rateLimited(WHAT);
  if (response.status === 400) {
    throw new ServiceError(
      422,
      "no_route",
      "Zu diesen Stationen und Fahrzeugmaßen gibt es keine Route.",
    );
  }
  if (!response.ok) throw unavailable(WHAT);
  const { trip } = (await response.json()) as { trip: Trip };
  return {
    ...joinLegs(trip.legs),
    distanceM: Math.round(trip.summary.length * 1000),
    durationS: Math.round(trip.summary.time),
    hasFerry: !!trip.summary.has_ferry,
  };
}

export async function calculateRoute(
  request: RouteRequest,
  fetcher: typeof fetch = fetch,
): Promise<RouteResult> {
  let route = await fetchRoute(request, fetcher);
  // Die kürzeste Strecke missachtet „Fähren vermeiden“.
  if (request.unpaved && request.avoidFerries && route.hasFerry) {
    route = await fetchRoute({ ...request, unpaved: false }, fetcher);
  }
  const unpavedM = isLongDay(request.points)
    ? null
    : await unpavedMeters(route.path, request, fetcher);
  return finishRoute(route, unpavedM);
}

/** Mindestanteil auf dem Wasser, sonst ist es keine Überfahrt mit Fähre. */
const SEA_SHARE = 0.8;

/**
 * Seeweg zwischen zwei Orten aus den Fährlinien der Karte. Gibt es keinen,
 * bleibt die Luftlinie (Flug, Nachtzug, unbekannte Fähre).
 */
export async function calculateSeaRoute(
  request: RouteRequest,
  fetcher: typeof fetch = fetch,
): Promise<RouteResult> {
  const { points } = request;
  const straight: RouteResult = {
    path: points,
    distanceM: Math.round(pathLength(points)),
    durationS: 0,
    hasFerry: false,
    unpavedM: null,
  };
  let route: RawRoute;
  try {
    route = await fetchRoute({ points, avoidFerries: false }, fetcher, {
      use_ferry: 1,
      use_highways: 0,
    });
  } catch (error) {
    if (error instanceof ServiceError && error.status === 422) return straight;
    throw error;
  }
  const atSea = (route.ferries ?? []).reduce(
    (sum, [from, to]) => sum + pathLength(route.path.slice(from, to + 1)),
    0,
  );
  return atSea >= SEA_SHARE * pathLength(route.path)
    ? finishRoute(route, null)
    : straight;
}

/** Verkleinert den Verlauf und legt die Fähr-Abschnitte zu den Angaben. */
export function finishRoute(
  { path, ferries, ...route }: RawRoute,
  unpavedM: number | null,
  info?: RouteResult["info"],
): RouteResult {
  const small = simplifyWithFerries(path, ferries ?? [], TOLERANCE_M);
  return {
    ...route,
    path: small.path,
    unpavedM,
    // Auch leer, sonst würde eine Route mit Fähre immer neu geholt.
    ...((info || ferries || route.hasFerry) && {
      info: {
        ...info,
        ...((ferries || route.hasFerry) && { ferries: small.ferries }),
      },
    }),
  };
}

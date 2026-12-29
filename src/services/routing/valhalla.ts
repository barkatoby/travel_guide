/**
 * Routen vom Valhalla-Server des FOSSGIS e.V. (ADR 0011). Läuft nur auf dem
 * Server. Freiwilligen-Dienst: höchstens eine Anfrage je Sekunde.
 */
import { decodePolyline6, simplify } from "@/domain/routing";
import { rateLimited, ServiceError, unavailable } from "./errors";
import type { RouteRequest, RouteResult } from "./types";

const URL = "https://valhalla1.openstreetmap.de/route";
const CLIENT_ID = "travel-guide-dashboard";
const SPACING_MS = 1100;
const TOLERANCE_M = 20;
const WHAT = "Die Routenberechnung";

let queue: Promise<unknown> = Promise.resolve();

/** Hält den Abstand, auch wenn mehrere Anfragen gleichzeitig kommen. */
function spaced<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result
    .catch(() => {})
    .then(() => new Promise((r) => setTimeout(r, SPACING_MS)));
  return result;
}

interface Trip {
  summary: { length: number; time: number; has_ferry?: boolean };
  legs: { shape: string }[];
}

export function valhallaBody(request: RouteRequest) {
  const { points, avoidFerries, height, width, topSpeed } = request;
  return {
    locations: points.map((p) => ({ lat: p.lat, lon: p.lng })),
    costing: "auto",
    costing_options: {
      auto: {
        ...(height && { height }),
        ...(width && { width }),
        ...(topSpeed && { top_speed: topSpeed }),
        ...(avoidFerries && { use_ferry: 0 }),
      },
    },
    units: "kilometers",
    directions_type: "none",
  };
}

export async function calculateRoute(
  request: RouteRequest,
  fetcher: typeof fetch = fetch,
): Promise<RouteResult> {
  const response = await spaced(() =>
    fetcher(URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": CLIENT_ID,
        "X-Client-Id": CLIENT_ID,
      },
      body: JSON.stringify(valhallaBody(request)),
      signal: AbortSignal.timeout(30_000),
    }),
  ).catch(() => {
    throw unavailable(WHAT);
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
  const path = trip.legs.flatMap((leg) => decodePolyline6(leg.shape));
  return {
    path: simplify(path, TOLERANCE_M),
    distanceM: Math.round(trip.summary.length * 1000),
    durationS: Math.round(trip.summary.time),
    hasFerry: !!trip.summary.has_ferry,
  };
}

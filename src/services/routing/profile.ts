/**
 * Sparsame und schöne Routen (ADR 0015): mehrere Varianten vom Routendienst,
 * bewertet von der App. Läuft nur auf dem Server.
 */
import { distanceMeters, pathLength } from "@/domain/geo";
import type { Coordinates } from "@/domain/places";
import {
  ECO_SPEED_KMH,
  fuelEstimate,
  pickRoute,
  scenicScore,
  type Highlight,
  type ProfileInfo,
} from "@/domain/route-profile";
import { isLongDay, MAX_WAYPOINTS } from "@/domain/routing";
import { alongPath } from "@/domain/scenery";
import { viewpointsIn } from "../discovery/geoapify-places";
import { sceneryAlong } from "./scenery";
import type { RouteRequest, RouteResult } from "./types";
import {
  fetchRoute,
  finishRoute,
  unpavedMeters,
  type CostingExtra,
  type RawRoute,
} from "./valhalla";

const VIA_NEAR_M = 5000;
const SEEN_NEAR_M = 1000;
const MAX_VIA = 2;

interface Candidate extends RawRoute {
  request: RouteRequest;
  extra: CostingExtra;
}

interface Deps {
  fetcher?: typeof fetch;
  geoapifyKey?: string;
}

/** Die schnellste Route muss gelingen, weitere Varianten dürfen ausfallen. */
async function candidates(
  request: RouteRequest,
  variants: { request?: RouteRequest; extra?: CostingExtra }[],
  fetcher: typeof fetch,
): Promise<Candidate[]> {
  const found: Candidate[] = [];
  for (const [i, variant] of [{}, ...variants].entries()) {
    const full = { request, extra: {}, ...variant };
    try {
      found.push({
        ...full,
        ...(await fetchRoute(full.request, fetcher, full.extra)),
      });
    } catch (error) {
      if (i === 0) throw error;
    }
  }
  return withoutFerries(request, found);
}

/**
 * „Fähren vermeiden“ gilt für jede Variante, sofern es einen Landweg gibt: Die
 * kürzeste Strecke (`shortest`) missachtet den Wunsch beim Routendienst.
 */
function withoutFerries<T extends Candidate>(
  request: RouteRequest,
  found: T[],
): T[] {
  if (!request.avoidFerries) return found;
  return found.filter(
    (c, i) =>
      i === 0 || !c.hasFerry || (found[0].hasFerry && !c.extra.shortest),
  );
}

const finish = async (
  { request, extra, ...route }: Candidate,
  info: ProfileInfo,
  fetcher: typeof fetch,
  unpavedM?: number | null,
): Promise<RouteResult> =>
  finishRoute(
    route,
    unpavedM !== undefined
      ? unpavedM
      : await unpavedMeters(route.path, request, fetcher, extra),
    info,
  );

async function eco(request: RouteRequest, fetcher: typeof fetch) {
  const capped = {
    ...request,
    topSpeed: Math.min(request.topSpeed ?? ECO_SPEED_KMH, ECO_SPEED_KMH),
  };
  const found = await candidates(
    request,
    [
      { request: capped },
      { request: capped, extra: { use_highways: 0.2 } },
      { extra: { shortest: true } },
    ],
    fetcher,
  );
  const fuel = (c: Candidate) => fuelEstimate(c.distanceM, c.durationS);
  const best = pickRoute(found, (c) => -fuel(c));
  const saved = Math.round((1 - fuel(best) / fuel(found[0])) * 100);
  return finish(
    best,
    {
      ...(best.request.topSpeed !== request.topSpeed && {
        maxKmh: best.request.topSpeed,
      }),
      ...(saved > 0 && { savedPercent: saved }),
    },
    fetcher,
  );
}

/** Fügt ein Zwischenziel dort ein, wo es den kleinsten Umweg macht. */
export function insertVia(points: Coordinates[], via: Coordinates) {
  let at = 1;
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const extra =
      distanceMeters(points[i - 1], via) +
      distanceMeters(via, points[i]) -
      distanceMeters(points[i - 1], points[i]);
    if (extra < best) {
      best = extra;
      at = i;
    }
  }
  return [...points.slice(0, at), via, ...points.slice(at)];
}

function box(path: Coordinates[]) {
  const lat = path.map((p) => p.lat);
  const lng = path.map((p) => p.lng);
  return {
    south: Math.min(...lat) - 0.05,
    north: Math.max(...lat) + 0.05,
    west: Math.min(...lng) - 0.08,
    east: Math.max(...lng) + 0.08,
  };
}

async function scenic(
  request: RouteRequest,
  { fetcher = fetch, geoapifyKey }: Deps,
) {
  const found = await candidates(
    request,
    [
      { extra: { use_highways: 0, use_tolls: 0 } },
      { extra: { shortest: true } },
    ],
    fetcher,
  );
  const own: Highlight[] = request.highlights ?? [];

  // Eigene Highlights nahe der schnellsten Route als Zwischenziele.
  const via = alongPath(own, found[0].path, VIA_NEAR_M).slice(
    0,
    Math.min(MAX_VIA, MAX_WAYPOINTS - request.points.length),
  );
  if (via.length) {
    const points = via.reduce(insertVia, request.points);
    const withVia = { ...request, points };
    try {
      found.push({
        request: withVia,
        extra: { use_highways: 0.2 },
        ...(await fetchRoute(withVia, fetcher, { use_highways: 0.2 })),
      });
    } catch {
      // Ein Highlight ohne Straße kostet nur diese Variante.
    }
  }

  const viewpoints = await viewpointsIn(
    box(found[0].path),
    geoapifyKey,
    fetcher,
  ).catch(() => []);

  let unrated = false;
  const rated = [];
  // Noch einmal, weil die Variante über ein Highlight dazugekommen sein kann.
  for (const candidate of withoutFerries(request, found)) {
    const length = pathLength(candidate.path);
    const scenery = await sceneryAlong(candidate.path, length, fetcher).catch(
      () => {
        unrated = true;
        return { water: 0, forest: 0 };
      },
    );
    const unpavedM = await unpavedMeters(
      candidate.path,
      candidate.request,
      fetcher,
      candidate.extra,
    );
    rated.push({
      ...candidate,
      ...scenery,
      unpavedM,
      viewpoints: alongPath(viewpoints, candidate.path, SEEN_NEAR_M).length,
      seen: alongPath(own, candidate.path, SEEN_NEAR_M).map((h) => h.name),
    });
  }
  const best = pickRoute(rated, (c) =>
    scenicScore({
      // Fehlt für eine Variante die Karte, zählt sie für keine.
      water: unrated ? 0 : c.water,
      forest: unrated ? 0 : c.forest,
      unpaved: c.distanceM ? (c.unpavedM ?? 0) / c.distanceM : 0,
      viewpoints: c.viewpoints,
      highlights: c.seen.length,
    }),
  );
  const { water, forest, seen, viewpoints: count, unpavedM, ...route } = best;
  return finish(
    route,
    {
      ...(unrated
        ? { unrated: true }
        : {
            water: Math.round(water * 100),
            forest: Math.round(forest * 100),
          }),
      viewpoints: count,
      ...(seen.length && { highlights: seen }),
    },
    fetcher,
    unpavedM,
  );
}

/**
 * Lange Etappen: eine Anfrage, sparsam mit gedrosseltem Tempo, sonst die
 * schnellste Route. Mehr passt nicht in die Laufzeit des Servers.
 */
async function long(request: RouteRequest, fetcher: typeof fetch) {
  const maxKmh =
    request.profile === "eco"
      ? Math.min(request.topSpeed ?? ECO_SPEED_KMH, ECO_SPEED_KMH)
      : undefined;
  const route = await fetchRoute(
    maxKmh ? { ...request, topSpeed: maxKmh } : request,
    fetcher,
  );
  return finishRoute(route, null, {
    long: true,
    ...(maxKmh && maxKmh !== request.topSpeed && { maxKmh }),
  });
}

export function calculateProfileRoute(
  request: RouteRequest,
  deps: Deps = {},
): Promise<RouteResult> {
  if (isLongDay(request.points)) {
    return long(request, deps.fetcher ?? fetch);
  }
  return request.profile === "scenic"
    ? scenic(request, deps)
    : eco(request, deps.fetcher ?? fetch);
}

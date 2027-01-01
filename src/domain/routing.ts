/** Regeln für berechnete Straßenrouten (ADR 0011). */
import { distanceMeters, formatDistance, pathLength } from "./geo";
import { formatDuration } from "./gpx";
import type { Coordinates } from "./places";
import { dayLegs, type Leg, type RouteDay } from "./overview";
import type {
  Highlight,
  IndexRange,
  ProfileInfo,
  RouteProfile,
} from "./route-profile";
import { alongPath } from "./scenery";
import type { TripVehicle } from "./vehicle";

export const ROUTE_SOURCE = "valhalla";
/**
 * Ab dieser Luftlinie rechnet der Server nur eine Route ohne Auswertung: Mehr
 * schafft er nicht in den 30 Sekunden, die eine Anfrage dauern darf.
 */
const LONG_DAY_M = 250_000;
export const isLongDay = (points: Coordinates[]) =>
  pathLength(points) > LONG_DAY_M;
/** Mehr Stationen nimmt der Routendienst nicht in einer Anfrage. */
export const MAX_WAYPOINTS = 20;
/** Ab diesem Mehr an Schotter lohnt sich die Alternative. */
export const UNPAVED_GAIN_M = 2000;
/** So nah muss ein eigener Ort an der Luftlinie liegen, um mitzuzählen. */
const HIGHLIGHT_NEAR_M = 15_000;
const MAX_HIGHLIGHTS = 30;

/** Kennung der Schotter-Alternative, aus der des Reisetags abgeleitet. */
export function alternativeId(dayId: string): string {
  const head = (parseInt(dayId.slice(0, 8), 16) ^ 0xa17e0000) >>> 0;
  return head.toString(16).padStart(8, "0") + dayId.slice(8);
}

/** Kennung des Seewegs vor einem Reisetag. */
export function transferId(dayId: string): string {
  const head = (parseInt(dayId.slice(0, 8), 16) ^ 0x5ea10000) >>> 0;
  return head.toString(16).padStart(8, "0") + dayId.slice(8);
}

export interface RouteOptions {
  avoidFerries: boolean;
  unpaved: boolean;
  vehicle: TripVehicle | null;
  /** Ohne Angabe die schnellste Route. */
  profile?: RouteProfile;
  highlights?: Highlight[];
}

export interface ComputedRoute {
  id: string;
  path: Coordinates[];
  distanceM: number | null;
  durationS: number | null;
  hasFerry: boolean;
  unpavedM?: number | null;
  source: string | null;
  inputKey: string | null;
  info?: ProfileInfo | null;
}

export type PlanDay = RouteDay & {
  avoid_ferries?: boolean;
  use_unpaved?: boolean;
  /** Null: die Wahl der Reise gilt. */
  route_profile?: string | null;
};

export interface DayDistance extends Leg {
  /** Stationen ohne direkte Wiederholung. */
  waypoints: Coordinates[];
  options: RouteOptions;
  /** Null, wenn es nichts zu berechnen gibt. */
  key: string | null;
  /** Kilometer und Linie stammen aus einer passenden Straßenroute. */
  road: boolean;
  durationS: number | null;
  hasFerry: boolean;
  unpavedM: number | null;
  path: Coordinates[];
  /** Eingabe der Schotter-Alternative; null, wo keine gesucht wird. */
  alternativeKey: string | null;
  /** Schon berechnet, auch wenn sie sich nicht lohnt. */
  alternativeChecked: boolean;
  alternative: ComputedRoute | null;
  profile: RouteProfile;
  info: ProfileInfo | null;
}

const point = (p: Coordinates) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;

/** Kurzform einer Liste, damit der Schlüssel klein bleibt. */
function hash(text: string): string {
  if (!text) return "";
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 16777619) >>> 0;
  }
  return `:${value.toString(16)}`;
}

/** Alles, was in eine Route einfließt. Ändert es sich, ist sie veraltet. */
export function routeKey(points: Coordinates[], o: RouteOptions): string {
  const v = o.vehicle;
  return [
    points.map(point).join(";"),
    o.avoidFerries ? "f" : "",
    o.unpaved ? "u" : "",
    v ? `${v.height}x${v.width}@${v.topSpeed ?? ""}` : "",
    // Nur angehängt, wo gewählt: Gespeicherte Routen bleiben gültig.
    ...(o.profile && o.profile !== "fast"
      ? [o.profile + hash(o.highlights?.map(point).sort().join(";") ?? "")]
      : []),
  ].join("|");
}

/**
 * Etappen je Tag wie `dayLegs`, mit Straßenkilometern, wo eine Route zu den
 * heutigen Stationen, Schaltern und Fahrzeugmaßen passt.
 */
export function dayDistances(
  days: PlanDay[],
  stops: { dayId: string | null; placeId: string; status?: string }[],
  coordinates: Map<string, Coordinates | null>,
  routes: ComputedRoute[],
  vehicle: TripVehicle | null,
  tripProfile: RouteProfile = "fast",
  highlights: Highlight[] = [],
): DayDistance[] {
  const byId = new Map(routes.map((r) => [r.id, r]));
  return dayLegs(days, stops, coordinates).map((leg, i) => {
    const waypoints = leg.points.filter(
      (p, n) => n === 0 || point(p) !== point(leg.points[n - 1]),
    );
    const profile =
      (days[i].route_profile as RouteProfile | null) ?? tripProfile;
    const taken = new Set(waypoints.map(point));
    const options = {
      avoidFerries: !!days[i].avoid_ferries,
      // Die Schotter-Wahl gehört zur schnellsten Route.
      unpaved: profile === "fast" && !!days[i].use_unpaved,
      vehicle,
      profile,
      highlights:
        profile === "scenic"
          ? alongPath(
              highlights.filter((h) => !taken.has(point(h))),
              waypoints,
              HIGHLIGHT_NEAR_M,
            ).slice(0, MAX_HIGHLIGHTS)
          : [],
    };
    const key = waypoints.length > 1 ? routeKey(waypoints, options) : null;
    const fits = (r: ComputedRoute | undefined) =>
      !!key &&
      r?.source === ROUTE_SOURCE &&
      r.inputKey === key &&
      r.path.length > 1;
    // Nach „Diese nehmen“ passt die gespeicherte Alternative schon.
    const route = [
      byId.get(leg.dayId),
      byId.get(alternativeId(leg.dayId)),
    ].find(fits);
    const road = !!route;
    const alternativeKey =
      key && profile === "fast" && !options.unpaved && !isLongDay(waypoints)
        ? routeKey(waypoints, { ...options, unpaved: true })
        : null;
    const other = alternativeKey
      ? byId.get(alternativeId(leg.dayId))
      : undefined;
    // Ohne Schotterangabe gilt sie nicht als geprüft und wird nachgeholt.
    const checked =
      !!other && other.inputKey === alternativeKey && other.unpavedM != null;
    const worthIt =
      road &&
      checked &&
      route!.unpavedM != null &&
      other!.unpavedM! - route!.unpavedM! >= UNPAVED_GAIN_M;
    return {
      ...leg,
      waypoints,
      options,
      key,
      road,
      meters: road ? (route!.distanceM ?? leg.meters) : leg.meters,
      durationS: road ? route!.durationS : null,
      hasFerry: road && route!.hasFerry,
      path: road ? route!.path : leg.points,
      unpavedM: road ? (route!.unpavedM ?? null) : null,
      alternativeKey,
      alternativeChecked: checked,
      alternative: worthIt ? other! : null,
      profile,
      info: road ? (route!.info ?? null) : null,
    };
  });
}

/** Darunter sind es meist Hofzufahrten und Parkplätze. */
const OFFROAD_FROM_M = 100;

/** Führt die berechnete Straßenroute über unbefestigten Untergrund? */
export const isOffroad = (day: Pick<DayDistance, "road" | "unpavedM">) =>
  day.road && (day.unpavedM ?? 0) >= OFFROAD_FROM_M;

/** Kilometer und Zeit eines Tages, Luftlinie immer als solche benannt. */
export function daySummary(day: DayDistance): string {
  if (day.meters <= 0) return "";
  const km = formatDistance(day.meters);
  if (!day.road) return `${km} Luftlinie`;
  return [
    km,
    day.durationS !== null && `ca. ${formatDuration(day.durationS)}`,
    day.hasFerry && "mit Fähre",
    isOffroad(day) && `${formatDistance(day.unpavedM!)} Schotter`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Zusatz an Summen, wenn Tage noch Luftlinie sind. */
export function totalNote(days: DayDistance[]): string {
  const counted = days.filter((d) => d.meters > 0);
  const straight = counted.filter((d) => !d.road).length;
  if (straight === 0) return "";
  return straight === counted.length ? " (Luftlinie)" : " (teils Luftlinie)";
}

/** Verlauf in der Kodierung von Valhalla (Polyline mit 6 Nachkommastellen). */
export function decodePolyline6(text: string): Coordinates[] {
  const path: Coordinates[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = text.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < text.length) {
    lat += next();
    lng += next();
    path.push({ lat: lat / 1e6, lng: lng / 1e6 });
  }
  return path;
}

/** Vereinfacht nach Douglas-Peucker, damit Routen klein bleiben. */
export function simplify(path: Coordinates[], toleranceM: number) {
  if (path.length < 3) return path;
  const METERS_PER_DEGREE = 111_320;
  const scale = Math.cos((path[0].lat * Math.PI) / 180);
  const xy = path.map((p) => [
    p.lng * scale * METERS_PER_DEGREE,
    p.lat * METERS_PER_DEGREE,
  ]);
  const keep = new Set([0, path.length - 1]);
  const open = [[0, path.length - 1]];
  while (open.length) {
    const [from, to] = open.pop()!;
    const [ax, ay] = xy[from];
    const dx = xy[to][0] - ax;
    const dy = xy[to][1] - ay;
    const length = dx * dx + dy * dy;
    let worst = 0;
    let at = 0;
    for (let i = from + 1; i < to; i++) {
      const px = xy[i][0] - ax;
      const py = xy[i][1] - ay;
      const t = length
        ? Math.max(0, Math.min(1, (px * dx + py * dy) / length))
        : 0;
      const distance = Math.hypot(px - t * dx, py - t * dy);
      if (distance > worst) {
        worst = distance;
        at = i;
      }
    }
    if (worst > toleranceM) {
      keep.add(at);
      open.push([from, at], [at, to]);
    }
  }
  return path.filter((_, i) => keep.has(i));
}

/** Vereinfacht, ohne die Punkte zu verlieren, an denen Fähren an- und ablegen. */
export function simplifyWithFerries(
  path: Coordinates[],
  ferries: IndexRange[],
  toleranceM: number,
): { path: Coordinates[]; ferries: IndexRange[] } {
  const cuts = [...new Set([0, ...ferries.flat(), path.length - 1])].sort(
    (a, b) => a - b,
  );
  const result = path.slice(0, 1);
  const moved = new Map([[0, 0]]);
  for (let i = 1; i < cuts.length; i++) {
    const part = path.slice(cuts[i - 1], cuts[i] + 1);
    result.push(...simplify(part, toleranceM).slice(1));
    moved.set(cuts[i], result.length - 1);
  }
  return {
    path: result,
    ferries: ferries.map(([from, to]) => [moved.get(from)!, moved.get(to)!]),
  };
}

/** Routen mit Fähre von früher wissen noch nicht, wo sie fährt. */
export const needsFerries = (route: Pick<ComputedRoute, "hasFerry" | "info">) =>
  route.hasFerry && !route.info?.ferries;

/** Darunter ist es kein Sprung, nur zwei Punkte am selben Ziel. */
const TRANSFER_FROM_M = 5000;

/** Überfahrt zwischen dem Ende eines Tages und dem Start eines späteren. */
export interface Transfer {
  /** Der Tag, an dem man ankommt. */
  dayId: string;
  waypoints: Coordinates[];
  key: string;
  /** Der Verlauf ist schon ermittelt, als Seeweg oder als Luftlinie. */
  known: boolean;
  path: Coordinates[];
}

/**
 * Endet ein Tag woanders, als der nächste beginnt, liegt dazwischen eine
 * Überfahrt (Fähre, Flug, Nachtzug). Fehlt einem der beiden Orte die Lage,
 * bleibt sie weg, statt von einem falschen Ort auszugehen.
 */
export function dayTransfers(
  legs: Pick<DayDistance, "dayId" | "fromId" | "toId">[],
  coordinates: Map<string, Coordinates | null>,
  routes: ComputedRoute[],
): Transfer[] {
  const byId = new Map(routes.map((r) => [r.id, r]));
  let last: string | null = null;
  return legs.flatMap((leg) => {
    const from = last && coordinates.get(last);
    const to = leg.fromId && coordinates.get(leg.fromId);
    last = leg.toId ?? last;
    if (!from || !to || distanceMeters(from, to) < TRANSFER_FROM_M) return [];
    const waypoints = [from, to];
    const key = `sea|${waypoints.map(point).join(";")}`;
    const route = byId.get(transferId(leg.dayId));
    const known =
      route?.source === ROUTE_SOURCE &&
      route.inputKey === key &&
      route.path.length > 1;
    return [
      {
        dayId: leg.dayId,
        waypoints,
        key,
        known,
        path: known ? route.path : waypoints,
      },
    ];
  });
}

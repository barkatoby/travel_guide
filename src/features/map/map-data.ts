import { distanceMeters, pathLength } from "@/domain/geo";
import type { Coordinates } from "@/domain/places";
import type { IndexRange } from "@/domain/route-profile";
import { ROUTE_SOURCE, type DayDistance } from "@/domain/routing";
import type { RouteKind, StoredRoute } from "@/services/data/routes";

/** Reine Aufbereitung für die Karte, ohne Kartenbibliothek. */

export const CATEGORY_COLORS: Record<string, string> = {
  sight: "#7a3e8e",
  nature: "#2f7d32",
  accommodation: "#1f5fa8",
  camping: "#8a5a00",
  activity: "#c0392b",
  food: "#b0306a",
  supply: "#4d6470",
  transport: "#23272a",
  other: "#1d5a5e",
};
export const FALLBACK_COLOR = "#1d5a5e";

export interface MapPlace {
  id: string;
  name: string;
  categoryKey: string | null;
  category_id: string | null;
  coordinates: Coordinates | null;
  description: string | null;
  address: string | null;
  trips: { tripId: string }[];
}

export type Located<T extends MapPlace = MapPlace> = T & {
  coordinates: Coordinates;
};

export interface MapFilter {
  tripId: string;
  hiddenCategories: string[];
  text: string;
  radiusKm: number | null;
  center: Coordinates | null;
}

/** Orte ohne Kategorie werden unter diesem Schlüssel ein- und ausgeblendet. */
export const NO_CATEGORY = "none";

export function visiblePlaces<T extends MapPlace>(
  places: T[],
  filter: MapFilter,
): Located<T>[] {
  const needle = filter.text.trim().toLocaleLowerCase("de");
  const found = places.filter(
    (place): place is Located<T> =>
      !!place.coordinates &&
      (!filter.tripId || place.trips.some((t) => t.tripId === filter.tripId)) &&
      !filter.hiddenCategories.includes(place.category_id ?? NO_CATEGORY) &&
      (!needle ||
        [place.name, place.description, place.address].some((value) =>
          value?.toLocaleLowerCase("de").includes(needle),
        )) &&
      (!filter.radiusKm ||
        !filter.center ||
        distanceMeters(filter.center, place.coordinates) <=
          filter.radiusKm * 1000),
  );
  const center = filter.center;
  if (!center) return found;
  return found.sort(
    (a, b) =>
      distanceMeters(center, a.coordinates) -
      distanceMeters(center, b.coordinates),
  );
}

export interface DayPoints {
  dayId: string;
  tripId: string;
  points: Coordinates[];
  /** Kilometer der Straßenroute; ohne sie sind die Punkte Luftlinie. */
  roadMeters?: number;
  ferries?: IndexRange[];
  /** Schotter-Alternative dieses Tages. */
  alternative?: {
    points: Coordinates[];
    meters: number;
    ferries?: IndexRange[];
  };
}

/**
 * Je Tag die Straßenroute, wo eine passende berechnet ist, sonst die gerade
 * Verbindung der Stationen. Nie beides.
 */
export function dayLines(
  distances: DayDistance[],
  tripId: string,
): DayPoints[] {
  return distances
    .map((d) => ({
      dayId: d.dayId,
      tripId,
      points: d.road ? d.path : d.waypoints,
      ...(d.road && { roadMeters: d.meters }),
      ...(d.info?.ferries && { ferries: d.info.ferries }),
      ...(d.alternative && {
        alternative: {
          points: d.alternative.path,
          meters: d.alternative.distanceM ?? pathLength(d.alternative.path),
          ...(d.alternative.info?.ferries && {
            ferries: d.alternative.info.ferries,
          }),
        },
      }),
    }))
    .filter((day) => day.points.length > 1);
}

/** Darunter ist es kein Sprung, nur zwei Punkte am selben Ziel. */
const TRANSFER_FROM_M = 5000;

export interface Transfer {
  tripId: string;
  path: Coordinates[];
}

/**
 * Endet ein Tag woanders, als der nächste beginnt, liegt dazwischen eine
 * Überfahrt (Fähre, Flug, Nachtzug). Fehlt einem der beiden Orte die Lage,
 * bleibt die Linie weg, statt von einem falschen Ort auszugehen.
 */
export function transferLines(
  legs: Pick<DayDistance, "fromId" | "toId">[],
  tripId: string,
  coordinates: Map<string, Coordinates | null>,
): Transfer[] {
  let last: string | null = null;
  return legs.flatMap((leg) => {
    const from = last && coordinates.get(last);
    const to = leg.fromId && coordinates.get(leg.fromId);
    last = leg.toId ?? last;
    return from && to && distanceMeters(from, to) >= TRANSFER_FROM_M
      ? [{ tripId, path: [from, to] }]
      : [];
  });
}

export type LineLayer = "days" | "transfer" | RouteKind;

export const LINE_LABELS: Record<LineLayer, string> = {
  days: "Tagesetappen ohne Route (Luftlinie)",
  transfer: "Überfahrten, z. B. Fähre (Luftlinie)",
  planned: "Geplante Routen",
  alternative: "Alternativrouten",
  actual: "Tatsächliche Routen",
};

export interface Line {
  layer: LineLayer;
  path: Coordinates[];
  meters: number;
  ferries?: IndexRange[];
}

/** Zerlegt eine Linie in Straßen- und Fährstücke, zum Zeichnen. */
export function lineParts({ layer, path, ferries = [] }: Line) {
  if (layer === "transfer") return [{ path, style: "ferry" as const }];
  const parts: { path: Coordinates[]; style: LineLayer | "ferry" }[] = [];
  const add = (from: number, to: number, style: LineLayer | "ferry") => {
    if (to > from) parts.push({ path: path.slice(from, to + 1), style });
  };
  let done = 0;
  for (const [from, to] of ferries) {
    add(done, from, layer);
    add(from, to, "ferry");
    done = to;
  }
  add(done, path.length - 1, layer);
  return parts;
}

export function visibleLines(
  days: DayPoints[],
  routes: StoredRoute[],
  tripId: string,
  layers: LineLayer[],
  driven: {
    tripId: string;
    path: Coordinates[];
    meters: number;
    ferries?: IndexRange[];
  }[] = [],
  transfers: Transfer[] = [],
): Line[] {
  const lines: (Line & { tripId: string })[] = [
    ...days.map((d) => ({
      layer:
        d.roadMeters === undefined ? ("days" as const) : ("planned" as const),
      tripId: d.tripId,
      path: d.points,
      meters: d.roadMeters ?? pathLength(d.points),
      ferries: d.ferries,
    })),
    ...days.flatMap((d) =>
      d.alternative
        ? [
            {
              layer: "alternative" as const,
              tripId: d.tripId,
              path: d.alternative.points,
              meters: d.alternative.meters,
              ferries: d.alternative.ferries,
            },
          ]
        : [],
    ),
    ...driven.map((d) => ({ ...d, layer: "actual" as const })),
    ...transfers.map((t) => ({
      ...t,
      layer: "transfer" as const,
      meters: pathLength(t.path),
    })),
    // Berechnete Routen stecken schon in den Tagen; veraltete bleiben weg.
    ...routes
      .filter((r) => r.source !== ROUTE_SOURCE)
      .map((r) => ({
        layer: r.kind,
        tripId: r.tripId,
        path: r.path,
        meters: r.distanceM ?? pathLength(r.path),
        ferries: r.info?.ferries,
      })),
  ];
  return lines.filter(
    (line) =>
      line.path.length > 1 &&
      layers.includes(line.layer) &&
      (!tripId || line.tripId === tripId),
  );
}

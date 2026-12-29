import { distanceMeters, pathLength } from "@/domain/geo";
import type { Coordinates } from "@/domain/places";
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
}

interface DayRow {
  id: string;
  trip_id: string;
  date: string;
  start_place_id: string | null;
  end_place_id: string | null;
  overnight_place_id: string | null;
}

interface StopRow {
  dayId: string | null;
  placeId: string;
}

/**
 * Verbindet je Tag Start, Zwischenstopps, Ziel und Übernachtung in dieser
 * Reihenfolge. Das sind Luftlinien, keine Straßenrouten.
 */
export function dayLines(
  days: DayRow[],
  stops: StopRow[],
  places: MapPlace[],
): DayPoints[] {
  const located = new Map(places.map((p) => [p.id, p.coordinates]));
  return days
    .map((day) => {
      const ids = [
        day.start_place_id,
        ...stops.filter((s) => s.dayId === day.id).map((s) => s.placeId),
        day.end_place_id,
        day.overnight_place_id,
      ];
      const points = ids
        // Dasselbe Ziel als Übernachtung ergibt keinen zweiten Abschnitt.
        .filter((id, i) => id && id !== ids[i - 1])
        .map((id) => located.get(id!))
        .filter((p): p is Coordinates => !!p);
      return { dayId: day.id, tripId: day.trip_id, points };
    })
    .filter((day) => day.points.length > 1);
}

export type LineLayer = "days" | RouteKind;

export const LINE_LABELS: Record<LineLayer, string> = {
  days: "Tagesetappen (Luftlinie)",
  planned: "Geplante Routen",
  alternative: "Alternativrouten",
  actual: "Tatsächliche Routen",
};

export interface Line {
  layer: LineLayer;
  path: Coordinates[];
  meters: number;
}

export function visibleLines(
  days: DayPoints[],
  routes: StoredRoute[],
  tripId: string,
  layers: LineLayer[],
): Line[] {
  const lines: (Line & { tripId: string })[] = [
    ...days.map((d) => ({
      layer: "days" as const,
      tripId: d.tripId,
      path: d.points,
      meters: pathLength(d.points),
    })),
    ...routes.map((r) => ({
      layer: r.kind,
      tripId: r.tripId,
      path: r.path,
      meters: r.distanceM ?? pathLength(r.path),
    })),
  ];
  return lines.filter(
    (line) =>
      line.path.length > 1 &&
      layers.includes(line.layer) &&
      (!tripId || line.tripId === tripId),
  );
}

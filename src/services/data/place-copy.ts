/**
 * Ein Ort gehört zu höchstens einer Reise; eine andere bekommt eine Kopie
 * (docs/adr/0009). Die Datenbank erzwingt das, hier entstehen die Änderungen.
 */
import { coordinatesToEwkt, pointToCoordinates } from "@/domain/places";
import type { Change } from "../sync/engine";

type Stored = Record<string, unknown>;

/** Zeilen vom Gerät, gelöschte eingeschlossen. */
export interface PlaceRows {
  places: Stored[];
  trip_places: Stored[];
  accommodations: Stored[];
  sources: Stored[];
  place_user_data: Stored[];
}

const PLACE = [
  "name",
  "description",
  "category_id",
  "address",
  "country_code",
  "region_id",
  "region",
  "contact",
  "price_info",
  "opening_hours",
  "season",
  "verification_status",
  "verified_at",
  "confidence",
  "research_summary",
  "researched_at",
  "research_rating",
  "activity_kind",
  "wild_spot",
];
const DETAILS = {
  accommodations: [
    "kind",
    "amenities",
    "access_notes",
    "max_height_m",
    "max_length_m",
    "max_weight_kg",
    "reservation_info",
    "season",
  ],
  sources: [
    "url",
    "publisher",
    "retrieved_at",
    "supported_fields",
    "is_official",
  ],
  place_user_data: ["note", "is_favorite", "rating"],
} as const;

const pick = (row: Stored, columns: readonly string[]) =>
  Object.fromEntries(
    columns.filter((c) => row[c] !== undefined).map((c) => [c, row[c]]),
  );

const insert = (
  table: Change["table"],
  fields: Stored,
  local: Stored = fields,
  id: string = crypto.randomUUID(),
): Change => ({ table, id, action: "insert", fields, local });

function linkChange(tripId: string, placeId: string): Change {
  const fields = { trip_id: tripId, place_id: placeId };
  return insert("trip_places", fields, {
    ...fields,
    planning_status: "saved",
    trip_day_id: null,
    position: 0,
  });
}

export function placeToTripChanges(
  rows: PlaceRows,
  userId: string,
  tripId: string,
  placeId: string,
): Change[] {
  const elsewhere = rows.trip_places.some(
    (l) => l.place_id === placeId && l.trip_id !== tripId,
  );
  const place = rows.places.find((p) => p.id === placeId);
  if (!elsewhere || !place) return [linkChange(tripId, placeId)];

  const id = crypto.randomUUID();
  const fields = pick(place, PLACE);
  const coordinates = pointToCoordinates(place.location);
  const details = (Object.keys(DETAILS) as (keyof typeof DETAILS)[]).flatMap(
    (table) =>
      rows[table]
        .filter(
          (row) =>
            row.place_id === placeId &&
            !row.deleted_at &&
            (table !== "place_user_data" || row.user_id === userId),
        )
        .map((row) =>
          insert(table, {
            ...pick(row, DETAILS[table]),
            place_id: id,
            ...(table === "place_user_data" && { user_id: userId }),
          }),
        ),
  );
  return [
    insert(
      "places",
      {
        ...fields,
        location: coordinates && coordinatesToEwkt(coordinates),
      },
      { ...fields, location: place.location ?? null, created_by: userId },
      id,
    ),
    linkChange(tripId, id),
    ...details,
  ];
}

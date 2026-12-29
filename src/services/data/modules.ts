import type { ActivityInput, BookingInput, StayInput } from "@/domain/forms";
import type { GpxTrack } from "@/domain/gpx";
import { AMENITIES, type Amenities } from "@/domain/travel-modules";
import type { Row, SyncedTable } from "../local-db/db";
import type { Change } from "../sync/engine";
import { localDb, save } from "../sync/session";

/** Aktivitäten, Buchungen und Angaben zu Übernachtungsplätzen. */
export type Activity = Row<"activities">;
export type Booking = Row<"bookings">;
export type Stay = Omit<Row<"accommodations">, "amenities"> & {
  amenities: Amenities;
};

async function rows<T>(table: SyncedTable) {
  const db = await localDb();
  const all = (await db.rows(table).toArray()) as unknown as (T & {
    deleted_at: string | null;
  })[];
  return all.filter((row) => !row.deleted_at);
}

const byStart = (a: Activity | Booking, b: Activity | Booking) =>
  (a.starts_at ?? "9999").localeCompare(b.starts_at ?? "9999") ||
  a.title.localeCompare(b.title);

export const listActivities = async (tripId: string) =>
  (await rows<Activity>("activities"))
    .filter((a) => a.trip_id === tripId)
    .sort(byStart);

export const listBookings = async (tripId: string) =>
  (await rows<Booking>("bookings"))
    .filter((b) => b.trip_id === tripId)
    .sort(byStart);

export const getStay = async (placeId: string) =>
  (await rows<Stay>("accommodations")).find((s) => s.place_id === placeId) ??
  null;

function upsert(
  table: SyncedTable,
  existingId: string | undefined,
  fields: Record<string, unknown>,
  onInsert: Record<string, unknown>,
): Change {
  return existingId
    ? { table, id: existingId, action: "update", fields }
    : {
        table,
        id: crypto.randomUUID(),
        action: "insert",
        fields: { ...fields, ...onInsert },
      };
}

const remove = (table: SyncedTable, id: string) =>
  save([
    {
      table,
      id,
      action: "update",
      fields: { deleted_at: new Date().toISOString() },
    },
  ]);

/** Eine GPX-Datei füllt die Werte der Aktivität und legt ihre Linie an. */
export async function saveActivity(
  tripId: string,
  input: ActivityInput,
  track: GpxTrack | null,
  existingId?: string,
) {
  const figures = track
    ? {
        distance_m: track.distanceM,
        ascent_m: track.ascentM,
        descent_m: track.descentM,
        duration_s: track.durationS,
        track: track.track,
      }
    : {};
  const activity = upsert(
    "activities",
    existingId,
    { ...input, ...figures },
    { trip_id: tripId },
  );
  const changes = [activity];
  if (track) {
    const line = track.points.map((p) => [p.lng, p.lat]);
    const fields = {
      trip_id: tripId,
      activity_id: activity.id,
      trip_day_id: input.trip_day_id,
      kind: "planned",
      distance_m: track.distanceM,
      duration_s: track.durationS,
      calculation_source: `GPX: ${input.title}`,
    };
    // Eine neue Datei ersetzt die bisherige Linie dieser Aktivität.
    for (const old of await listGpxRoutes(tripId)) {
      if (old.activity_id !== activity.id) continue;
      changes.push({
        table: "routes",
        id: old.id,
        action: "update",
        fields: { deleted_at: new Date().toISOString() },
      });
    }
    changes.push({
      table: "routes",
      id: crypto.randomUUID(),
      action: "insert",
      fields: {
        ...fields,
        path: `SRID=4326;LINESTRING(${line.map((p) => p.join(" ")).join(", ")})`,
      },
      local: { ...fields, path: { type: "LineString", coordinates: line } },
    });
  }
  await save(changes);
}

export const deleteActivity = (id: string) => remove("activities", id);

export async function listGpxRoutes(tripId: string) {
  return (await rows<Row<"routes">>("routes")).filter(
    (r) => r.trip_id === tripId && r.calculation_source?.startsWith("GPX: "),
  );
}

export const deleteRoute = (id: string) => remove("routes", id);

export async function saveBooking(
  tripId: string,
  input: BookingInput,
  existingId?: string,
) {
  await save([
    upsert(
      "bookings",
      existingId,
      // Ohne Preis braucht es keine Währung.
      { ...input, currency: input.price === null ? null : input.currency },
      { trip_id: tripId },
    ),
  ]);
}

export const deleteBooking = (id: string) => remove("bookings", id);

export async function saveStay(
  placeId: string,
  input: StayInput,
  existingId?: string,
) {
  const amenities: Amenities = {};
  const rest: Record<string, unknown> = { ...input };
  for (const key of Object.keys(AMENITIES) as (keyof typeof AMENITIES)[]) {
    if (input[key] !== undefined) amenities[key] = input[key];
    delete rest[key];
  }
  await save([
    upsert(
      "accommodations",
      existingId,
      { ...rest, amenities },
      { place_id: placeId },
    ),
  ]);
}

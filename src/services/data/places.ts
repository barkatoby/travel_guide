import type { PersonalInput, PlaceInput, SourceInput } from "@/domain/forms";
import {
  coordinatesToEwkt,
  pointToCoordinates,
  type Coordinates,
  type PlanningStatus,
} from "@/domain/places";
import type { TripRole } from "@/domain/trip-permissions";
import type { LocalDb, Row, SyncedTable } from "../local-db/db";
import { localDb, save } from "../sync/session";
import type { Change } from "../sync/engine";
import { placeToTripChanges } from "./place-copy";

export interface Category {
  id: string;
  key: string;
  label: string;
}

async function all<T extends SyncedTable>(db: LocalDb, table: T) {
  const rows = (await db.rows(table).toArray()) as unknown as Row<T>[];
  return rows.filter((row) => !(row as { deleted_at?: string }).deleted_at);
}

export async function listCategories(): Promise<Category[]> {
  const db = await localDb();
  return ((await db.meta.get("categories"))?.value as Category[]) ?? [];
}

async function query(userId: string) {
  const db = await localDb();
  const [places, links, trips, members, personal, categories] =
    await Promise.all([
      all(db, "places"),
      all(db, "trip_places"),
      all(db, "trips"),
      all(db, "trip_members"),
      all(db, "place_user_data"),
      listCategories(),
    ]);
  const roles = new Map<string, TripRole>(
    members.filter((m) => m.user_id === userId).map((m) => [m.trip_id, m.role]),
  );
  const tripNames = new Map(trips.map((t) => [t.id, t.name]));
  const labels = new Map(categories.map((c) => [c.id, c.label]));
  const own = new Map(
    personal.filter((d) => d.user_id === userId).map((d) => [d.place_id, d]),
  );
  const linksByPlace = Map.groupBy(links, (link) => link.place_id);

  return places
    .map(({ location, ...place }) => {
      const placeLinks = linksByPlace.get(place.id) ?? [];
      const contact = (place.contact ?? {}) as {
        website?: string;
        phone?: string;
      };
      return {
        ...place,
        categoryLabel: labels.get(place.category_id ?? "") ?? null,
        coordinates: pointToCoordinates(location),
        website: contact.website ?? "",
        phone: contact.phone ?? "",
        personal: own.get(place.id) ?? null,
        linkRoles: placeLinks.map((link) => roles.get(link.trip_id) ?? null),
        trips: placeLinks
          .filter((link) => tripNames.has(link.trip_id))
          .map((link) => ({
            linkId: link.id,
            tripId: link.trip_id,
            name: tripNames.get(link.trip_id)!,
            planningStatus: link.planning_status,
            role: roles.get(link.trip_id) ?? null,
          })),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}

export type Place = Awaited<ReturnType<typeof query>>[number];

export const listPlaces = (userId: string) => query(userId);

export async function getPlace(
  userId: string,
  placeId: string,
): Promise<Place | null> {
  return (await query(userId)).find((p) => p.id === placeId) ?? null;
}

const geoJson = (c: Coordinates | null) =>
  c && { type: "Point", coordinates: [c.lng, c.lat] };

function toChange(
  id: string,
  action: "insert" | "update",
  input: PlaceInput,
  verifiedAt: string | null,
): Change {
  const { coordinates, website, phone, ...fields } = input;
  const row = {
    ...fields,
    contact: { website, phone },
    verified_at:
      input.verification_status === "verified"
        ? (verifiedAt ?? new Date().toISOString().slice(0, 10))
        : null,
  };
  return {
    table: "places",
    id,
    action,
    fields: {
      ...row,
      location: coordinates ? coordinatesToEwkt(coordinates) : null,
    },
    local: { ...row, location: geoJson(coordinates) },
  };
}

/** Legt den Ort an und ordnet ihn auf Wunsch gleich einer Reise zu. */
export async function createPlace(
  userId: string,
  input: PlaceInput,
  tripId?: string,
): Promise<string> {
  const id = crypto.randomUUID();
  const change = toChange(id, "insert", input, null);
  change.local = { ...change.local, created_by: userId };
  await save([change]);
  if (tripId) await addPlaceToTrip(userId, tripId, id);
  return id;
}

export async function updatePlace(place: Place, input: PlaceInput) {
  await save([toChange(place.id, "update", input, place.verified_at)]);
}

const markDeleted = (table: SyncedTable, id: string): Change => ({
  table,
  id,
  action: "update",
  fields: { deleted_at: new Date().toISOString() },
});

export async function deletePlace(placeId: string) {
  await save([markDeleted("places", placeId)]);
}

/** Gehört der Ort schon zu einer anderen Reise, bekommt diese eine Kopie. */
export async function addPlaceToTrip(
  userId: string,
  tripId: string,
  placeId: string,
) {
  const db = await localDb();
  const read = (table: SyncedTable) => db.rows(table).toArray();
  const [places, trip_places, accommodations, sources, place_user_data] =
    await Promise.all([
      read("places"),
      read("trip_places"),
      read("accommodations"),
      read("sources"),
      read("place_user_data"),
    ]);
  await save(
    placeToTripChanges(
      { places, trip_places, accommodations, sources, place_user_data },
      userId,
      tripId,
      placeId,
    ),
  );
}

export async function setPlanningStatus(
  linkId: string,
  planning_status: PlanningStatus,
) {
  await save([
    {
      table: "trip_places",
      id: linkId,
      action: "update",
      fields: { planning_status },
    },
  ]);
}

export async function removePlaceFromTrip(tripId: string, placeId: string) {
  const db = await localDb();
  const changes: Change[] = [];
  // Zuerst die Verweise der Reisetage lösen, solange der Ort noch zur Reise gehört.
  for (const day of await all(db, "trip_days")) {
    if (day.trip_id !== tripId) continue;
    const fields = Object.fromEntries(
      (["start_place_id", "end_place_id", "overnight_place_id"] as const)
        .filter((column) => day[column] === placeId)
        .map((column) => [column, null]),
    );
    if (Object.keys(fields).length) {
      changes.push({
        table: "trip_days",
        id: day.id,
        action: "update",
        fields,
      });
    }
  }
  for (const link of await all(db, "trip_places")) {
    if (link.trip_id === tripId && link.place_id === placeId) {
      changes.push(markDeleted("trip_places", link.id));
    }
  }
  await save(changes);
}

export async function savePersonalData(
  userId: string,
  placeId: string,
  input: PersonalInput,
) {
  const db = await localDb();
  const existing = (await all(db, "place_user_data")).find(
    (d) => d.user_id === userId && d.place_id === placeId,
  );
  await save([
    existing
      ? {
          table: "place_user_data",
          id: existing.id,
          action: "update",
          fields: { ...input },
        }
      : {
          table: "place_user_data",
          id: crypto.randomUUID(),
          action: "insert",
          fields: { user_id: userId, place_id: placeId, ...input },
        },
  ]);
}

export async function listSources(placeId: string) {
  const db = await localDb();
  return (await all(db, "sources"))
    .filter((s) => s.place_id === placeId)
    .sort((a, b) => b.retrieved_at.localeCompare(a.retrieved_at));
}

export async function addSource(placeId: string, input: SourceInput) {
  await save([
    {
      table: "sources",
      id: crypto.randomUUID(),
      action: "insert",
      fields: { place_id: placeId, ...input },
    },
  ]);
}

export async function removeSource(sourceId: string) {
  await save([markDeleted("sources", sourceId)]);
}

/** Entfernt Text, Datum, Verlässlichkeit und Quellen der Recherche. */
export async function removeAssessment(placeId: string) {
  const db = await localDb();
  const place = (await all(db, "places")).find((p) => p.id === placeId);
  const sources = (await listSources(placeId)).filter((s) =>
    s.supported_fields?.includes("research_summary"),
  );
  await save([
    {
      table: "places",
      id: placeId,
      action: "update",
      fields: {
        research_summary: null,
        researched_at: null,
        confidence: null,
        research_rating: null,
        verification_status:
          place?.verification_status === "researched"
            ? "unverified"
            : place?.verification_status,
      },
    },
    ...sources.map((s) => markDeleted("sources", s.id)),
  ]);
}

/** Ordnet den Ort der Reise einem Tag zu, hinter die vorhandenen Stopps. */
export async function addToDay(linkId: string, dayId: string) {
  const db = await localDb();
  const stops = (await all(db, "trip_places")).filter(
    (l) => l.trip_day_id === dayId && l.id !== linkId,
  );
  await save([
    {
      table: "trip_places",
      id: linkId,
      action: "update",
      fields: {
        trip_day_id: dayId,
        position: Math.max(-1, ...stops.map((l) => l.position)) + 1,
        planning_status: "planned",
      },
    },
  ]);
}

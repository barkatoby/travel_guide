import type { PersonalInput, PlaceInput, SourceInput } from "@/domain/forms";
import {
  coordinatesToEwkt,
  pointToCoordinates,
  type PlanningStatus,
} from "@/domain/places";
import type { TripRole } from "@/domain/trip-permissions";
import { supabase } from "../supabase/client";
import type { Database } from "../supabase/database.types";
import { expectChanged, unwrap } from "./errors";

type PlaceRow = Database["public"]["Tables"]["places"]["Row"];

const SELECT =
  "*, place_categories(label), place_user_data(*), trip_places(id, trip_id, planning_status, deleted_at, trips(name, deleted_at))" as const;

async function ownRoles(userId: string) {
  const rows = unwrap(
    await supabase()
      .from("trip_members")
      .select("trip_id, role")
      .eq("user_id", userId),
  );
  return new Map<string, TripRole>(rows.map((r) => [r.trip_id, r.role]));
}

async function query(userId: string, placeId?: string) {
  let request = supabase()
    .from("places")
    .select(SELECT)
    .is("deleted_at", null)
    .order("name");
  if (placeId) request = request.eq("id", placeId);
  const [rows, roles] = await Promise.all([
    request.then(unwrap),
    ownRoles(userId),
  ]);
  return rows.map(({ trip_places, place_user_data, location, ...place }) => {
    const links = trip_places.filter((link) => !link.deleted_at);
    const contact = (place.contact ?? {}) as {
      website?: string;
      phone?: string;
    };
    return {
      ...(place as unknown as PlaceRow),
      categoryLabel: place.place_categories?.label ?? null,
      coordinates: pointToCoordinates(location),
      website: contact.website ?? "",
      phone: contact.phone ?? "",
      // RLS liefert ohnehin nur die eigenen persönlichen Daten.
      personal: place_user_data.find((d) => d.user_id === userId) ?? null,
      linkRoles: links.map((link) => roles.get(link.trip_id) ?? null),
      trips: links
        .filter((link) => link.trips && !link.trips.deleted_at)
        .map((link) => ({
          linkId: link.id,
          tripId: link.trip_id,
          name: link.trips!.name,
          planningStatus: link.planning_status,
          role: roles.get(link.trip_id) ?? null,
        })),
    };
  });
}

export type Place = Awaited<ReturnType<typeof query>>[number];

export const listPlaces = (userId: string) => query(userId);

export async function getPlace(
  userId: string,
  placeId: string,
): Promise<Place | null> {
  return (await query(userId, placeId))[0] ?? null;
}

export async function listCategories() {
  return unwrap(
    await supabase()
      .from("place_categories")
      .select("id, key, label")
      .order("label"),
  );
}

function toRow(input: PlaceInput, verifiedAt: string | null) {
  const { coordinates, website, phone, ...fields } = input;
  return {
    ...fields,
    location: coordinates ? coordinatesToEwkt(coordinates) : null,
    contact: { website, phone },
    verified_at:
      input.verification_status === "verified"
        ? (verifiedAt ?? new Date().toISOString().slice(0, 10))
        : null,
  };
}

export async function createPlace(input: PlaceInput): Promise<string> {
  const row = unwrap(
    await supabase()
      .from("places")
      .insert(toRow(input, null))
      .select("id")
      .single(),
  );
  return row.id;
}

export async function updatePlace(place: Place, input: PlaceInput) {
  expectChanged(
    unwrap(
      await supabase()
        .from("places")
        .update(toRow(input, place.verified_at))
        .eq("id", place.id)
        .eq("version", place.version)
        .select("id"),
    ),
  );
}

export async function deletePlace(placeId: string) {
  expectChanged(
    unwrap(
      await supabase()
        .from("places")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", placeId)
        .select("id"),
    ),
  );
}

export async function addPlaceToTrip(tripId: string, placeId: string) {
  unwrap(
    await supabase()
      .from("trip_places")
      .insert({ trip_id: tripId, place_id: placeId }),
  );
}

export async function setPlanningStatus(
  linkId: string,
  planning_status: PlanningStatus,
) {
  expectChanged(
    unwrap(
      await supabase()
        .from("trip_places")
        .update({ planning_status })
        .eq("id", linkId)
        .select("id"),
    ),
  );
}

export async function removePlaceFromTrip(tripId: string, placeId: string) {
  // Zuerst die Verweise der Reisetage lösen, solange der Ort noch zur Reise gehört.
  const days = () => supabase().from("trip_days");
  for (const [column, change] of [
    ["start_place_id", { start_place_id: null }],
    ["end_place_id", { end_place_id: null }],
    ["overnight_place_id", { overnight_place_id: null }],
  ] as const) {
    unwrap(
      await days().update(change).eq("trip_id", tripId).eq(column, placeId),
    );
  }
  expectChanged(
    unwrap(
      await supabase()
        .from("trip_places")
        .update({ deleted_at: new Date().toISOString() })
        .eq("trip_id", tripId)
        .eq("place_id", placeId)
        .is("deleted_at", null)
        .select("id"),
    ),
  );
}

export async function savePersonalData(
  userId: string,
  placeId: string,
  input: PersonalInput,
) {
  unwrap(
    await supabase()
      .from("place_user_data")
      .upsert(
        { user_id: userId, place_id: placeId, ...input },
        { onConflict: "place_id,user_id" },
      ),
  );
}

export async function listSources(placeId: string) {
  return unwrap(
    await supabase()
      .from("sources")
      .select("id, url, publisher, retrieved_at, is_official")
      .eq("place_id", placeId)
      .is("deleted_at", null)
      .order("retrieved_at", { ascending: false }),
  );
}

export async function addSource(placeId: string, input: SourceInput) {
  unwrap(
    await supabase()
      .from("sources")
      .insert({ place_id: placeId, ...input }),
  );
}

export async function removeSource(sourceId: string) {
  expectChanged(
    unwrap(
      await supabase()
        .from("sources")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", sourceId)
        .select("id"),
    ),
  );
}

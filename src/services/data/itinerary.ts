import type { DayInput } from "@/domain/forms";
import { supabase } from "../supabase/client";
import type { Database } from "../supabase/database.types";
import { expectChanged, unwrap } from "./errors";

export type TripDay = Database["public"]["Tables"]["trip_days"]["Row"];

/** Alles, was die Tagesplanung einer Reise braucht. */
export async function getItinerary(tripId: string) {
  const [days, places] = await Promise.all([
    supabase()
      .from("trip_days")
      .select("*")
      .eq("trip_id", tripId)
      .is("deleted_at", null)
      .order("date")
      .then(unwrap),
    supabase()
      .from("trip_places")
      .select(
        "id, place_id, trip_day_id, position, planning_status, places!inner(name, deleted_at)",
      )
      .eq("trip_id", tripId)
      .is("deleted_at", null)
      .is("places.deleted_at", null)
      .order("position")
      .order("created_at")
      .then(unwrap),
  ]);
  return {
    days,
    places: places.map((row) => ({
      linkId: row.id,
      placeId: row.place_id,
      dayId: row.trip_day_id,
      name: row.places.name,
      status: row.planning_status,
    })),
  };
}

export async function addDays(tripId: string, dates: string[]) {
  if (dates.length === 0) return;
  unwrap(
    await supabase()
      .from("trip_days")
      .insert(dates.map((date) => ({ trip_id: tripId, date }))),
  );
}

export async function updateDay(day: TripDay, input: DayInput) {
  expectChanged(
    unwrap(
      await supabase()
        .from("trip_days")
        .update(input)
        .eq("id", day.id)
        .eq("version", day.version)
        .select("id"),
    ),
  );
}

export async function deleteDay(dayId: string) {
  unwrap(
    await supabase()
      .from("trip_places")
      .update({ trip_day_id: null, position: 0 })
      .eq("trip_day_id", dayId),
  );
  expectChanged(
    unwrap(
      await supabase()
        .from("trip_days")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", dayId)
        .select("id"),
    ),
  );
}

/** Ordnet die Stopps eines Tages in der übergebenen Reihenfolge an. */
export async function setDayStops(dayId: string | null, linkIds: string[]) {
  for (const [position, linkId] of linkIds.entries()) {
    expectChanged(
      unwrap(
        await supabase()
          .from("trip_places")
          .update({ trip_day_id: dayId, position })
          .eq("id", linkId)
          .select("id"),
      ),
    );
  }
}

import type { TripInput } from "@/domain/forms";
import type { TripRole } from "@/domain/trip-permissions";
import { supabase } from "../supabase/client";
import type { Database } from "../supabase/database.types";
import { expectChanged, toDataError, unwrap } from "./errors";

export type Trip = Database["public"]["Tables"]["trips"]["Row"];
export type TripWithRole = Trip & { role: TripRole };

export async function listTrips(userId: string): Promise<TripWithRole[]> {
  const rows = unwrap(
    await supabase()
      .from("trip_members")
      .select("role, trips!inner(*)")
      .eq("user_id", userId)
      .is("trips.deleted_at", null),
  );
  return rows.map((row) => ({ ...row.trips, role: row.role }));
}

export async function getTrip(
  tripId: string,
  userId: string,
): Promise<TripWithRole | null> {
  const { data: row, error } = await supabase()
    .from("trip_members")
    .select("role, trips!inner(*)")
    .eq("user_id", userId)
    .eq("trip_id", tripId)
    .is("trips.deleted_at", null)
    .maybeSingle();
  // Ohne Treffer ist row null, das ist hier ein gültiges Ergebnis.
  if (error) throw toDataError(error);
  return row ? { ...row.trips, role: row.role } : null;
}

export async function createTrip(input: TripInput): Promise<string> {
  const trip = unwrap(
    await supabase().rpc("create_trip", {
      p_name: input.name,
      p_currency: input.currency,
      p_country_codes: input.country_codes,
      p_description: input.description ?? undefined,
      p_start_date: input.start_date ?? undefined,
      p_end_date: input.end_date ?? undefined,
      p_travel_type: input.travel_type ?? undefined,
      p_budget: input.budget ?? undefined,
    }),
  );
  return trip.id;
}

export async function updateTrip(trip: Trip, input: TripInput) {
  expectChanged(
    unwrap(
      await supabase()
        .from("trips")
        .update(input)
        .eq("id", trip.id)
        .eq("version", trip.version)
        .select("id"),
    ),
  );
}

/** Löschmarkierung. Die Daten bleiben in der Datenbank erhalten. */
export async function deleteTrip(tripId: string) {
  expectChanged(
    unwrap(
      await supabase()
        .from("trips")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", tripId)
        .select("id"),
    ),
  );
}

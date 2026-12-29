import type { TripInput } from "@/domain/forms";
import type { TripRole } from "@/domain/trip-permissions";
import type { Row } from "../local-db/db";
import { localDb, online, save } from "../sync/session";
import { supabase } from "../supabase/client";
import { unwrap } from "./errors";

export type Trip = Row<"trips">;
export type TripWithRole = Trip & { role: TripRole };

export async function listTrips(userId: string): Promise<TripWithRole[]> {
  const db = await localDb();
  const members = (await db
    .rows("trip_members")
    .toArray()) as unknown as Row<"trip_members">[];
  const roles = new Map(
    members.filter((m) => m.user_id === userId).map((m) => [m.trip_id, m.role]),
  );
  const trips = (await db.rows("trips").toArray()) as unknown as Trip[];
  return trips
    .filter((t) => !t.deleted_at && roles.has(t.id))
    .map((t) => ({ ...t, role: roles.get(t.id)! }));
}

export async function getTrip(
  tripId: string,
  userId: string,
): Promise<TripWithRole | null> {
  return (await listTrips(userId)).find((t) => t.id === tripId) ?? null;
}

/** Reise und Mitgliedschaft entstehen gemeinsam auf dem Server. */
export async function createTrip(input: TripInput): Promise<string> {
  return online(async () => {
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
  });
}

export async function updateTrip(trip: Trip, input: TripInput) {
  await save([
    { table: "trips", id: trip.id, action: "update", fields: { ...input } },
  ]);
}

/** Löschmarkierung. Die Daten bleiben in der Datenbank erhalten. */
export async function deleteTrip(tripId: string) {
  await save([
    {
      table: "trips",
      id: tripId,
      action: "update",
      fields: { deleted_at: new Date().toISOString() },
    },
  ]);
}

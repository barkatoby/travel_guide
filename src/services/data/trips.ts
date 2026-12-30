import type { BudgetPlan } from "@/domain/budget-plan";
import type { DuplicateInput, TripInput } from "@/domain/forms";
import type { TripRole } from "@/domain/trip-permissions";
import type { Row } from "../local-db/db";
import type { Change } from "../sync/engine";
import { localDb, online, save } from "../sync/session";
import { supabase } from "../supabase/client";
import { unwrap } from "./errors";
import { addPhoto, photoByPath, removePhoto } from "./media";

export type Trip = Row<"trips">;
export type TripWithRole = Trip & { role: TripRole; regions: string[] };

async function regionRows() {
  const db = await localDb();
  const rows = (await db
    .rows("trip_regions")
    .toArray()) as unknown as Row<"trip_regions">[];
  return rows.filter((r) => !r.deleted_at && r.name);
}

/** Gleicht die Regionen einer Reise an die genannten Namen an. */
async function saveRegions(tripId: string, names: string[]) {
  const wanted = new Map(names.map((n) => [n.toLowerCase(), n]));
  const changes: Change[] = [];
  for (const row of await regionRows()) {
    if (row.trip_id !== tripId) continue;
    if (wanted.delete(row.name!.toLowerCase())) continue;
    changes.push({
      table: "trip_regions",
      id: row.id,
      action: "update",
      fields: { deleted_at: new Date().toISOString() },
    });
  }
  for (const name of wanted.values()) {
    changes.push({
      table: "trip_regions",
      id: crypto.randomUUID(),
      action: "insert",
      fields: { trip_id: tripId, name },
    });
  }
  await save(changes);
}

export async function listTrips(userId: string): Promise<TripWithRole[]> {
  const db = await localDb();
  const members = (await db
    .rows("trip_members")
    .toArray()) as unknown as Row<"trip_members">[];
  const roles = new Map(
    members.filter((m) => m.user_id === userId).map((m) => [m.trip_id, m.role]),
  );
  const trips = (await db.rows("trips").toArray()) as unknown as Trip[];
  const regions = Map.groupBy(await regionRows(), (r) => r.trip_id);
  return trips
    .filter((t) => !t.deleted_at && roles.has(t.id))
    .map((t) => ({
      ...t,
      role: roles.get(t.id)!,
      regions: (regions.get(t.id) ?? []).map((r) => r.name!).sort(),
    }));
}

export async function getTrip(
  tripId: string,
  userId: string,
): Promise<TripWithRole | null> {
  return (await listTrips(userId)).find((t) => t.id === tripId) ?? null;
}

/** Reise und Mitgliedschaft entstehen gemeinsam auf dem Server. */
export async function createTrip(input: TripInput): Promise<string> {
  const id = await online(async () => {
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
  await saveRegions(id, input.regions);
  return id;
}

/** Kopiert die Planung einer Reise; das kann nur der Server. */
export async function duplicateTrip(
  tripId: string,
  input: DuplicateInput,
): Promise<string> {
  return online(async () =>
    unwrap(
      await supabase().rpc("duplicate_trip", {
        p_trip_id: tripId,
        p_name: input.name,
        p_start_date: input.start_date ?? undefined,
      }),
    ),
  );
}

export async function updateTrip(trip: Trip, input: TripInput) {
  const { regions, ...fields } = input;
  await save([{ table: "trips", id: trip.id, action: "update", fields }]);
  await saveRegions(trip.id, regions);
}

export async function setBudgetPlan(tripId: string, plan: BudgetPlan | null) {
  await save([
    {
      table: "trips",
      id: tripId,
      action: "update",
      fields: { budget_plan: plan },
    },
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

/** Ersetzt oder entfernt das Titelbild. */
export async function setCover(trip: Trip, userId: string, file: File | null) {
  const path = file
    ? await addPhoto(trip.id, userId, file, { visibility: "shared" })
    : null;
  const old = trip.cover_path ? await photoByPath(trip.cover_path) : null;
  await save([
    {
      table: "trips",
      id: trip.id,
      action: "update",
      fields: { cover_path: path },
    },
  ]);
  if (old) await removePhoto(old.id);
}

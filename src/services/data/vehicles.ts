import type { VehicleInput } from "@/domain/forms";
import { canOnTrip } from "@/domain/trip-permissions";
import { parseTripVehicle, tripVehicle } from "@/domain/vehicle";
import type { Row } from "../local-db/db";
import type { Change } from "../sync/engine";
import { localDb, save } from "../sync/session";
import { listTrips } from "./trips";

export type Vehicle = Row<"vehicles">;

/** Eigene Fahrzeuge, nach Namen. */
export async function listVehicles(userId: string): Promise<Vehicle[]> {
  const db = await localDb();
  const rows = (await db
    .rows("vehicles")
    .toArray()) as unknown as Row<"vehicles">[];
  return rows
    .filter((v) => v.owner_id === userId && !v.deleted_at)
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}

/** Zieht die Kopien an den eigenen Reisen nach; `null` entfernt sie. */
async function tripChanges(
  userId: string,
  vehicleId: string,
  vehicle: Vehicle | null,
): Promise<Change[]> {
  return (await listTrips(userId))
    .filter(
      (trip) =>
        canOnTrip(trip.role, "trip:edit-content") &&
        parseTripVehicle(trip.vehicle)?.vehicleId === vehicleId,
    )
    .map((trip) => ({
      table: "trips",
      id: trip.id,
      action: "update",
      fields: { vehicle: vehicle ? { ...tripVehicle(vehicle) } : null },
    }));
}

export async function saveVehicle(
  userId: string,
  existing: Vehicle | null,
  input: VehicleInput,
) {
  const id = existing?.id ?? crypto.randomUUID();
  const change: Change = existing
    ? { table: "vehicles", id, action: "update", fields: { ...input } }
    : {
        table: "vehicles",
        id,
        action: "insert",
        fields: { ...input, owner_id: userId },
      };
  const trips = existing
    ? await tripChanges(userId, id, { ...existing, ...input })
    : [];
  await save([change, ...trips]);
}

export async function deleteVehicle(userId: string, id: string) {
  await save([
    {
      table: "vehicles",
      id,
      action: "update",
      fields: { deleted_at: new Date().toISOString() },
    },
    ...(await tripChanges(userId, id, null)),
  ]);
}

export async function setTripVehicle(tripId: string, vehicle: Vehicle | null) {
  await save([
    {
      table: "trips",
      id: tripId,
      action: "update",
      fields: { vehicle: vehicle ? { ...tripVehicle(vehicle) } : null },
    },
  ]);
}

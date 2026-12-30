import type { ProfileInfo } from "@/domain/route-profile";
import type { Coordinates } from "@/domain/places";
import type { ComputedRoute } from "@/domain/routing";
import type { Row } from "../local-db/db";
import { localDb } from "../sync/session";

export type RouteKind = "planned" | "alternative" | "actual";

export interface StoredRoute extends ComputedRoute {
  tripId: string;
  kind: RouteKind;
}

function lineToPath(value: unknown): Coordinates[] {
  const line = value as { type?: string; coordinates?: [number, number][] };
  return line?.type === "LineString" && line.coordinates
    ? line.coordinates.map(([lng, lat]) => ({ lat, lng }))
    : [];
}

/** Gespeicherte Strecken aller sichtbaren Reisen. */
export async function listRoutes(): Promise<StoredRoute[]> {
  const db = await localDb();
  const rows = (await db
    .rows("routes")
    .toArray()) as unknown as Row<"routes">[];
  return rows
    .filter((row) => !row.deleted_at)
    .map((row) => ({
      id: row.id,
      tripId: row.trip_id,
      kind: row.kind,
      path: lineToPath(row.path),
      distanceM: row.distance_m,
      durationS: row.duration_s,
      hasFerry: !!row.has_ferry,
      unpavedM: row.unpaved_m,
      source: row.calculation_source,
      inputKey: row.input_key,
      info: row.profile_info as ProfileInfo | null,
    }));
}

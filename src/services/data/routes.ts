import type { Coordinates } from "@/domain/places";
import { supabase } from "../supabase/client";
import { unwrap } from "./errors";

export type RouteKind = "planned" | "alternative" | "actual";

export interface StoredRoute {
  id: string;
  tripId: string;
  kind: RouteKind;
  path: Coordinates[];
  distanceM: number | null;
}

function lineToPath(value: unknown): Coordinates[] {
  const line = value as { type?: string; coordinates?: [number, number][] };
  return line?.type === "LineString" && line.coordinates
    ? line.coordinates.map(([lng, lat]) => ({ lat, lng }))
    : [];
}

/** Gespeicherte Strecken aller sichtbaren Reisen. */
export async function listRoutes(): Promise<StoredRoute[]> {
  const rows = unwrap(
    await supabase()
      .from("routes")
      .select("id, trip_id, kind, path, distance_m")
      .is("deleted_at", null),
  );
  return rows.map((row) => ({
    id: row.id,
    tripId: row.trip_id,
    kind: row.kind,
    path: lineToPath(row.path),
    distanceM: row.distance_m,
  }));
}

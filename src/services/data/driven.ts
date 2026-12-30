import { drivenId } from "@/domain/driven";
import { localToday } from "@/domain/trips";
import type { Row } from "../local-db/db";
import type { Change } from "../sync/engine";
import { localDb, save } from "../sync/session";
import { newPlaceChanges } from "./new-place";
import type { AddressHit } from "../routing/types";

/** Ein besuchter Ort: schon in der Reise oder gerade erst gesucht. */
export type Visit = string | AddressHit;

async function stopRows(tripId: string, routeId: string) {
  const db = await localDb();
  return (
    (await db.rows("route_stops").toArray()) as unknown as Row<"route_stops">[]
  )
    .filter((s) => s.trip_id === tripId && s.route_id === routeId)
    .sort(
      (a, b) =>
        a.position - b.position || a.created_at.localeCompare(b.created_at),
    );
}

/** Besuchte Orte je erfasstem Tag der Reise. */
export async function getDrivenRecords(tripId: string) {
  const db = await localDb();
  const routes = (
    (await db.rows("routes").toArray()) as unknown as Row<"routes">[]
  ).filter(
    (r) =>
      r.trip_id === tripId &&
      r.kind === "actual" &&
      !r.deleted_at &&
      r.trip_day_id &&
      r.id === drivenId(r.trip_day_id),
  );
  const records = new Map<string, string[]>();
  for (const route of routes) {
    const stops = await stopRows(tripId, route.id);
    records.set(
      route.trip_day_id!,
      stops.flatMap((s) => (!s.deleted_at && s.place_id ? [s.place_id] : [])),
    );
  }
  return records;
}

/**
 * Speichert, wo man an einem Tag wirklich war. Neu gesuchte Orte kommen in die
 * Reise, alle außer dem Start gelten als besucht.
 */
export async function saveDriven(
  userId: string,
  tripId: string,
  dayId: string,
  visits: Visit[],
) {
  const db = await localDb();
  const routeId = drivenId(dayId);
  const changes: Change[] = [];

  const placeIds = visits.map((visit) => {
    if (typeof visit === "string") return visit;
    const added = newPlaceChanges(
      {
        name: visit.name,
        categoryId: null,
        coordinates: visit.coordinates,
        address: visit.address,
        countryCode: visit.countryCode,
        website: "",
        openingHours: null,
        sources: [
          {
            url: "https://www.openstreetmap.org/copyright",
            publisher: "OpenStreetMap",
            retrievedAt: localToday(),
            official: false,
            fields: ["location"],
          },
        ],
      },
      userId,
      tripId,
    );
    changes.push(...added);
    return added[0].id;
  });

  // Alle außer dem Start: Dort war man schon am Vortag.
  const arrived = new Set(placeIds.slice(1));
  const links = (await db
    .rows("trip_places")
    .toArray()) as unknown as Row<"trip_places">[];
  for (const change of changes) {
    if (
      change.table === "trip_places" &&
      arrived.has(change.fields.place_id as string)
    ) {
      change.local = { ...change.local, planning_status: "visited" };
      change.fields = { ...change.fields, planning_status: "visited" };
    }
  }
  changes.push(
    ...links
      .filter(
        (l) =>
          l.trip_id === tripId &&
          !l.deleted_at &&
          arrived.has(l.place_id) &&
          l.planning_status !== "visited",
      )
      .map((l): Change => ({
        table: "trip_places",
        id: l.id,
        action: "update",
        fields: { planning_status: "visited" },
      })),
  );

  const exists = await db.rows("routes").get(routeId);
  if (!exists) {
    const fields = { trip_id: tripId, trip_day_id: dayId, kind: "actual" };
    changes.push({
      table: "routes",
      id: routeId,
      action: "insert",
      fields,
      local: {
        ...fields,
        path: null,
        distance_m: null,
        duration_s: null,
        has_ferry: false,
        unpaved_m: null,
        calculation_source: null,
        input_key: null,
      },
    });
  } else if (exists.deleted_at) {
    changes.push({
      table: "routes",
      id: routeId,
      action: "update",
      fields: { deleted_at: null },
    });
  }

  // Vorhandene Zeilen weiterverwenden, überzählige als gelöscht markieren.
  const rows = await stopRows(tripId, routeId);
  placeIds.forEach((place_id, position) => {
    const fields = { place_id, position, deleted_at: null };
    const row = rows[position];
    if (!row) {
      const added = { trip_id: tripId, route_id: routeId, ...fields };
      changes.push({
        table: "route_stops",
        id: crypto.randomUUID(),
        action: "insert",
        fields: { trip_id: tripId, route_id: routeId, place_id, position },
        local: { ...added, location: null, stay_duration_s: null },
      });
    } else if (
      row.deleted_at ||
      row.place_id !== place_id ||
      row.position !== position
    ) {
      changes.push({
        table: "route_stops",
        id: row.id,
        action: "update",
        fields,
      });
    }
  });
  changes.push(...removals(rows.slice(placeIds.length)));
  await save(changes);
}

const removals = (rows: Row<"route_stops">[]): Change[] =>
  rows
    .filter((row) => !row.deleted_at)
    .map((row) => ({
      table: "route_stops",
      id: row.id,
      action: "update",
      fields: { deleted_at: new Date().toISOString() },
    }));

/** Der Tag gilt wieder als nicht erfasst. Besuchte Orte bleiben besucht. */
export async function deleteDriven(tripId: string, dayId: string) {
  const routeId = drivenId(dayId);
  await save([
    ...removals(await stopRows(tripId, routeId)),
    {
      table: "routes",
      id: routeId,
      action: "update",
      fields: { deleted_at: new Date().toISOString() },
    },
  ]);
}

import type { DayInput } from "@/domain/forms";
import type { Row } from "../local-db/db";
import type { Change } from "../sync/engine";
import { localDb, save } from "../sync/session";

export type TripDay = Row<"trip_days">;

/** Alles, was die Tagesplanung einer Reise braucht. */
export async function getItinerary(tripId: string) {
  const db = await localDb();
  const days = ((await db.rows("trip_days").toArray()) as unknown as TripDay[])
    .filter((d) => d.trip_id === tripId && !d.deleted_at)
    .sort((a, b) => a.date.localeCompare(b.date));
  const links = (
    (await db.rows("trip_places").toArray()) as unknown as Row<"trip_places">[]
  )
    .filter((l) => l.trip_id === tripId && !l.deleted_at)
    .sort(
      (a, b) =>
        a.position - b.position || a.created_at.localeCompare(b.created_at),
    );
  const places = await db.rows("places").bulkGet(links.map((l) => l.place_id));
  return {
    days,
    places: links.flatMap((link, i) => {
      const place = places[i];
      return place && !place.deleted_at
        ? [
            {
              linkId: link.id,
              placeId: link.place_id,
              dayId: link.trip_day_id,
              name: place.name as string,
              status: link.planning_status,
            },
          ]
        : [];
    }),
  };
}

export async function addDays(tripId: string, dates: string[]) {
  const empty = {
    title: null,
    notes: null,
    position: 0,
    start_place_id: null,
    end_place_id: null,
    overnight_place_id: null,
  };
  await save(
    dates.map((date) => ({
      table: "trip_days",
      id: crypto.randomUUID(),
      action: "insert",
      fields: { trip_id: tripId, date },
      local: { ...empty, trip_id: tripId, date },
    })),
  );
}

export async function updateDay(day: TripDay, input: DayInput) {
  await save([
    { table: "trip_days", id: day.id, action: "update", fields: { ...input } },
  ]);
}

export async function deleteDay(dayId: string) {
  const db = await localDb();
  const links = (await db
    .rows("trip_places")
    .toArray()) as unknown as Row<"trip_places">[];
  const changes: Change[] = links
    .filter((l) => l.trip_day_id === dayId && !l.deleted_at)
    .map((l) => ({
      table: "trip_places",
      id: l.id,
      action: "update",
      fields: { trip_day_id: null, position: 0 },
    }));
  changes.push({
    table: "trip_days",
    id: dayId,
    action: "update",
    fields: { deleted_at: new Date().toISOString() },
  });
  await save(changes);
}

/** Ordnet die Stopps eines Tages in der übergebenen Reihenfolge an. */
export async function setDayStops(dayId: string | null, linkIds: string[]) {
  await save(
    linkIds.map((id, position) => ({
      table: "trip_places",
      id,
      action: "update",
      fields: { trip_day_id: dayId, position },
    })),
  );
}

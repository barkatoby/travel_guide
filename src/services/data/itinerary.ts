import type { DayContent } from "@/domain/days";
import type { DayInput } from "@/domain/forms";
import type { RouteProfile } from "@/domain/route-profile";
import { addDays as addDaysToDate } from "@/domain/trips";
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
    avoid_ferries: false,
    use_unpaved: false,
    route_profile: null,
    start_place_id: null,
    end_place_id: null,
    overnight_place_id: null,
    rain_place_id: null,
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

export async function setAvoidFerries(dayId: string, avoid: boolean) {
  await save([
    {
      table: "trip_days",
      id: dayId,
      action: "update",
      fields: { avoid_ferries: avoid },
    },
  ]);
}

export async function setUseUnpaved(dayId: string, unpaved: boolean) {
  await save([
    {
      table: "trip_days",
      id: dayId,
      action: "update",
      fields: { use_unpaved: unpaved },
    },
  ]);
}

/** Wahl des Tages; null folgt wieder der Reise. */
export async function setDayProfile(
  dayId: string,
  profile: RouteProfile | null,
) {
  await save([
    {
      table: "trip_days",
      id: dayId,
      action: "update",
      // Ein anderes Ziel als „schnell“ ersetzt die Schotter-Wahl.
      fields: { route_profile: profile, use_unpaved: false },
    },
  ]);
}

export async function setTripProfile(tripId: string, profile: RouteProfile) {
  await save([
    {
      table: "trips",
      id: tripId,
      action: "update",
      fields: { route_profile: profile },
    },
  ]);
}

export async function setRainPlace(dayId: string, placeId: string | null) {
  await save([
    {
      table: "trip_days",
      id: dayId,
      action: "update",
      fields: { rain_place_id: placeId },
    },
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

/** Wendet eine Umstellung (domain/days) auf alle Reisetage an. */
export async function rearrangeDays(
  tripId: string,
  change: (days: DayContent[]) => DayContent[],
) {
  const db = await localDb();
  const { days, places } = await getItinerary(tripId);
  const activities = (
    (await db.rows("activities").toArray()) as unknown as Row<"activities">[]
  ).filter((a) => a.trip_id === tripId && !a.deleted_at);
  const before: DayContent[] = days.map((day) => ({
    title: day.title,
    notes: day.notes,
    start_place_id: day.start_place_id,
    end_place_id: day.end_place_id,
    overnight_place_id: day.overnight_place_id,
    rain_place_id: day.rain_place_id,
    avoid_ferries: day.avoid_ferries,
    use_unpaved: day.use_unpaved,
    route_profile: day.route_profile,
    stops: places.filter((p) => p.dayId === day.id).map((p) => p.linkId),
    activities: activities
      .filter((a) => a.trip_day_id === day.id)
      .map((a) => a.id),
  }));
  const after = change(before);
  if (after === before) return;

  const changes: Change[] = [];
  const ids = days.map((d) => d.id);
  // Braucht es mehr Tage, kommen sie hinten an.
  for (let i = days.length; i < after.length; i++) {
    const id = crypto.randomUUID();
    const date = addDaysToDate(days[days.length - 1].date, i - days.length + 1);
    ids.push(id);
    changes.push({
      table: "trip_days",
      id,
      action: "insert",
      fields: { trip_id: tripId, date },
      local: { position: 0, trip_id: tripId, date },
    });
  }
  after.forEach((content, i) => {
    const { stops, activities: own, ...fields } = content;
    const old = before[i];
    const changed = (Object.keys(fields) as (keyof typeof fields)[]).some(
      (key) => !old || old[key] !== fields[key],
    );
    if (changed) {
      changes.push({
        table: "trip_days",
        id: ids[i],
        action: "update",
        fields,
      });
    }
    stops.forEach((id, position) => {
      if (old?.stops[position] === id) return;
      changes.push({
        table: "trip_places",
        id,
        action: "update",
        fields: { trip_day_id: ids[i], position },
      });
    });
    for (const id of own) {
      if (old?.activities.includes(id)) continue;
      changes.push({
        table: "activities",
        id,
        action: "update",
        fields: { trip_day_id: ids[i] },
      });
    }
  });
  for (const id of ids.slice(after.length)) {
    changes.push({
      table: "trip_days",
      id,
      action: "update",
      fields: { deleted_at: new Date().toISOString() },
    });
  }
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

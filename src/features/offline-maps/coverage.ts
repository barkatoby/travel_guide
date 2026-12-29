import { tripLegs, type Leg } from "@/domain/offline-maps";
import { localToday } from "@/domain/trips";
import { listPlaces } from "@/services/data/places";
import { ROUTE_SOURCE } from "@/domain/routing";
import { getTripDistances } from "@/services/data/trip-distances";
import { listTrips } from "@/services/data/trips";

export interface TripCoverage {
  tripId: string;
  name: string;
  firstDay: string;
  lastDay: string;
  legs: Leg[];
  /** Ändert sich mit der Route. */
  signature: string;
}

function hash(text: string) {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
  }
  return (value >>> 0).toString(36);
}

/** Laufende und künftige Reisen mit mindestens einer verorteten Station. */
export async function loadCoverage(userId: string): Promise<TripCoverage[]> {
  const [trips, places] = await Promise.all([
    listTrips(userId),
    listPlaces(userId),
  ]);
  const byId = new Map(places.map((p) => [p.id, p]));
  const today = localToday();
  const result: TripCoverage[] = [];
  for (const trip of trips) {
    if (trip.status === "archived") continue;
    const { plan, routes, distances } = await getTripDistances(userId, trip.id);
    // Ohne Datum bleiben beide leer: Dann fragt die App nicht von sich aus.
    const firstDay = plan.days[0]?.date ?? trip.start_date ?? "";
    const lastDay = plan.days.at(-1)?.date ?? trip.end_date ?? firstDay;
    if (lastDay && lastDay < today) continue;
    const stations = plan.days.flatMap((day) =>
      [
        day.start_place_id,
        ...plan.places
          .filter((s) => s.dayId === day.id && s.status !== "discarded")
          .map((s) => s.placeId),
        day.end_place_id,
        day.overnight_place_id,
      ].flatMap((id) => {
        const place = id ? byId.get(id) : undefined;
        return place
          ? [
              {
                id: place.id,
                name: place.name,
                coordinates: place.coordinates,
              },
            ]
          : [];
      }),
    );
    const legs = tripLegs(
      stations,
      routes
        .filter((r) => r.kind === "planned" && r.source !== ROUTE_SOURCE)
        .map((r) => r.path),
      distances.filter((d) => d.road).map((d) => d.path),
    );
    if (legs.length === 0) continue;
    result.push({
      tripId: trip.id,
      name: trip.name,
      firstDay,
      lastDay,
      legs,
      // Nur eine Prüfsumme: Die Route selbst soll nirgends liegen bleiben.
      signature: hash(JSON.stringify(legs.map((l) => l.path))),
    });
  }
  return result.sort((a, b) => a.firstDay.localeCompare(b.firstDay));
}

import { tripLegs, type Leg } from "@/domain/offline-maps";
import { localToday } from "@/domain/trips";
import { getItinerary } from "@/services/data/itinerary";
import { listPlaces } from "@/services/data/places";
import { listRoutes } from "@/services/data/routes";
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

/** Laufende und künftige Reisen mit mindestens einer verorteten Station. */
export async function loadCoverage(userId: string): Promise<TripCoverage[]> {
  const [trips, places, routes] = await Promise.all([
    listTrips(userId),
    listPlaces(userId),
    listRoutes(),
  ]);
  const byId = new Map(places.map((p) => [p.id, p]));
  const today = localToday();
  const result: TripCoverage[] = [];
  for (const trip of trips) {
    if (trip.status === "archived") continue;
    const plan = await getItinerary(trip.id);
    const firstDay = plan.days[0]?.date ?? trip.start_date ?? today;
    const lastDay = plan.days.at(-1)?.date ?? trip.end_date ?? today;
    if (lastDay < today) continue;
    const stations = plan.days.flatMap((day) =>
      [
        day.start_place_id,
        ...plan.places.filter((s) => s.dayId === day.id).map((s) => s.placeId),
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
        .filter((r) => r.tripId === trip.id && r.kind === "planned")
        .map((r) => r.path),
    );
    if (legs.length === 0) continue;
    result.push({
      tripId: trip.id,
      name: trip.name,
      firstDay,
      lastDay,
      legs,
      signature: JSON.stringify(legs.map((l) => l.path)),
    });
  }
  return result.sort((a, b) => a.firstDay.localeCompare(b.firstDay));
}

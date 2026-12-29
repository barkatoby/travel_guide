import { drivenDays } from "@/domain/driven";
import { dayDistances } from "@/domain/routing";
import { parseTripVehicle } from "@/domain/vehicle";
import type { Coordinates } from "@/domain/places";
import type { Row } from "../local-db/db";
import { localDb } from "../sync/session";
import { getDrivenRecords } from "./driven";
import { getItinerary } from "./itinerary";
import { listPlaces } from "./places";
import { listRoutes } from "./routes";

/** Tagesetappen einer Reise mit Straßenkilometern, für alle Ansichten gleich. */
export async function getTripDistances(userId: string, tripId: string) {
  const db = await localDb();
  const [plan, places, routes, trip, records] = await Promise.all([
    getItinerary(tripId),
    listPlaces(userId),
    listRoutes(),
    db.rows("trips").get(tripId),
    getDrivenRecords(tripId),
  ]);
  const coordinates = new Map<string, Coordinates | null>(
    places.map((p) => [p.id, p.coordinates]),
  );
  const vehicle = parseTripVehicle((trip as Row<"trips"> | undefined)?.vehicle);
  const tripRoutes = routes.filter((r) => r.tripId === tripId);
  return {
    plan,
    places,
    coordinates,
    routes: tripRoutes,
    vehicle,
    driven: drivenDays(
      plan.days,
      plan.places,
      records,
      coordinates,
      tripRoutes,
      vehicle,
    ),
    distances: dayDistances(
      plan.days,
      plan.places,
      coordinates,
      tripRoutes,
      vehicle,
    ),
  };
}

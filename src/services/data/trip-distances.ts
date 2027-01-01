import { drivenDays } from "@/domain/driven";
import { isRouteProfile, type Highlight } from "@/domain/route-profile";
import { dayDistances, dayTransfers } from "@/domain/routing";
import { parseTripVehicle } from "@/domain/vehicle";
import type { Coordinates } from "@/domain/places";
import type { Row } from "../local-db/db";
import { localDb } from "../sync/session";
import { getDrivenRecords } from "./driven";
import { getItinerary } from "./itinerary";
import { listCategories, listPlaces } from "./places";
import { listRoutes } from "./routes";

/** Tagesetappen einer Reise mit Straßenkilometern, für alle Ansichten gleich. */
export async function getTripDistances(userId: string, tripId: string) {
  const db = await localDb();
  const [plan, places, routes, trip, records, categories] = await Promise.all([
    getItinerary(tripId),
    listPlaces(userId),
    listRoutes(),
    db.rows("trips").get(tripId),
    getDrivenRecords(tripId),
    listCategories(),
  ]);
  const coordinates = new Map<string, Coordinates | null>(
    places.map((p) => [p.id, p.coordinates]),
  );
  const vehicle = parseTripVehicle((trip as Row<"trips"> | undefined)?.vehicle);
  const tripRoutes = routes.filter((r) => r.tripId === tripId);
  const row = trip as Row<"trips"> | undefined;
  const profile = isRouteProfile(row?.route_profile)
    ? row.route_profile
    : "fast";
  // Als Highlight zählen vorgemerkte Ziele ohne Tag, keine Versorgung.
  const worth = new Set(
    categories
      .filter((c) => ["sight", "nature", "activity"].includes(c.key))
      .map((c) => c.id),
  );
  const open = new Set(
    plan.places
      .filter((p) => !p.dayId && p.status !== "discarded")
      .map((p) => p.placeId),
  );
  const highlights: Highlight[] = places.flatMap((p) =>
    open.has(p.id) && p.coordinates && worth.has(p.category_id ?? "")
      ? [{ name: p.name, ...p.coordinates }]
      : [],
  );
  const distances = dayDistances(
    plan.days,
    plan.places,
    coordinates,
    tripRoutes,
    vehicle,
    profile,
    highlights,
  );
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
    distances,
    transfers: dayTransfers(distances, coordinates, tripRoutes),
    profile,
  };
}

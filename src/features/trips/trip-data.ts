import { localToday } from "@/domain/trips";
import { dayLines, visibleLines, visiblePlaces } from "@/features/map/map-data";
import { getBookedCosts } from "@/services/data/booked";
import { listChecklist } from "@/services/data/checklist";
import { listExpenses } from "@/services/data/expenses";
import { listEntries } from "@/services/data/journal";
import { listActivities, listBookings } from "@/services/data/modules";
import { listCategories } from "@/services/data/places";
import { getTripDistances } from "@/services/data/trip-distances";

/** Alles, was Dashboard und „Heute“ von einer Reise zeigen. */
export async function loadTripData(userId: string, tripId: string) {
  const [
    trip,
    categories,
    bookings,
    activities,
    expenses,
    packing,
    todos,
    journal,
  ] = await Promise.all([
    getTripDistances(userId, tripId),
    listCategories(),
    listBookings(tripId),
    listActivities(tripId),
    listExpenses(tripId),
    listChecklist(tripId, "packing"),
    listChecklist(tripId, "todo"),
    listEntries(tripId),
  ]);
  const { plan, places, coordinates, routes, distances: legs } = trip;
  const keys = new Map(categories.map((c) => [c.id, c.key]));
  const mapped = places.map((p) => ({
    ...p,
    categoryKey: keys.get(p.category_id ?? "") ?? null,
  }));
  // Länder je Tag aus den Orten, an denen er vorbeiführt.
  const country = new Map(places.map((p) => [p.id, p.country_code]));
  const countries = plan.days.map((day, i) => ({
    date: day.date,
    codes: [
      legs[i]?.fromId,
      legs[i]?.toId,
      ...plan.places.filter((p) => p.dayId === day.id).map((p) => p.placeId),
      day.end_place_id,
      day.overnight_place_id,
    ].map((id) => (id ? country.get(id) : null)),
  }));
  return {
    plan,
    countries,
    driven: trip.driven,
    journal: journal.length,
    legs,
    transfers: trip.transfers,
    coordinates,
    names: new Map(places.map((p) => [p.id, p.name])),
    mapPlaces: visiblePlaces(mapped, {
      tripId,
      hiddenCategories: [],
      text: "",
      radiusKm: null,
      center: null,
    }),
    // Dieselben Etappen wie bei den Kilometern.
    lines: visibleLines(
      dayLines(legs, tripId),
      routes,
      tripId,
      ["days", "transfer", "planned", "alternative", "actual"],
      [],
      trip.transfers.map(({ path }) => ({ tripId, path })),
    ),
    bookings: bookings.filter((b) => b.status !== "cancelled"),
    activities,
    expenses,
    booked: await getBookedCosts(bookings, expenses),
    packing,
    todos,
  };
}

export type TripData = Awaited<ReturnType<typeof loadTripData>>;

/** Tag einer Zeitangabe in der Zeitzone des Geräts. */
export const dayOf = (iso: string) => localToday(new Date(iso));

/** Buchungen und Aktivitäten eines Tages, nach Uhrzeit. */
export const appointmentsOn = (data: TripData, date: string) =>
  [...data.bookings, ...data.activities]
    .filter((e) => e.starts_at && dayOf(e.starts_at) === date)
    .sort((a, b) => a.starts_at!.localeCompare(b.starts_at!));

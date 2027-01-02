/** Alles, was die Seite „Entdecken“ einer Reise aus den lokalen Daten braucht. */
import { kindFor, ratingOf, type SavedSight } from "@/domain/sights";
import { formatDate } from "@/lib/format";
import { listActivities, type Activity } from "./modules";
import { listCategories, listSources, type Place } from "./places";
import { getTripDistances } from "./trip-distances";

export interface SavedDetails {
  place: Place | null;
  linkId: string | null;
  activity: Activity | null;
  sources: Awaited<ReturnType<typeof listSources>>;
}

export async function loadDiscover(userId: string, tripId: string) {
  const [trip, categories, activities] = await Promise.all([
    getTripDistances(userId, tripId),
    listCategories(),
    listActivities(tripId),
  ]);
  const categoryKey = new Map(categories.map((c) => [c.id, c.key]));
  const links = new Map(trip.plan.places.map((p) => [p.placeId, p]));
  const saved: SavedSight[] = [];
  const details = new Map<string, SavedDetails>();
  const used = new Set<string>();

  for (const place of trip.places) {
    const link = links.get(place.id);
    if (!link || link.status === "discarded") continue;
    const own = activities.filter((a) => a.place_id === place.id);
    const activity = own[0] ?? null;
    const kind = kindFor(
      activity?.kind ?? place.activity_kind,
      categoryKey.get(place.category_id ?? ""),
      place.wild_spot,
    );
    if (!kind) continue;
    own.forEach((a) => used.add(a.id));
    const sources = await listSources(place.id);
    // Sterne nie ohne die Einschätzung, die sie begründet.
    const research = place.research_summary ? place.research_rating : null;
    saved.push({
      id: place.id,
      placeId: place.id,
      name: place.name,
      kind,
      coordinates: place.coordinates,
      sourceUrls: sources.map((s) => s.url),
      dayId: link.dayId ?? activity?.trip_day_id ?? null,
      rating: ratingOf(place.personal?.rating, research),
    });
    details.set(place.id, { place, linkId: link.linkId, activity, sources });
  }

  // Aktivitäten ohne Ort haben keine Lage, gehören aber dazu.
  for (const activity of activities) {
    if (used.has(activity.id)) continue;
    saved.push({
      id: activity.id,
      placeId: null,
      name: activity.title,
      kind: kindFor(activity.kind, "activity")!,
      coordinates: null,
      sourceUrls: [],
      dayId: activity.trip_day_id,
      rating: null,
    });
    details.set(activity.id, {
      place: null,
      linkId: null,
      activity,
      sources: [],
    });
  }

  const days = trip.plan.days.map((day, i) => {
    const distance = trip.distances.find((d) => d.dayId === day.id);
    const path = distance
      ? distance.road
        ? distance.path
        : distance.waypoints
      : [];
    return {
      id: day.id,
      date: day.date,
      road: !!distance?.road,
      path,
      label: `Tag ${i + 1}, ${formatDate(day.date)}${day.title ? `: ${day.title}` : ""}`,
      short: `Tag ${i + 1}`,
    };
  });
  return { saved, details, days, categories };
}

export type DiscoverDay = Awaited<
  ReturnType<typeof loadDiscover>
>["days"][number];

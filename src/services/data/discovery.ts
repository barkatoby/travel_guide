import type { Known, NearbyHit } from "@/domain/discovery";
import { localToday } from "@/domain/trips";
import { save } from "../sync/session";
import { newPlaceChanges } from "./new-place";
import { listPlaces, listSources } from "./places";

/** Orte der Reise samt Quellen, um schon vorgemerkte Treffer zu erkennen. */
export async function knownInTrip(
  userId: string,
  tripId: string,
): Promise<Known[]> {
  const places = (await listPlaces(userId)).filter((p) =>
    p.trips.some((t) => t.tripId === tripId),
  );
  return Promise.all(
    places.map(async (place) => ({
      name: place.name,
      coordinates: place.coordinates,
      sourceUrls: (await listSources(place.id)).map((s) => s.url),
    })),
  );
}

export async function saveHit(
  userId: string,
  tripId: string,
  hit: NearbyHit,
  categoryId: string | null,
): Promise<void> {
  await save(
    newPlaceChanges(
      {
        name: hit.name,
        categoryId,
        coordinates: hit.coordinates,
        address: hit.address,
        countryCode: hit.countryCode,
        website: hit.website,
        openingHours: hit.openingHours,
        sources: hit.sourceUrl
          ? [
              {
                url: hit.sourceUrl,
                publisher: "OpenStreetMap",
                retrievedAt: localToday(),
                official: false,
                fields: ["location"],
              },
            ]
          : [],
      },
      userId,
      tripId,
    ),
  );
}

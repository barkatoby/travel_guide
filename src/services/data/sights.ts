import { wikidataUrl, type FoundSight } from "@/domain/sights";
import { localToday } from "@/domain/trips";
import { save } from "../sync/session";
import { newPlaceChanges, type NewSource } from "./new-place";

/** Merkt einen Fund in der Reise vor, samt Quellen. */
export async function saveSight(
  userId: string,
  tripId: string,
  sight: FoundSight,
  categoryId: string | null,
): Promise<{ placeId: string; linkId: string }> {
  const source = (url: string, publisher: string): NewSource => ({
    url,
    publisher,
    retrievedAt: localToday(),
    official: false,
    fields: ["location"],
  });
  const changes = newPlaceChanges(
    {
      name: sight.name,
      categoryId,
      coordinates: sight.coordinates,
      address: sight.address,
      countryCode: sight.countryCode,
      website: sight.website,
      openingHours: sight.openingHours,
      sources: [
        ...(sight.sourceUrl ? [source(sight.sourceUrl, "OpenStreetMap")] : []),
        // Darüber findet die Liste später wieder das passende Foto.
        ...(sight.wikidata
          ? [source(wikidataUrl(sight.wikidata), "Wikidata")]
          : []),
      ],
    },
    userId,
    tripId,
  );
  await save(changes);
  return { placeId: changes[0].id, linkId: changes[1].id };
}

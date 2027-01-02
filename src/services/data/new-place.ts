/** Änderungen für einen Ort aus Suche oder Import, ohne Datenbankzugriff. */
import { coordinatesToEwkt, type Coordinates } from "@/domain/places";
import type { Change } from "../sync/engine";

export interface NewSource {
  url: string;
  publisher: string;
  retrievedAt: string;
  official: boolean;
  fields: string[];
}

export interface NewPlace {
  name: string;
  categoryId: string | null;
  coordinates: Coordinates | null;
  address: string;
  countryCode: string | null;
  website: string;
  openingHours: string | null;
  sources: NewSource[];
  research?: {
    summary: string;
    researchedAt: string;
    confidence: number | null;
    rating?: number | null;
  };
  activityKind?: string | null;
  wildSpot?: boolean;
}

export const sourceChange = (placeId: string, source: NewSource): Change => ({
  table: "sources",
  id: crypto.randomUUID(),
  action: "insert",
  fields: {
    place_id: placeId,
    url: source.url,
    publisher: source.publisher || null,
    retrieved_at: source.retrievedAt,
    supported_fields: source.fields,
    is_official: source.official,
  },
});

export function newPlaceChanges(
  input: NewPlace,
  userId: string,
  tripId: string,
): Change[] {
  const id = crypto.randomUUID();
  const row = {
    name: input.name,
    description: null,
    category_id: input.categoryId,
    address: input.address || null,
    country_code: input.countryCode,
    contact: { website: input.website, phone: "" },
    price_info: null,
    opening_hours: input.openingHours,
    season: null,
    verification_status: input.research ? "researched" : "unverified",
    verified_at: null,
    research_summary: input.research?.summary ?? null,
    researched_at: input.research?.researchedAt ?? null,
    confidence: input.research?.confidence ?? null,
    research_rating: input.research?.rating ?? null,
    activity_kind: input.activityKind ?? null,
    // Nur wenn gesetzt, damit Speichern auch vor der Migration gelingt.
    ...(input.wildSpot && { wild_spot: true }),
  };
  const at = input.coordinates;
  const link = { trip_id: tripId, place_id: id };
  return [
    {
      table: "places",
      id,
      action: "insert",
      fields: { ...row, location: at && coordinatesToEwkt(at) },
      local: {
        ...row,
        location: at && { type: "Point", coordinates: [at.lng, at.lat] },
        created_by: userId,
      },
    },
    {
      table: "trip_places",
      id: crypto.randomUUID(),
      action: "insert",
      fields: link,
      local: {
        ...link,
        planning_status: "saved",
        trip_day_id: null,
        position: 0,
      },
    },
    ...input.sources.map((source) => sourceChange(id, source)),
  ];
}

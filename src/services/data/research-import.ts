/** Plant den Import einer Recherche-Datei und den Export der Anfrage. */
import { findSame } from "@/domain/discovery";
import type { Rejected, ResearchEntry } from "@/domain/research-file";
import type { Change } from "../sync/engine";
import { save } from "../sync/session";
import { newPlaceChanges, sourceChange, type NewSource } from "./new-place";
import type { Category, Place } from "./places";

export const RESEARCH_FIELD = "research_summary";
const CONFIDENCE = { high: 80, medium: 50, low: 20 };

export interface StoredSource {
  id: string;
  place_id: string;
  url: string;
  supported_fields: string[] | null;
}

export interface ImportItem {
  key: string;
  name: string;
  kind: "new" | "update";
  summary: string;
  sources: string[];
  changes: Change[];
}

const researchSources = (entry: ResearchEntry): NewSource[] =>
  entry.sources.map((source) => ({
    url: source.url,
    publisher: source.publisher,
    retrievedAt: source.retrieved_at,
    official: source.official,
    fields: [RESEARCH_FIELD],
  }));

const coordinatesOf = (entry: ResearchEntry) =>
  entry.location && { lat: entry.location.lat, lng: entry.location.lon };

function updateChanges(
  entry: ResearchEntry,
  place: Place,
  sources: StoredSource[],
): Change[] {
  const removed = sources.filter(
    (s) =>
      s.place_id === place.id && s.supported_fields?.includes(RESEARCH_FIELD),
  );
  return [
    {
      table: "places",
      id: place.id,
      action: "update",
      fields: {
        research_summary: entry.summary,
        researched_at: entry.researched_at,
        confidence: entry.confidence ? CONFIDENCE[entry.confidence] : null,
        research_rating: entry.rating ?? null,
        ...(entry.activity && { activity_kind: entry.activity }),
        ...(entry.wild_spot && { wild_spot: true }),
        verification_status:
          place.verification_status === "verified" ? "verified" : "researched",
      },
    },
    ...removed.map((s): Change => ({
      table: "sources",
      id: s.id,
      action: "update",
      fields: { deleted_at: new Date().toISOString() },
    })),
    ...researchSources(entry).map((source) => sourceChange(place.id, source)),
  ];
}

export function planImport(
  entries: ResearchEntry[],
  places: Place[],
  sources: StoredSource[],
  tripId: string,
  userId: string,
  categories: Category[],
): { items: ImportItem[]; skipped: Rejected[] } {
  const inTrip = places.filter((p) => p.trips.some((t) => t.tripId === tripId));
  const items = new Map<string, ImportItem>();
  const added: {
    name: string;
    coordinates: ReturnType<typeof coordinatesOf>;
    location: ResearchEntry["location"];
    key: string;
  }[] = [];
  const skipped: Rejected[] = [];

  const replaced = (name: string) =>
    skipped.push({ name, reason: "Doppelt in der Datei, der spätere gilt." });

  for (const entry of entries) {
    const candidate = {
      name: entry.name,
      coordinates: coordinatesOf(entry),
    };
    const existing = entry.id
      ? inTrip.find((p) => p.id === entry.id)
      : findSame(candidate, inTrip);
    if (existing) {
      if (items.has(existing.id)) replaced(entry.name);
      items.set(existing.id, {
        key: existing.id,
        name: existing.name,
        kind: "update",
        summary: entry.summary,
        sources: entry.sources.map((s) => s.url),
        changes: updateChanges(entry, existing, sources),
      });
      continue;
    }
    if (entry.id) {
      skipped.push({ name: entry.name, reason: "Kein Ort dieser Reise." });
      continue;
    }
    let same = findSame(candidate, added);
    if (same) {
      replaced(entry.name);
      // Die bekannte Lage bleibt, wenn der spätere Eintrag keine hat.
      same.location = entry.location ?? same.location;
      same.coordinates = candidate.coordinates ?? same.coordinates;
    } else {
      same = {
        ...candidate,
        location: entry.location,
        key: `new-${added.length}`,
      };
      added.push(same);
    }
    const { key, coordinates } = same;
    const location: NewSource[] = same.location
      ? [
          {
            url: same.location.source_url,
            publisher: "",
            retrievedAt: entry.researched_at,
            official: false,
            fields: ["location"],
          },
        ]
      : [];
    items.set(key, {
      key,
      name: entry.name,
      kind: "new",
      summary: entry.summary,
      sources: entry.sources.map((s) => s.url),
      changes: newPlaceChanges(
        {
          name: entry.name,
          categoryId:
            categories.find((c) => c.key === entry.category)?.id ?? null,
          coordinates,
          address: "",
          countryCode: entry.country_code,
          website: "",
          openingHours: null,
          sources: [...researchSources(entry), ...location],
          research: {
            summary: entry.summary,
            researchedAt: entry.researched_at,
            confidence: entry.confidence ? CONFIDENCE[entry.confidence] : null,
            rating: entry.rating ?? null,
          },
          activityKind: entry.activity ?? null,
          wildSpot: entry.wild_spot,
        },
        userId,
        tripId,
      ),
    });
  }
  return { items: [...items.values()], skipped };
}

export async function applyImport(items: ImportItem[]): Promise<void> {
  await save(items.flatMap((item) => item.changes));
}

/** Nur Angaben zum Ort, keine Notizen, Reisedaten oder Personen. */
export function exportRequest(places: Place[], categories: Category[]) {
  return JSON.stringify(
    {
      format: "travel-guide-research-request",
      version: 1,
      places: places.map((p) => ({
        id: p.id,
        name: p.name,
        category:
          categories.find((c) => c.id === p.category_id)?.key ?? "other",
        location: p.coordinates && {
          lat: p.coordinates.lat,
          lon: p.coordinates.lng,
        },
        country_code: p.country_code,
      })),
    },
    null,
    2,
  );
}

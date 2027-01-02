import { describe, expect, it } from "vitest";
import type { ResearchEntry } from "@/domain/research-file";
import type { Place } from "./places";
import { exportRequest, planImport } from "./research-import";

const categories = [{ id: "c-camp", key: "camping", label: "Camping" }];
const entry: ResearchEntry = {
  id: null,
  name: "Platz",
  category: "camping",
  location: { lat: 50, lon: 10, source_url: "https://example.org/karte" },
  country_code: null,
  summary: "Ruhig.",
  researched_at: "2031-01-01",
  confidence: "medium",
  sources: [
    {
      url: "https://example.org/bericht",
      publisher: "Blog",
      retrieved_at: "2031-01-01",
      official: false,
    },
  ],
};
const place = (over: Record<string, unknown> = {}) =>
  ({
    id: "p1",
    name: "Platz",
    coordinates: { lat: 50.0003, lng: 10 },
    category_id: "c-camp",
    country_code: null,
    description: "privat",
    verification_status: "unverified",
    personal: { note: "geheim" },
    trips: [{ tripId: "t1" }],
    ...over,
  }) as unknown as Place;
const sources = [
  {
    id: "old",
    place_id: "p1",
    url: "a",
    supported_fields: ["research_summary"],
  },
  { id: "osm", place_id: "p1", url: "b", supported_fields: ["location"] },
];
const plan = (entries: ResearchEntry[], places: Place[] = []) =>
  planImport(entries, places, sources, "t1", "me", categories);

describe("Import planen", () => {
  it("legt einen unbekannten Ort neu an", () => {
    const [item] = plan([entry]).items;
    expect(item.kind).toBe("new");
    const [saved, , research, location] = item.changes;
    expect(saved.fields).toMatchObject({
      category_id: "c-camp",
      confidence: 50,
      verification_status: "researched",
    });
    expect(research.fields.supported_fields).toEqual(["research_summary"]);
    expect(location.fields).toMatchObject({
      url: "https://example.org/karte",
      supported_fields: ["location"],
    });
  });

  it("kennzeichnet Freistehplätze und nimmt die Kennzeichnung nie zurück", () => {
    const wild = { ...entry, wild_spot: true };
    expect(plan([wild]).items[0].changes[0].fields.wild_spot).toBe(true);
    expect(
      plan([{ ...wild, id: "p1" }], [place()]).items[0].changes[0].fields
        .wild_spot,
    ).toBe(true);
    // Ohne Angabe bleibt, was gespeichert ist.
    for (const over of [{}, { wild_spot: false }]) {
      const [item] = plan(
        [{ ...entry, ...over, id: "p1" }],
        [place({ wild_spot: true })],
      ).items;
      expect(item.changes[0].fields).not.toHaveProperty("wild_spot");
    }
    expect(plan([entry]).items[0].changes[0].fields).not.toHaveProperty(
      "wild_spot",
    );
  });

  it("ändert bei bekannter ID nur die Einschätzung und ihre Quellen", () => {
    const [item] = plan(
      [{ ...entry, id: "p1", name: "Anders" }],
      [place()],
    ).items;
    expect(item.kind).toBe("update");
    const [update, removed, added] = item.changes;
    expect(update.fields).toEqual({
      research_summary: "Ruhig.",
      research_rating: null,
      researched_at: "2031-01-01",
      confidence: 50,
      verification_status: "researched",
    });
    expect([removed.id, removed.fields.deleted_at]).toEqual([
      "old",
      expect.any(String),
    ]);
    expect(added.fields.url).toBe("https://example.org/bericht");
    expect(item.changes).toHaveLength(3);
  });

  it("lässt „verifiziert“ stehen", () => {
    const [item] = plan(
      [{ ...entry, id: "p1" }],
      [place({ verification_status: "verified" })],
    ).items;
    expect(item.changes[0].fields.verification_status).toBe("verified");
  });

  it("überspringt Orte, die nicht in der Reise sind", () => {
    const result = plan(
      [{ ...entry, id: "p1" }],
      [place({ trips: [{ tripId: "t2" }] })],
    );
    expect(result.items).toEqual([]);
    expect(result.skipped).toEqual([
      { name: "Platz", reason: "Kein Ort dieser Reise." },
    ]);
  });

  it("nimmt denselben neuen Ort nur einmal, den späteren", () => {
    const { items } = plan([entry, { ...entry, summary: "Laut." }]);
    expect(items).toHaveLength(1);
    expect(items[0].summary).toBe("Laut.");
  });

  it("hält gleichnamige Orte an verschiedenen Stellen auseinander", () => {
    const at = (lat: number) => ({ ...entry.location!, lat });
    const { items, skipped } = plan([
      { ...entry, location: null },
      { ...entry, location: at(10) },
      { ...entry, location: at(60) },
    ]);
    expect(items).toHaveLength(2);
    expect(skipped).toEqual([
      { name: "Platz", reason: "Doppelt in der Datei, der spätere gilt." },
    ]);
  });

  it("behält die Lage, wenn der spätere Eintrag keine hat", () => {
    const [item] = plan([entry, { ...entry, location: null }]).items;
    expect(item.changes[0].fields.location).toBe("SRID=4326;POINT(10 50)");
  });

  it("erkennt einen vorhandenen Ort ohne ID an Name und Nähe", () => {
    expect(plan([entry], [place()]).items[0].kind).toBe("update");
  });
});

describe("Export für die Recherche", () => {
  it("enthält nur Angaben zum Ort", () => {
    expect(JSON.parse(exportRequest([place()], categories))).toEqual({
      format: "travel-guide-research-request",
      version: 1,
      places: [
        {
          id: "p1",
          name: "Platz",
          category: "camping",
          location: { lat: 50.0003, lon: 10 },
          country_code: null,
        },
      ],
    });
  });
});

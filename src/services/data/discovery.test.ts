import { describe, expect, it } from "vitest";
import { newPlaceChanges, type NewPlace } from "./new-place";

const input: NewPlace = {
  name: "Ort A",
  categoryId: "c1",
  coordinates: { lat: 50, lng: 10 },
  address: "",
  countryCode: null,
  website: "",
  openingHours: null,
  sources: [
    {
      url: "https://example.test/1",
      publisher: "Beispiel",
      retrievedAt: "2031-01-01",
      official: false,
      fields: ["location"],
    },
  ],
};

describe("Neuer Ort aus Suche oder Import", () => {
  it("legt Ort, Verknüpfung und Quellen in dieser Reihenfolge an", () => {
    const [place, link, source] = newPlaceChanges(input, "me", "t1");
    expect([place.table, link.table, source.table]).toEqual([
      "places",
      "trip_places",
      "sources",
    ]);
    expect(place.fields).toMatchObject({
      name: "Ort A",
      category_id: "c1",
      location: "SRID=4326;POINT(10 50)",
      verification_status: "unverified",
      research_summary: null,
    });
    expect(place.local).toMatchObject({
      created_by: "me",
      location: { type: "Point", coordinates: [10, 50] },
    });
    expect(link.fields).toEqual({ trip_id: "t1", place_id: place.id });
    expect(link.local).toMatchObject({ planning_status: "saved" });
    expect(source.fields).toMatchObject({
      place_id: place.id,
      supported_fields: ["location"],
      is_official: false,
    });
  });

  it("markiert Orte mit Einschätzung als recherchiert", () => {
    const [place] = newPlaceChanges(
      {
        ...input,
        research: {
          summary: "Gut",
          researchedAt: "2031-01-02",
          confidence: 50,
        },
      },
      "me",
      "t1",
    );
    expect(place.fields).toMatchObject({
      verification_status: "researched",
      research_summary: "Gut",
      researched_at: "2031-01-02",
      confidence: 50,
    });
  });
});

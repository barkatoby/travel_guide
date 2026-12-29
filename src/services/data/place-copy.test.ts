import { describe, expect, it } from "vitest";
import { placeToTripChanges } from "./place-copy";

const source = {
  places: [
    {
      id: "p1",
      name: "Ort A",
      research_summary: "Text",
      researched_at: "2031-01-01",
      location: { type: "Point", coordinates: [10, 50] },
      contact: { website: "https://example.test" },
      created_by: "other",
      version: 4,
    },
  ],
  trip_places: [{ trip_id: "t1", place_id: "p1", deleted_at: null }],
  accommodations: [
    { id: "a1", place_id: "p1", kind: "camping", deleted_at: null },
  ],
  sources: [
    { id: "s1", place_id: "p1", url: "https://example.test", deleted_at: null },
  ],
  place_user_data: [
    { id: "u1", place_id: "p1", user_id: "me", rating: 4, deleted_at: null },
    { id: "u2", place_id: "p1", user_id: "other", rating: 1, deleted_at: null },
  ],
};

describe("Ort einer Reise hinzufügen", () => {
  it("verknüpft einen Ort, der noch zu keiner Reise gehört", () => {
    const changes = placeToTripChanges(
      { ...source, trip_places: [] },
      "me",
      "t2",
      "p1",
    );
    expect(changes.map((c) => [c.table, c.fields.place_id])).toEqual([
      ["trip_places", "p1"],
    ]);
  });

  it("verknüpft wieder mit derselben Reise", () => {
    const changes = placeToTripChanges(source, "me", "t1", "p1");
    expect(changes.map((c) => c.table)).toEqual(["trip_places"]);
  });

  it("kopiert einen Ort, der zu einer anderen Reise gehört", () => {
    const changes = placeToTripChanges(source, "me", "t2", "p1");
    const [place, link, ...details] = changes;
    expect(place.table).toBe("places");
    expect(place.id).not.toBe("p1");
    expect(place.fields.location).toBe("SRID=4326;POINT(10 50)");
    expect(place.fields).not.toHaveProperty("created_by");
    expect(place.fields).not.toHaveProperty("version");
    expect(place.fields).toMatchObject({
      research_summary: "Text",
      researched_at: "2031-01-01",
    });
    expect(place.local).toMatchObject({ name: "Ort A", created_by: "me" });
    expect(link.fields).toEqual({ trip_id: "t2", place_id: place.id });
    expect(details.map((c) => [c.table, c.fields.place_id])).toEqual([
      ["accommodations", place.id],
      ["sources", place.id],
      ["place_user_data", place.id],
    ]);
    expect(details[2].fields).toMatchObject({ user_id: "me", rating: 4 });
  });

  it("zählt auch eine gelöschte Verknüpfung als Zugehörigkeit", () => {
    const changes = placeToTripChanges(
      {
        ...source,
        trip_places: [
          { trip_id: "t1", place_id: "p1", deleted_at: "2030-01-01" },
        ],
      },
      "me",
      "t2",
      "p1",
    );
    expect(changes[0].table).toBe("places");
  });
});

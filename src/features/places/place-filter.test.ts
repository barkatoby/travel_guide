import { describe, expect, it } from "vitest";
import { EMPTY_FILTER, filterPlaces } from "./place-filter";

const place = (
  name: string,
  tripId: string,
  planningStatus: "saved" | "visited",
) => ({
  name,
  description: null,
  address: null,
  category_id: null,
  verification_status: "unverified" as const,
  personal: null,
  trips: [{ tripId, planningStatus }],
});

const places = [
  place("Alter Hafen", "a", "visited"),
  place("Aussicht", "b", "saved"),
];

describe("Ortsfilter", () => {
  it("sucht ohne Rücksicht auf Groß- und Kleinschreibung", () => {
    expect(filterPlaces(places, { ...EMPTY_FILTER, text: "HAFEN" })).toEqual([
      places[0],
    ]);
  });

  it("zeigt in einer Reise nur deren Orte und deren Planungsstatus", () => {
    expect(filterPlaces(places, EMPTY_FILTER, "b")).toEqual([places[1]]);
    expect(
      filterPlaces(places, { ...EMPTY_FILTER, planning: "visited" }, "b"),
    ).toEqual([]);
  });

  it("zeigt bei Favoriten nur markierte Orte", () => {
    expect(
      filterPlaces(places, { ...EMPTY_FILTER, favoritesOnly: true }),
    ).toEqual([]);
  });
});

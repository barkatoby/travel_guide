import { describe, expect, it } from "vitest";
import {
  dayLines,
  visibleLines,
  visiblePlaces,
  type MapPlace,
} from "./map-data";

const place = (
  id: string,
  lng: number | null,
  extra: Partial<MapPlace> = {},
): MapPlace => ({
  id,
  name: id,
  categoryKey: null,
  category_id: null,
  coordinates: lng === null ? null : { lat: 0, lng },
  description: null,
  address: null,
  trips: [{ tripId: "t" }],
  ...extra,
});

const places = [
  place("fern", 2),
  place("nah", 0.1),
  place("ohne", null),
  place("camp", 0.2, { category_id: "c", trips: [] }),
];
const filter = {
  tripId: "",
  hiddenCategories: [],
  text: "",
  radiusKm: null,
  center: null,
};
const ids = (list: { id: string }[]) => list.map((p) => p.id);

describe("Orte auf der Karte", () => {
  it("lässt Orte ohne Koordinaten weg", () => {
    expect(ids(visiblePlaces(places, filter))).toEqual(["fern", "nah", "camp"]);
  });

  it("filtert nach Reise, Kategorie und Text", () => {
    expect(ids(visiblePlaces(places, { ...filter, tripId: "t" }))).toEqual([
      "fern",
      "nah",
    ]);
    expect(
      ids(
        visiblePlaces(places, { ...filter, hiddenCategories: ["c", "none"] }),
      ),
    ).toEqual([]);
    expect(ids(visiblePlaces(places, { ...filter, text: "NAH" }))).toEqual([
      "nah",
    ]);
  });

  it("sucht im Umkreis und sortiert nach Entfernung", () => {
    const near = { ...filter, center: { lat: 0, lng: 0 }, radiusKm: 30 };
    expect(ids(visiblePlaces(places, near))).toEqual(["nah", "camp"]);
  });
});

const day = {
  id: "d",
  trip_id: "t",
  date: "2031-01-01",
  start_place_id: "nah",
  end_place_id: "fern",
  overnight_place_id: "fern",
};

describe("Linien", () => {
  it("verbindet Start, Stopps und Ziel ohne Doppelpunkt", () => {
    const lines = dayLines([day], [{ dayId: "d", placeId: "camp" }], places);
    expect(lines[0].points.map((p) => p.lng)).toEqual([0.1, 0.2, 2]);
  });

  it("zeichnet keine Linie aus einem einzigen Punkt", () => {
    expect(
      dayLines(
        [{ ...day, end_place_id: null, overnight_place_id: "ohne" }],
        [],
        places,
      ),
    ).toEqual([]);
  });

  it("zeigt nur eingeschaltete Ebenen der gewählten Reise", () => {
    const days = dayLines([day], [], places);
    const route = {
      id: "r",
      tripId: "x",
      kind: "actual" as const,
      path: days[0].points,
      distanceM: 5,
    };
    expect(visibleLines(days, [route], "", ["actual"])).toMatchObject([
      { layer: "actual", meters: 5 },
    ]);
    expect(visibleLines(days, [route], "t", ["actual"])).toEqual([]);
    expect(visibleLines(days, [route], "t", ["days"])).toHaveLength(1);
  });
});

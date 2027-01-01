import { describe, expect, it } from "vitest";
import { dayDistances } from "@/domain/routing";
import type { StoredRoute } from "@/services/data/routes";
import {
  dayLines,
  transferLines,
  lineParts,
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

const coordinates = new Map(places.map((p) => [p.id, p.coordinates]));
const day = {
  id: "d",
  date: "2031-01-01",
  start_place_id: "nah",
  end_place_id: "fern",
  overnight_place_id: "fern",
};
const lines = (days = [day], routes: StoredRoute[] = []) =>
  dayLines(
    dayDistances(
      days,
      [{ dayId: "d", placeId: "camp" }],
      coordinates,
      routes,
      null,
    ),
    "t",
  );
const stored: StoredRoute = {
  id: "d",
  tripId: "t",
  kind: "planned",
  path: [
    { lat: 0, lng: 0.1 },
    { lat: 1, lng: 1 },
    { lat: 0, lng: 2 },
  ],
  distanceM: 9000,
  durationS: 600,
  hasFerry: false,
  source: "valhalla",
  inputKey: "0.00000,0.10000;0.00000,0.20000;0.00000,2.00000|||",
};

describe("Linien", () => {
  it("verbindet Start, Stopps und Ziel ohne Doppelpunkt", () => {
    expect(lines()[0].points.map((p) => p.lng)).toEqual([0.1, 0.2, 2]);
  });

  it("zeichnet keine Linie aus einem einzigen Punkt", () => {
    const lonely = { ...day, end_place_id: null, overnight_place_id: "ohne" };
    expect(
      dayLines(dayDistances([lonely], [], coordinates, [], null), "t"),
    ).toEqual([]);
  });

  it("zeigt die Straße statt der Luftlinie, nie beides", () => {
    const all = visibleLines(lines([day], [stored]), [stored], "t", [
      "days",
      "planned",
    ]);
    expect(all).toMatchObject([{ layer: "planned", meters: 9000 }]);
  });

  it("zeichnet veraltete Routen nicht", () => {
    const old = { ...stored, inputKey: "alt" };
    const all = visibleLines(lines([day], [old]), [old], "t", [
      "days",
      "planned",
    ]);
    expect(all.map((l) => l.layer)).toEqual(["days"]);
  });

  it("zeigt nur eingeschaltete Ebenen der gewählten Reise", () => {
    const days = lines();
    const route = {
      ...stored,
      tripId: "x",
      kind: "actual" as const,
      source: null,
      distanceM: 5,
    };
    expect(visibleLines(days, [route], "", ["actual"])).toMatchObject([
      { layer: "actual", meters: 5 },
    ]);
    expect(visibleLines(days, [route], "t", ["actual"])).toEqual([]);
    expect(visibleLines(days, [route], "t", ["days"])).toHaveLength(1);
  });
});

describe("Überfahrten zwischen zwei Tagen", () => {
  const coordinates = new Map([
    ["hafen", { lat: 0, lng: 0 }],
    ["ankunft", { lat: 0, lng: 2 }],
    ["steg", { lat: 0, lng: 0.01 }],
    ["ohne", null],
  ]);
  const leg = (fromId: string | null, toId: string | null) => ({
    fromId,
    toId,
  });

  it("zeichnet vom Ende eines Tages zum Start des nächsten", () => {
    const [line, ...rest] = transferLines(
      [leg("steg", "hafen"), leg(null, null), leg("ankunft", "ankunft")],
      "t",
      coordinates,
    );
    expect(rest).toEqual([]);
    expect(line.tripId).toBe("t");
    expect(line.path).toEqual([
      { lat: 0, lng: 0 },
      { lat: 0, lng: 2 },
    ]);
  });

  it("lässt nahe Punkte und Orte ohne Lage weg", () => {
    expect(
      transferLines(
        [leg("hafen", "hafen"), leg("steg", "ohne"), leg("ankunft", "hafen")],
        "t",
        coordinates,
      ),
    ).toEqual([]);
  });

  it("ist eine eigene, abschaltbare Ebene", () => {
    const transfers = transferLines(
      [leg("steg", "hafen"), leg("ankunft", "ankunft")],
      "t",
      coordinates,
    );
    expect(
      visibleLines([], [], "t", ["transfer"], [], transfers),
    ).toMatchObject([{ layer: "transfer" }]);
    expect(visibleLines([], [], "t", ["days"], [], transfers)).toEqual([]);
    expect(visibleLines([], [], "x", ["transfer"], [], transfers)).toEqual([]);
  });
});

describe("Fähr-Abschnitte", () => {
  const path = [0, 1, 2, 3].map((lng) => ({ lat: 0, lng }));

  it("werden aus der Linie herausgeschnitten", () => {
    const parts = lineParts({
      layer: "planned",
      path,
      meters: 1,
      ferries: [[1, 2]],
    });
    expect(parts.map((p) => [p.style, p.path.map((c) => c.lng)])).toEqual([
      ["planned", [0, 1]],
      ["ferry", [1, 2]],
      ["planned", [2, 3]],
    ]);
  });

  it("sehen genauso aus wie Überfahrten zwischen zwei Tagen", () => {
    expect(
      lineParts({ layer: "transfer", path, meters: 1 }).map((p) => p.style),
    ).toEqual(["ferry"]);
  });
});

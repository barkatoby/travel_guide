import { describe, expect, it } from "vitest";
import {
  drivenDays,
  drivenId,
  drivenTotals,
  plannedPlaces,
  suggestedVisit,
} from "./driven";
import {
  alternativeId,
  dayDistances,
  ROUTE_SOURCE,
  type ComputedRoute,
} from "./routing";

const day = {
  id: "0f1e2d3c-0000-4000-8000-000000000001",
  date: "2031-05-02",
  start_place_id: null,
  end_place_id: "c",
  overnight_place_id: "d",
};
const stops = [
  { dayId: day.id, placeId: "b" },
  { dayId: day.id, placeId: "x", status: "discarded" },
];
const coordinates = new Map(
  ["a", "b", "c", "d", "e"].map((id, i) => [id, { lat: 47, lng: 8 + i / 10 }]),
);

const run = (visited: string[], routes: ComputedRoute[] = []) =>
  drivenDays(
    [day],
    stops,
    new Map([[day.id, visited]]),
    coordinates,
    routes,
    null,
  )[0];

describe("drivenId", () => {
  it("unterscheidet sich vom Tag und von der Alternative", () => {
    const ids = new Set([day.id, alternativeId(day.id), drivenId(day.id)]);
    expect(ids.size).toBe(3);
    expect(drivenId(drivenId(day.id))).toBe(day.id);
  });
});

describe("plannedPlaces", () => {
  it("nennt Stopps, Ziel und Übernachtung ohne Verworfenes und Doppeltes", () => {
    expect(plannedPlaces({ ...day, end_place_id: "d" }, stops)).toEqual([
      "b",
      "d",
    ]);
  });
});

describe("suggestedVisit", () => {
  it("beginnt, wo der vorige Tag wirklich endete", () => {
    expect(suggestedVisit(day, stops, "a")).toEqual(["a", "b", "c", "d"]);
  });

  it("nimmt sonst den geplanten Start", () => {
    expect(
      suggestedVisit({ ...day, start_place_id: "e" }, stops, null),
    ).toEqual(["e", "b", "c", "d"]);
  });
});

describe("drivenDays", () => {
  it("nennt Ausgelassenes und Zusätzliches, der Start zählt nicht", () => {
    const result = run(["a", "e", "d"]);
    expect(result.skipped).toEqual(["b", "c"]);
    expect(result.added).toEqual(["e"]);
    expect(result.road).toBe(false);
    expect(result.meters).toBeGreaterThan(0);
  });

  it("nutzt die Straßenroute nur, solange sie zu den Orten passt", () => {
    const key = run(["a", "d"]).key!;
    const route = {
      id: drivenId(day.id),
      path: [coordinates.get("a")!, coordinates.get("d")!],
      distanceM: 42_000,
      durationS: 3600,
      hasFerry: false,
      source: ROUTE_SOURCE,
      inputKey: key,
    };
    expect(run(["a", "d"], [route])).toMatchObject({
      road: true,
      meters: 42_000,
    });
    expect(run(["a", "c", "d"], [route]).road).toBe(false);
  });

  it("kommt mit einem Tag ohne Fahrt zurecht", () => {
    expect(run(["a"])).toMatchObject({ key: null, meters: 0 });
    expect(run([]).skipped).toEqual(["b", "c", "d"]);
  });

  it("lässt nicht erfasste Tage weg", () => {
    expect(drivenDays([day], stops, new Map(), coordinates, [], null)).toEqual(
      [],
    );
  });
});

describe("drivenTotals", () => {
  it("vergleicht nur die erfassten Tage", () => {
    const later = { ...day, id: "1f1e2d3c-0000-4000-8000-000000000002" };
    const planned = dayDistances([day, later], stops, coordinates, [], null);
    const totals = drivenTotals([run(["a", "d"])], planned);
    expect(totals.days).toBe(1);
    expect(totals.plannedMeters).toBe(planned[0].meters);
    expect(totals.straight).toBe(true);
  });
});

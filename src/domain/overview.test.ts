import { describe, expect, it } from "vitest";
import {
  dayLegs,
  metersUntil,
  nextDestination,
  stations,
  tripProgress,
} from "./overview";

const trip = { start_date: "2031-05-01", end_date: "2031-05-03" };

describe("tripProgress", () => {
  it("zählt bis zum Beginn", () => {
    expect(tripProgress(trip, "2031-04-28")).toMatchObject({
      phase: "upcoming",
      total: 3,
      today: null,
      daysUntilStart: 3,
      remaining: 3,
    });
  });
  it("nennt unterwegs den Reisetag", () => {
    expect(tripProgress(trip, "2031-05-02")).toMatchObject({
      today: 2,
      remaining: 1,
    });
  });
  it("ist danach und ohne Termin leer", () => {
    expect(tripProgress(trip, "2031-06-01").remaining).toBe(0);
    expect(
      tripProgress({ start_date: null, end_date: null }, "2031-06-01").total,
    ).toBe(0);
  });
});

const day = (id: string, end: string | null, night: string | null = null) => ({
  id,
  date: `2031-05-0${id}`,
  start_place_id: null,
  end_place_id: end,
  overnight_place_id: night,
});
const coordinates = new Map([
  ["a", { lat: 50, lng: 10 }],
  ["b", { lat: 51, lng: 10 }],
]);
const legs = dayLegs(
  [day("1", "a"), day("2", "b", "b"), day("3", null)],
  [],
  coordinates,
);

describe("Etappen", () => {
  it("beginnen dort, wo der vorige Tag endete", () => {
    expect(legs[1]).toMatchObject({ fromId: "a", toId: "b" });
    expect(Math.round(legs[1].meters / 1000)).toBe(111);
    expect(legs[2].meters).toBe(0);
  });
  it("ergeben Stationen ohne Wiederholung", () => {
    expect(stations(legs)).toEqual(["a", "b"]);
  });
  it("nennen das nächste Ziel und die Strecke bis heute", () => {
    expect(nextDestination(legs, "2031-05-02")).toBe("b");
    expect(nextDestination(legs, "2031-05-03")).toBeNull();
    expect(metersUntil(legs, "2031-05-01")).toBe(0);
    expect(metersUntil(legs, "2031-05-02")).toBeGreaterThan(100_000);
  });
});

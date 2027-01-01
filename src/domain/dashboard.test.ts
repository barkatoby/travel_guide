import { describe, expect, it } from "vitest";
import {
  daysLeft,
  drivenMeters,
  packingDone,
  tripCountries,
} from "./dashboard";
import { tripProgress } from "./overview";

const trip = { start_date: "2031-05-01", end_date: "2031-05-04" };

describe("Verbleibende Tage", () => {
  it("zählt heute mit", () => {
    expect(daysLeft(tripProgress(trip, "2031-05-03"))).toBe(2);
    expect(daysLeft(tripProgress(trip, "2031-05-04"))).toBe(1);
  });
  it("wird nach der Reise nicht negativ", () => {
    expect(daysLeft(tripProgress(trip, "2031-06-01"))).toBe(0);
  });
});

describe("Gefahrene Kilometer", () => {
  const legs = [
    { dayId: "a", date: "2031-05-01", meters: 100 },
    { dayId: "b", date: "2031-05-02", meters: 50 },
    { dayId: "c", date: "2031-05-03", meters: 70 },
  ];
  it("zählt vergangene Tage", () => {
    expect(drivenMeters(legs, [], "2031-05-03")).toBe(150);
  });
  it("nimmt abgehakte Etappen, auch die von heute", () => {
    const driven = [
      { dayId: "a", meters: 120 },
      { dayId: "c", meters: 30 },
    ];
    expect(drivenMeters(legs, driven, "2031-05-03")).toBe(200);
  });
});

describe("Länder", () => {
  it("führt jedes Land einmal und kennt die bereisten", () => {
    const days = [
      { date: "2031-05-01", codes: ["aa", null] },
      { date: "2031-05-03", codes: ["BB"] },
    ];
    expect(tripCountries(["AA", "CC"], days, "2031-05-02")).toEqual([
      { code: "AA", visited: true },
      { code: "CC", visited: false },
      { code: "BB", visited: false },
    ]);
  });
});

describe("Packliste", () => {
  it("ist erst erledigt, wenn alles abgehakt ist", () => {
    expect(packingDone([])).toBe(false);
    expect(packingDone([{ done: true }, { done: false }])).toBe(false);
    expect(packingDone([{ done: true }])).toBe(true);
  });
});

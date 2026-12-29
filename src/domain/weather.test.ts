import { describe, expect, it } from "vitest";
import type { Leg } from "./overview";
import { conditionLabel, dayFor, weatherStations } from "./weather";

const leg = (date: string, toId: string | null): Leg => ({
  dayId: date,
  date,
  fromId: null,
  toId,
  meters: 0,
  points: [],
});
const at = new Map([
  ["a", { lat: 1, lng: 2 }],
  ["b", { lat: 3, lng: 4 }],
  ["ohne", null],
]);
const day = (date: string) => ({
  date,
  code: 0,
  minC: 1,
  maxC: 2,
  precipitationMm: 0,
  uvIndex: 1,
  gustsKmh: 3,
  windKmh: 2,
});

describe("weatherStations", () => {
  const legs = [
    leg("2031-05-01", "a"),
    leg("2031-05-02", "ohne"),
    leg("2031-05-03", "b"),
    leg("2031-05-04", "a"),
    leg("2031-05-05", null),
  ];

  it("nennt jeden Ort mit Koordinaten einmal, mit dem ersten Besuch", () => {
    expect(
      weatherStations(legs, at, "2031-01-01").map((s) => [s.placeId, s.date]),
    ).toEqual([
      ["a", "2031-05-01"],
      ["b", "2031-05-03"],
    ]);
  });

  it("nimmt unterwegs den nächsten Besuch ab heute", () => {
    expect(weatherStations(legs, at, "2031-05-02")[0].date).toBe("2031-05-04");
  });
});

describe("dayFor", () => {
  const days = [day("2031-05-01"), day("2031-05-02")];

  it("zeigt den Reisetag, wenn die Vorhersage reicht", () => {
    expect(dayFor(days, "2031-05-02")).toEqual({
      day: days[1],
      isTravelDay: true,
    });
  });

  it("zeigt sonst heute", () => {
    expect(dayFor(days, "2031-09-01")).toEqual({
      day: days[0],
      isTravelDay: false,
    });
    expect(dayFor([], "2031-05-01")).toBeNull();
  });
});

describe("conditionLabel", () => {
  it("übersetzt bekannte Codes und benennt Lücken", () => {
    expect(conditionLabel(63)).toBe("Regen");
    expect(conditionLabel(null)).toBe("Unbekannt");
    expect(conditionLabel(42)).toBe("Unbekannt");
  });
});

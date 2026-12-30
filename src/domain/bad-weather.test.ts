import { describe, expect, it } from "vitest";
import { badWeather } from "./bad-weather";

const fine = {
  date: "2031-05-01",
  code: 3,
  minC: 8,
  maxC: 15,
  precipitationMm: 4.9,
  uvIndex: 2,
  gustsMs: 16.9,
  windMs: 5,
};

describe("badWeather", () => {
  it("bleibt bei brauchbarem Wetter still", () => {
    expect(badWeather(fine)).toEqual([]);
  });
  it("nennt Regen, Gewitter und Sturm", () => {
    expect(
      badWeather({ ...fine, precipitationMm: 5, code: 95, gustsMs: 17 }),
    ).toEqual(["5 mm Niederschlag", "Gewitter", "Böen bis 17 m/s"]);
  });
  it("kommt mit fehlenden Werten zurecht", () => {
    expect(
      badWeather({ ...fine, code: null, precipitationMm: null, gustsMs: null }),
    ).toEqual([]);
  });
});

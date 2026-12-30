import { describe, expect, it } from "vitest";
import { elevationProfile, nearestPoint } from "./elevation-profile";
import { parseGpx, toGpx } from "./gpx";

describe("elevationProfile", () => {
  it("rechnet die Strecke mit und überspringt Punkte ohne Höhe", () => {
    const profile = elevationProfile([
      [8, 47, 400],
      [8, 47.01, null],
      [8, 47.02, 500],
    ]);
    expect(profile.map((p) => p.elevationM)).toEqual([400, 500]);
    expect(profile[1].distanceM).toBeCloseTo(2224, -1);
    expect(nearestPoint(profile, 2000)).toBe(1);
  });

  it("bleibt ohne Höhen leer", () => {
    expect(
      elevationProfile([
        [8, 47, null],
        [8, 47.1, null],
      ]),
    ).toEqual([]);
  });
});

describe("toGpx", () => {
  it("lässt sich wieder einlesen", () => {
    const track = parseGpx(
      toGpx("Weg & <Grat>", [
        [8, 47, 400],
        [8.1, 47, null],
      ]),
    ).track;
    expect(track).toEqual([
      [8, 47, 400],
      [8.1, 47, null],
    ]);
  });
});

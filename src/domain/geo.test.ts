import { describe, expect, it } from "vitest";
import {
  boundsOf,
  distanceMeters,
  formatDistance,
  navigationLinks,
  pathLength,
} from "./geo";

const equator = { lat: 0, lng: 0 };
const east = { lat: 0, lng: 1 };

describe("Entfernungen", () => {
  it("misst einen Längengrad am Äquator", () => {
    expect(distanceMeters(equator, east)).toBeCloseTo(111_195, -1);
    expect(distanceMeters(east, east)).toBe(0);
  });

  it("summiert Teilstrecken", () => {
    expect(pathLength([equator, east, equator])).toBeCloseTo(222_390, -1);
    expect(pathLength([equator])).toBe(0);
  });

  it("rechnet über die Datumsgrenze den kurzen Weg", () => {
    expect(
      distanceMeters({ lat: 0, lng: 179.5 }, { lat: 0, lng: -179.5 }),
    ).toBeCloseTo(111_195, -1);
  });

  it("formatiert in Metern und Kilometern", () => {
    expect(formatDistance(347)).toBe("350 m");
    expect(formatDistance(2440)).toBe("2,4 km");
    expect(formatDistance(152_300)).toBe("152 km");
  });
});

describe("Ausschnitt und Navigation", () => {
  it("umschließt alle Punkte", () => {
    expect(boundsOf([east, { lat: -2, lng: 3 }])).toEqual([1, -2, 3, 0]);
    expect(boundsOf([])).toBeNull();
  });

  it("übergibt Breite vor Länge", () => {
    for (const link of navigationLinks({ lat: 47.5, lng: 8.25 })) {
      expect(link.href).toMatch(/47\.5(,|&mlon=)8\.25/);
    }
  });
});

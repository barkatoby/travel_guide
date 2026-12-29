import { describe, expect, it } from "vitest";
import {
  canEditPlace,
  isSamePlace,
  parseCoordinates,
  pointToCoordinates,
} from "./places";

describe("Koordinaten", () => {
  it("liest Breite vor Länge", () => {
    expect(parseCoordinates("47.3769, 8.5417")).toEqual({
      lat: 47.3769,
      lng: 8.5417,
    });
    expect(parseCoordinates("-33.9 18.4")).toEqual({ lat: -33.9, lng: 18.4 });
  });

  it.each(["", "47,3769 8,5417", "91, 0", "0, 181", "abc"])(
    "lehnt %j ab",
    (value) => expect(parseCoordinates(value)).toBeNull(),
  );

  it("liest GeoJSON in der Reihenfolge Länge, Breite", () => {
    expect(
      pointToCoordinates({ type: "Point", coordinates: [8.5, 47.3] }),
    ).toEqual({ lat: 47.3, lng: 8.5 });
    expect(pointToCoordinates(null)).toBeNull();
    expect(pointToCoordinates("0101")).toBeNull();
  });
});

describe("Ort ändern", () => {
  it("folgt den Regeln der Datenbank", () => {
    expect(canEditPlace([], true)).toBe(true);
    expect(canEditPlace([], false)).toBe(false);
    expect(canEditPlace(["editor"], false)).toBe(true);
    expect(canEditPlace(["owner", "viewer"], true)).toBe(false);
    expect(canEditPlace([null], true)).toBe(false);
  });
});

describe("isSamePlace", () => {
  it("erkennt eine unveränderte Kopie an Name und Lage", () => {
    const place = { name: "Ort A", coordinates: { lat: 50, lng: 10 } };
    expect(isSamePlace(place, { ...place })).toBe(true);
    expect(isSamePlace(place, { ...place, name: "Ort B" })).toBe(false);
    expect(isSamePlace(place, { ...place, coordinates: null })).toBe(false);
  });
});

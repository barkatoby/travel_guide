import { describe, expect, it } from "vitest";
import { findSame, isAlreadySaved, SEARCH_KINDS } from "./discovery";

const at = (lat: number, lng: number) => ({ lat, lng });
const see = { name: "See", coordinates: at(50, 10) };

describe("Doppelte Orte", () => {
  it("erkennt denselben Namen im Umkreis von 100 m", () => {
    const other = { name: " see ", coordinates: at(50.0005, 10) };
    expect(findSame(see, [other])).toBe(other);
  });

  it("trennt gleiche Namen in größerem Abstand", () => {
    expect(
      findSame(see, [{ name: "See", coordinates: at(50.002, 10) }]),
    ).toBeNull();
  });

  it("vergleicht ohne Lage nur den Namen", () => {
    expect(
      findSame({ name: "See", coordinates: null }, [
        { name: "SEE", coordinates: at(50, 10) },
      ]),
    ).not.toBeNull();
  });

  it("erkennt dieselbe Quelle", () => {
    expect(
      findSame({ name: "A", coordinates: at(0, 0), sourceUrls: ["u"] }, [
        { name: "B", coordinates: at(1, 1), sourceUrls: ["u"] },
      ]),
    ).not.toBeNull();
  });
});

describe("Suchbare Arten", () => {
  it("ordnet jede Art einer Kategorie der App zu", () => {
    expect(SEARCH_KINDS.camping).toEqual({
      label: "Camping und Stellplatz",
      categories: "camping.camp_site,camping.caravan_site",
      categoryKey: "camping",
    });
    expect(SEARCH_KINDS.waterfall.categories).toBe("waterway.whitewater");
    expect(SEARCH_KINDS.hut.categoryKey).toBe("accommodation");
  });
});

describe("Treffer schon vorgemerkt", () => {
  const hit = { name: "Strand", coordinates: at(50, 10), sourceUrl: "u" };

  it("zählt einen Ort ohne Lage nicht nur wegen des Namens", () => {
    expect(isAlreadySaved(hit, [{ name: "Strand", coordinates: null }])).toBe(
      false,
    );
  });

  it("erkennt Quelle oder Name in der Nähe", () => {
    expect(
      isAlreadySaved(hit, [
        { name: "anders", coordinates: null, sourceUrls: ["u"] },
      ]),
    ).toBe(true);
    expect(
      isAlreadySaved(hit, [{ name: "Strand", coordinates: at(50, 10) }]),
    ).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { distanceMeters } from "./geo";
import {
  flattestSlopeDeg,
  gridPoints,
  measuredLine,
  nearestWaterM,
  ringPoints,
  slopeVerdict,
  withMeasurement,
} from "./spot-measure";

const at = { lat: 60, lng: 6 };
/** Ebene, die nach Osten um `deg` Grad ansteigt. */
const plane = (deg: number) =>
  Array.from(
    { length: 49 },
    (_, i) => (i % 7) * 5 * Math.tan((deg * Math.PI) / 180),
  );

describe("Neigung", () => {
  it("fragt 7 × 7 Punkte im Abstand von 5 m ab", () => {
    const points = gridPoints(at);
    expect(points).toHaveLength(49);
    expect(distanceMeters(points[24], at)).toBeLessThan(0.1);
    expect(distanceMeters(points[0], points[1])).toBeCloseTo(5, 1);
    expect(distanceMeters(points[0], points[7])).toBeCloseTo(5, 1);
  });

  it("misst die Steigung einer Ebene", () => {
    expect(flattestSlopeDeg(plane(6))).toBeCloseTo(6, 5);
  });

  it("findet die flache Stelle neben einem Hang", () => {
    const heights = plane(20).map((z, i) => (i % 7 < 3 ? 0 : z));
    expect(flattestSlopeDeg(heights)).toBeCloseTo(0, 5);
  });

  it("rechnet nicht mit Lücken", () => {
    expect(flattestSlopeDeg(Array(49).fill(null))).toBeNull();
    const heights: (number | null)[] = plane(3);
    heights[0] = null;
    expect(flattestSlopeDeg(heights)).toBeCloseTo(3, 5);
  });

  it("urteilt bis 5° gut, bis 8° mit Keilen, darüber zu schräg", () => {
    expect([5, 5.1, 8, 8.1].map(slopeVerdict)).toEqual([
      "gut",
      "mit Keilen",
      "mit Keilen",
      "zu schräg",
    ]);
  });
});

describe("Wasser", () => {
  it("sucht in Ringen bis 300 m, mit einer Anfrage", () => {
    const points = ringPoints(at);
    expect(points).toHaveLength(40);
    expect(distanceMeters(points[0].at, at)).toBeCloseTo(25, 0);
    expect(points.at(-1)!.radiusM).toBe(300);
  });

  it("nennt den kleinsten Ring mit Wasser", () => {
    expect(
      nearestWaterM([
        { radiusM: 25, terrain: "Skog" },
        { radiusM: 100, terrain: "Innsjø" },
        { radiusM: 50, terrain: "Havflate" },
        { radiusM: 25, terrain: null },
      ]),
    ).toBe(50);
    expect(nearestWaterM([{ radiusM: 25, terrain: "Myr" }])).toBeNull();
  });
});

describe("Messzeile", () => {
  const all = {
    buildingM: 214,
    way: { distanceM: 12, type: "Forstweg", surface: "Schotter" },
    mainRoadM: 470,
    terrain: "Skog",
    slopeDeg: 3.4,
    waterM: 50,
  };

  it("nennt alle Werte mit Herkunft", () => {
    expect(measuredLine(all, "2027-01-02")).toBe(
      "Gemessen (2027-01-02): nächstes Gebäude 210 m; befahrbarer Weg 10 m (Forstweg, Schotter); größere Straße 470 m; Gelände Skog; Neigung 3° (gut); Wasser innerhalb von 50 m. Quellen: OpenStreetMap, Kartverket.",
    );
  });

  it("sagt, was nicht gemessen ist oder nichts ergab", () => {
    const line = measuredLine(
      { buildingM: null, mainRoadM: null, waterM: null },
      "2027-01-02",
    );
    expect(line).toContain("kein Gebäude im Umkreis von 500 m erfasst");
    expect(line).toContain("keine größere Straße im Umkreis von 2 km");
    expect(line).toContain("kein Wasser im Umkreis von 300 m");
    expect(line).toContain("befahrbarer Weg nicht gemessen");
    expect(line).toContain("Neigung nicht gemessen");
    expect(measuredLine({ buildingM: 5 }, "2027-01-02")).toMatch(
      /Quellen: OpenStreetMap\.$/,
    );
  });

  it("steht vor „Stand“ und ersetzt eine frühere Messung", () => {
    const once = withMeasurement("Lage: schön.\nStand: 2026.", "Gemessen: a")!;
    expect(once).toBe("Lage: schön.\nGemessen: a\nStand: 2026.");
    expect(withMeasurement(once, "Gemessen: b")).toBe(
      "Lage: schön.\nGemessen: b\nStand: 2026.",
    );
    expect(withMeasurement("Lage: schön.", "Gemessen: a")).toBe(
      "Lage: schön.\nGemessen: a",
    );
  });

  it("kürzt die Beschreibung nie, sondern meldet Platzmangel", () => {
    expect(withMeasurement("x".repeat(1495), "Gemessen: a")).toBeNull();
  });
});

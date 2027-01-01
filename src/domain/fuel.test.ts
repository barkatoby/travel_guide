import { describe, expect, it } from "vitest";
import { fuelPlan, fuelRange } from "./fuel";

// 100 l bei 10 l/100 km: 1000 km Reichweite, Stopp nach 750 km.
const car = { consumption: 10, tankL: 100 };
const day = (dayId: string, km: number, extra = {}) => ({
  dayId,
  meters: km * 1000,
  path: [
    { lat: 50, lng: 10 },
    { lat: 60, lng: 10 },
  ],
  ...extra,
});

describe("fuelRange", () => {
  it("nennt Reichweite und Abstand bis zum Stopp bei Viertel Tank", () => {
    expect(fuelRange(car)).toEqual({ fullM: 1_000_000, stopM: 750_000 });
  });

  it("ist ohne Verbrauch oder Tankgröße unbekannt", () => {
    expect(fuelRange({ consumption: null, tankL: 89 })).toBeNull();
    expect(fuelRange({ consumption: 10.2, tankL: null })).toBeNull();
    expect(fuelRange(null)).toBeNull();
  });
});

describe("fuelPlan", () => {
  it("zählt über die Tage und setzt den Stopp in den richtigen Tag", () => {
    const plan = fuelPlan([day("a", 500), day("b", 500)], car);
    expect(plan.get("a")).toBeUndefined();
    expect(plan.get("b")).toMatchObject([{ meters: 250_000 }]);
    // Halber Weg des Tages: Mitte der Linie.
    expect(plan.get("b")![0].point!.lat).toBeCloseTo(55, 5);
  });

  it("setzt auf langen Etappen mehrere Stopps", () => {
    const plan = fuelPlan([day("a", 1600)], car);
    expect(plan.get("a")!.map((s) => s.meters)).toEqual([750_000, 1_500_000]);
  });

  it("verlangt nach genau erreichter Grenze Tanken vor der Abfahrt", () => {
    const plan = fuelPlan([day("a", 750), day("b", 10)], car);
    expect(plan.get("a")).toBeUndefined();
    expect(plan.get("b")).toMatchObject([{ meters: 0 }]);
  });

  it("überspringt Tage ohne Strecke und zählt danach weiter", () => {
    const plan = fuelPlan([day("a", 700), day("b", 0), day("c", 100)], car);
    expect(plan.get("c")).toMatchObject([{ meters: 50_000 }]);
  });

  it("zählt Gefahrenes, zeigt dort aber keinen Stopp mehr", () => {
    const plan = fuelPlan([day("a", 800, { done: true }), day("b", 800)], car);
    expect(plan.get("a")).toBeUndefined();
    expect(plan.get("b")).toMatchObject([{ meters: 700_000 }]);
  });

  it("bleibt ohne Fahrzeugwerte leer", () => {
    expect(fuelPlan([day("a", 5000)], null).size).toBe(0);
  });
});

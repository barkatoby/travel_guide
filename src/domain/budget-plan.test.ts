import { describe, expect, it } from "vitest";
import {
  comparePlan,
  perPersonPerWeek,
  priceLevel,
  plannedTotal,
  readBudgetPlan,
} from "./budget-plan";

describe("readBudgetPlan", () => {
  it("nimmt nur bekannte Kategorien mit Beträgen", () => {
    expect(
      readBudgetPlan({ fuel: 400, camping: "x", bogus: 1, food: -1 }),
    ).toEqual({ fuel: 400 });
    expect(readBudgetPlan(null)).toEqual({});
    expect(readBudgetPlan([1])).toEqual({});
  });
});

describe("plannedTotal", () => {
  it("zieht den Plan je Kategorie dem Gesamtbudget vor", () => {
    expect(plannedTotal(500, { fuel: 0.1, food: 0.2 })).toBe(0.3);
    expect(plannedTotal(500, {})).toBe(500);
    expect(plannedTotal(null, {})).toBeNull();
  });
});

describe("comparePlan", () => {
  it("stellt Plan und Ausgaben je Kategorie gegenüber", () => {
    expect(
      comparePlan({ fuel: 400, camping: 100 }, [
        ["fuel", 450],
        ["food", 20],
      ]),
    ).toEqual([
      { category: "fuel", planned: 400, spent: 450, difference: 50 },
      { category: "camping", planned: 100, spent: 0, difference: -100 },
      { category: "food", planned: null, spent: 20, difference: null },
    ]);
  });
});

describe("perPersonPerWeek", () => {
  it("teilt durch Personen und Wochen", () => {
    expect(perPersonPerWeek(2000, 2, "2031-01-01", "2031-01-14")).toBe(500);
    expect(perPersonPerWeek(2000, 2, null, null)).toBeNull();
    expect(perPersonPerWeek(2000, 0, "2031-01-01", "2031-01-07")).toBeNull();
  });
});

describe("priceLevel", () => {
  it.each([
    [499.99, 1],
    [500, 2],
    [1000, 2],
    [1000.01, 3],
  ])("ordnet %d € als Stufe %d ein", (weekly, level) => {
    expect(priceLevel(weekly)).toBe(level);
  });
});

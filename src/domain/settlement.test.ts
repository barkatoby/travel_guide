import { describe, expect, it } from "vitest";
import type { Expense } from "./budget";
import { settle } from "./settlement";

const expense = (
  paidBy: string | null,
  amount: number,
  shares: [string, number][],
  values: Partial<Expense> = {},
): Expense => ({
  id: crypto.randomUUID(),
  category: "food",
  amount,
  currency: "EUR",
  exchangeRate: null,
  date: "2031-01-01",
  visibility: "shared",
  paidBy,
  isRepayment: false,
  shares: shares.map(([userId, a]) => ({ userId, amount: a, percent: null })),
  ...values,
});

const dinner = expense("a", 90, [
  ["a", 30],
  ["b", 30],
  ["c", 30],
]);

describe("settle", () => {
  it("nennt, wer wem was schuldet", () => {
    expect(settle([dinner], "EUR").transfers).toEqual([
      { from: "b", to: "a", amount: 30 },
      { from: "c", to: "a", amount: 30 },
    ]);
  });

  it("rechnet Rückzahlungen an", () => {
    const back = expense("b", 30, [["a", 30]], { isRepayment: true });
    expect(settle([dinner, back], "EUR").transfers).toEqual([
      { from: "c", to: "a", amount: 30 },
    ]);
  });

  it("fasst gegenseitige Schulden zusammen", () => {
    const fuel = expense("b", 40, [
      ["a", 20],
      ["b", 20],
    ]);
    const meal = expense("a", 40, [
      ["a", 20],
      ["b", 20],
    ]);
    expect(settle([fuel, meal], "EUR").transfers).toEqual([]);
  });

  it("geht auch nach Umrechnung genau auf", () => {
    const toll = expense(
      "a",
      100,
      [
        ["a", 33.34],
        ["b", 33.33],
        ["c", 33.33],
      ],
      { currency: "NOK", exchangeRate: 0.0853 },
    );
    const { transfers } = settle([toll], "EUR");
    expect(transfers).toEqual([
      { from: "b", to: "a", amount: 2.84 },
      { from: "c", to: "a", amount: 2.84 },
    ]);
  });

  it("rechnet nicht, was unklar ist, und nennt es", () => {
    const noRate = expense("a", 10, [["b", 10]], { currency: "NOK" });
    const noShares = expense("a", 10, []);
    const noPayer = expense(null, 10, [["b", 10]]);
    const wrongSum = expense("a", 10, [["b", 7]]);
    const own = expense("a", 10, [], { visibility: "private" });
    const result = settle([noRate, noShares, noPayer, wrongSum, own], "EUR");
    expect(result.transfers).toEqual([]);
    expect(result.skipped.map((e) => e.id)).toEqual(
      [noRate, noShares, noPayer, wrongSum].map((e) => e.id),
    );
  });
});

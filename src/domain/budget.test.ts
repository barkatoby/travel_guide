import { describe, expect, it } from "vitest";
import { splitEvenly, summarize, type Expense } from "./budget";

const expense = (values: Partial<Expense>): Expense => ({
  id: crypto.randomUUID(),
  category: "food",
  amount: 10,
  currency: "EUR",
  exchangeRate: null,
  date: "2031-01-01",
  visibility: "shared",
  paidBy: "a",
  shares: [],
  ...values,
});

describe("splitEvenly", () => {
  it("verteilt jeden Cent", () => {
    const shares = splitEvenly(10, ["a", "b", "c"]);
    expect(shares.map((s) => s.amount)).toEqual([3.34, 3.33, 3.33]);
  });
});

describe("summarize", () => {
  it("trennt gemeinsam und persönlich und rechnet Währungen um", () => {
    const result = summarize(
      [
        expense({ amount: 0.1, shares: [{ userId: "b", amount: 0.1 }] }),
        expense({ amount: 0.2 }),
        expense({
          amount: 100,
          currency: "CHF",
          exchangeRate: 1.05,
          category: "fuel",
          date: "2031-01-02",
          shares: splitEvenly(100, ["a", "b"]),
        }),
        expense({ amount: 7, visibility: "private" }),
        expense({ amount: 5, currency: "NOK" }),
      ],
      "EUR",
    );
    expect(result.shared).toBe(105.3);
    expect(result.personal).toBe(7);
    expect(result.byCategory).toEqual([
      ["fuel", 105],
      ["food", 7.3],
    ]);
    expect(result.byDay).toEqual([
      ["2031-01-01", 7.3],
      ["2031-01-02", 105],
    ]);
    expect(result.byPerson).toEqual([
      { userId: "a", paid: 105.3, owed: 52.5 },
      { userId: "b", paid: 0, owed: 52.6 },
    ]);
    expect(result.unconverted).toHaveLength(1);
  });
});

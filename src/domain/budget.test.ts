import { describe, expect, it } from "vitest";
import { buildShares, splitEvenly, summarize, type Expense } from "./budget";

const expense = (values: Partial<Expense>): Expense => ({
  id: crypto.randomUUID(),
  category: "food",
  amount: 10,
  currency: "EUR",
  exchangeRate: null,
  date: "2031-01-01",
  visibility: "shared",
  paidBy: "a",
  isRepayment: false,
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
        expense({
          amount: 0.1,
          shares: [{ userId: "b", amount: 0.1, percent: null }],
        }),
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

describe("buildShares", () => {
  const entries = (a: string, b: string) => [
    { userId: "a", value: a },
    { userId: "b", value: b },
  ];

  it("teilt gleich und in Prozent", () => {
    expect(buildShares("equal", 10, entries("", ""))).toEqual([
      { userId: "a", amount: 5, percent: null },
      { userId: "b", amount: 5, percent: null },
    ]);
    expect(buildShares("percent", 100, entries("70", "30"))).toEqual([
      { userId: "a", amount: 70, percent: 70 },
      { userId: "b", amount: 30, percent: 30 },
    ]);
  });

  it("verteilt bei Prozent jeden Cent und lässt Leere weg", () => {
    expect(
      buildShares("percent", 0.01, entries("50", "50")).map((s) => s.amount),
    ).toEqual([0.01, 0]);
    expect(buildShares("percent", 10, entries("100", ""))).toEqual([
      { userId: "a", amount: 10, percent: 100 },
    ]);
  });

  it("nimmt feste Beträge mit Komma", () => {
    expect(
      buildShares("amount", 600, entries("400", "200,00")).map((s) => s.amount),
    ).toEqual([400, 200]);
  });

  it("lehnt ab, was nicht das Ganze ergibt", () => {
    expect(() => buildShares("percent", 10, entries("33", "33"))).toThrow(
      "100",
    );
    expect(() => buildShares("amount", 600, entries("400", "100"))).toThrow(
      "Rechnungsbetrag",
    );
    expect(() => buildShares("amount", 6, entries("x", "1"))).toThrow("Zahl");
    expect(() => buildShares("equal", 6, [])).toThrow("Person");
  });
});

describe("Rückzahlungen", () => {
  it("zählen in keiner Kostensumme", () => {
    const result = summarize(
      [
        expense({
          isRepayment: true,
          shares: [{ userId: "b", amount: 10, percent: null }],
        }),
      ],
      "EUR",
    );
    expect(result).toMatchObject({ shared: 0, byPerson: [], byCategory: [] });
  });
});

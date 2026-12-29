import { describe, expect, it } from "vitest";
import { formatInEuro } from "@/lib/format";
import { keepRate, rateFromCsv } from "./rates";

const csv = [
  "KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE",
  "EXR.D.NOK.EUR.SP00.A,D,NOK,EUR,SP00,A,2027-01-07,10.5",
  "EXR.D.NOK.EUR.SP00.A,D,NOK,EUR,SP00,A,2027-01-08,10.0",
].join("\r\n");
const plain = (text: string) => text.replace(/\s/g, " ");

describe("rateFromCsv", () => {
  it("liefert den Wert einer Einheit in Euro", () => {
    expect(rateFromCsv(csv, "2027-01-08")).toEqual({
      rate: 0.1,
      date: "2027-01-08",
    });
  });

  it("nimmt am Wochenende den letzten Bankarbeitstag", () => {
    expect(rateFromCsv(csv, "2027-01-10")?.date).toBe("2027-01-08");
  });

  it("rundet auf acht Stellen", () => {
    expect(rateFromCsv(csv, "2027-01-07")?.rate).toBe(0.0952381);
  });

  it("kennt keinen Kurs für eingestellte Währungen oder leere Antworten", () => {
    expect(rateFromCsv(csv, "2027-03-01")).toBeNull();
    expect(rateFromCsv("", "2027-01-08")).toBeNull();
  });
});

describe("keepRate", () => {
  const previous = {
    currency: "NOK",
    date: "2027-01-08",
    exchangeRate: 0.095,
  };
  const input = {
    currency: "NOK",
    spent_on: "2027-01-08",
    exchange_rate: 0.095,
  };

  it("behält den Kurs, wenn sich nichts ändert", () => {
    expect(keepRate(input, previous)).toBe(0.095);
  });

  it("holt neu, wenn sich Währung oder Datum ändern", () => {
    expect(keepRate({ ...input, currency: "SEK" }, previous)).toBeNull();
    expect(keepRate({ ...input, spent_on: "2027-01-09" }, previous)).toBeNull();
  });

  it("behält einen selbst geänderten Kurs", () => {
    const own = { ...input, spent_on: "2027-01-09", exchange_rate: 0.1 };
    expect(keepRate(own, previous)).toBe(0.1);
  });

  it("braucht für Euro keinen Kurs", () => {
    expect(keepRate({ ...input, currency: "EUR" })).toBeNull();
  });
});

describe("formatInEuro", () => {
  it("zeigt Euro und das Original", () => {
    expect(plain(formatInEuro(250, "NOK", 0.0941))).toBe(
      "23,53 € (250,00 NOK)",
    );
    expect(plain(formatInEuro(250, "NOK", 0.0941, true))).toMatch(/^ca\. 23/);
  });

  it("lässt Euro und Beträge ohne Kurs, wie sie sind", () => {
    expect(plain(formatInEuro(5, "EUR", null))).toBe("5,00 €");
    expect(plain(formatInEuro(5, "XXA", null))).toContain("5,00");
  });
});

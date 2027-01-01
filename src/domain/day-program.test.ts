import { describe, expect, it } from "vitest";
import { dayProgram } from "./day-program";

const day = { id: "d1", date: "2031-05-02" };
const entry = (title: string, extra = {}) => ({
  title,
  trip_day_id: null as string | null,
  starts_at: null as string | null,
  ...extra,
});
const date = (iso: string) => iso.slice(0, 10);

describe("dayProgram", () => {
  it("nimmt Einträge des Tages nach Zuordnung oder Datum, nach Uhrzeit", () => {
    const list = [
      entry("ohne Zeit", { trip_day_id: "d1" }),
      entry("abends", { starts_at: "2031-05-02T20:00:00Z" }),
      entry("morgens", {
        trip_day_id: "d1",
        starts_at: "2031-05-02T08:00:00Z",
      }),
      entry("anderer Tag", { starts_at: "2031-05-03T08:00:00Z" }),
      // Die Zuordnung zum Tag geht dem Datum vor.
      entry("verlegt", {
        trip_day_id: "d2",
        starts_at: "2031-05-02T08:00:00Z",
      }),
      entry("storniert", { trip_day_id: "d1", status: "cancelled" }),
    ];
    expect(dayProgram(day, list, date).map((e) => e.title)).toEqual([
      "morgens",
      "abends",
      "ohne Zeit",
    ]);
  });
});

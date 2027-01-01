import { describe, expect, it } from "vitest";
import {
  currentTrip,
  datesBetween,
  localToday,
  moveItem,
  sortTrips,
  tripPhase,
} from "./trips";

const trip = (start_date: string | null, end_date: string | null) => ({
  start_date,
  end_date,
});

describe("Reisephase", () => {
  it("zählt den ersten und letzten Tag als unterwegs", () => {
    const t = trip("2030-06-01", "2030-06-10");
    expect(tripPhase(t, "2030-05-31")).toBe("upcoming");
    expect(tripPhase(t, "2030-06-01")).toBe("active");
    expect(tripPhase(t, "2030-06-10")).toBe("active");
    expect(tripPhase(t, "2030-06-11")).toBe("past");
  });

  it("behandelt fehlende Daten", () => {
    expect(tripPhase(trip(null, null), "2030-01-01")).toBe("undated");
    expect(tripPhase(trip("2030-02-01", null), "2030-01-01")).toBe("upcoming");
  });

  it("sortiert laufende vor kommenden und vergangenen", () => {
    const past = trip("2029-01-01", "2029-01-02");
    const older = trip("2028-01-01", "2028-01-02");
    const next = trip("2030-08-01", "2030-08-02");
    const now = trip("2030-06-01", "2030-06-30");
    expect(sortTrips([older, next, past, now], "2030-06-15")).toEqual([
      now,
      next,
      past,
      older,
    ]);
  });
});

describe("Reisetage", () => {
  it("erzeugt jeden Tag einschließlich Schalttag", () => {
    expect(datesBetween("2028-02-28", "2028-03-01")).toEqual([
      "2028-02-28",
      "2028-02-29",
      "2028-03-01",
    ]);
  });

  it("liefert nichts bei verkehrter Spanne und begrenzt sehr lange", () => {
    expect(datesBetween("2030-01-02", "2030-01-01")).toEqual([]);
    expect(datesBetween("2000-01-01", "2030-01-01")).toHaveLength(366);
  });

  it("nimmt für heute das Datum des Geräts", () => {
    expect(localToday(new Date(2030, 0, 5, 23, 59))).toBe("2030-01-05");
  });

  it("verschiebt nur innerhalb der Liste", () => {
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
  });
});

describe("Anstehende Reise", () => {
  const today = "2030-06-05";

  it("nimmt die laufende vor der kommenden", () => {
    const next = trip("2030-07-01", "2030-07-02");
    const active = trip("2030-06-01", "2030-06-10");
    expect(currentTrip([next, active], today)).toBe(active);
  });

  it("zeigt keine vergangene Reise", () => {
    expect(currentTrip([trip("2029-01-01", "2029-01-02")], today)).toBe(
      undefined,
    );
    expect(currentTrip([], today)).toBe(undefined);
  });
});

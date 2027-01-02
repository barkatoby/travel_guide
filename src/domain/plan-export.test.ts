import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { exportPlan } from "./plan-export";
import { parsePlanFile } from "./plan-file";
import { buildImport, type Op, type Row, type Snapshot } from "./plan-import";

const categories = [
  { id: "c-camp", key: "camping" },
  { id: "c-nature", key: "nature" },
  { id: "c-transport", key: "transport" },
];

/** Stand, wie ihn der Import der Beispieldatei hinterlässt. */
function imported(): { snapshot: Snapshot; tripId: string } {
  let n = 0;
  const empty: Snapshot = {
    trips: [],
    trip_days: [],
    trip_places: [],
    places: [],
    sources: [],
    routes: [],
  };
  const { newTrip, ops } = buildImport(
    parsePlanFile(readFileSync("tests/fixtures/plan-example.json", "utf8")),
    empty,
    {
      tripId: null,
      startDate: "2031-05-01",
      today: "2030-01-01",
      categories,
      approved: null,
      newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
    },
  );
  const tables = empty as unknown as Record<string, Row[]>;
  tables.trips.push({
    ...newTrip!,
    status: "planning",
    route_profile: "fast",
    version: 1,
  } as unknown as Row);
  for (const op of ops as Op[]) {
    // Die Datenbank liefert Punkte als GeoJSON zurück.
    const point = /POINT\((\S+) (\S+)\)/.exec(String(op.fields.location));
    if (point) {
      op.fields.location = {
        type: "Point",
        coordinates: [Number(point[1]), Number(point[2])],
      };
    }
    const rows = tables[op.table];
    const known = rows.find((r) => r.id === op.record_id);
    if (known) Object.assign(known, op.fields);
    else rows.push({ id: op.record_id, version: 1, ...op.fields });
  }
  return { snapshot: empty, tripId: newTrip!.id };
}

const reimport = (snapshot: Snapshot, tripId: string) => {
  const { plan, startDate } = exportPlan(snapshot, tripId, categories)!;
  return buildImport(parsePlanFile(JSON.stringify(plan)), snapshot, {
    tripId,
    startDate: startDate!,
    today: "2030-01-01",
    categories,
    approved: null,
    newId: () => "neu",
  });
};

describe("exportPlan", () => {
  it("ergibt unverändert importiert keine Änderung", () => {
    const { snapshot, tripId } = imported();
    const result = reimport(snapshot, tripId);
    expect(result.items).toEqual([]);
    expect(result.problems).toEqual([]);
  });

  it("behält Freistehplätze", () => {
    const { snapshot, tripId } = imported();
    snapshot.places[0].wild_spot = true;
    const { plan } = exportPlan(snapshot, tripId, categories)!;
    const places = plan.places as Record<string, unknown>[];
    expect(places.filter((p) => p.wild_spot === true)).toHaveLength(1);
    expect(reimport(snapshot, tripId).items).toEqual([]);
  });

  it("zeigt Lage und Einschätzung ohne Quelle nur zur Ansicht", () => {
    const { snapshot, tripId } = imported();
    snapshot.sources = [];
    const { plan } = exportPlan(snapshot, tripId, categories)!;
    const place = (plan.places as Record<string, unknown>[]).find(
      (p) => p.name === "Beispielplatz am See",
    )!;
    expect(place.location).toBeUndefined();
    expect(place.coordinates).toEqual({ lat: 50, lon: 10 });
    expect(place.summary).toBeUndefined();
    expect(place.note).toBe("Kurze Beschreibung in eigenen Worten.");
    expect(reimport(snapshot, tripId).items).toEqual([]);
  });

  it("füllt Lücken zwischen Reisetagen auf, ohne sie anzulegen wollen", () => {
    const { snapshot, tripId } = imported();
    snapshot.trip_days[1].date = "2031-05-04";
    snapshot.trips[0].end_date = "2031-05-04";
    const { plan } = exportPlan(snapshot, tripId, categories)!;
    expect((plan.days as { date: string }[]).map((d) => d.date)).toEqual([
      "2031-05-01",
      "2031-05-02",
      "2031-05-03",
      "2031-05-04",
    ]);
  });

  it("schlägt für Tage ohne Eintrag im Zeitraum nichts vor", () => {
    const { snapshot, tripId } = imported();
    snapshot.trip_days = [];
    snapshot.trip_places.forEach((l) => (l.trip_day_id = null));
    expect(reimport(snapshot, tripId).items).toEqual([]);
  });

  it("kennt fremde oder gelöschte Reisen nicht", () => {
    const { snapshot, tripId } = imported();
    expect(exportPlan(snapshot, "unbekannt", categories)).toBeNull();
    snapshot.trips[0].deleted_at = "2030-01-01";
    expect(exportPlan(snapshot, tripId, categories)).toBeNull();
  });
});

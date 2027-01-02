import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlanFile, type PlanFile } from "./plan-file";
import {
  buildImport,
  preselected,
  StaleError,
  type ImportOptions,
  type Op,
  type Row,
  type Snapshot,
} from "./plan-import";

const example = parsePlanFile(
  readFileSync("tests/fixtures/plan-example.json", "utf8"),
);

let n = 0;
const options = (over: Partial<ImportOptions> = {}): ImportOptions => ({
  tripId: null,
  startDate: "2031-05-01",
  today: "2030-01-01",
  categories: [{ id: "c-camp", key: "camping" }],
  approved: null,
  newId: () => `id-${++n}`,
  ...over,
});
const nothing: Snapshot = {
  trips: [],
  trip_days: [],
  trip_places: [],
  places: [],
  sources: [],
  routes: [],
};

const row = (id: string, fields: Record<string, unknown>): Row => ({
  version: 3,
  deleted_at: null,
  ...fields,
  id,
});
/** Reise mit zwei Tagen; „Alt“ ist Stopp am ersten, der See am zweiten. */
function existing(over: Partial<Snapshot> = {}): Snapshot {
  return {
    trips: [
      row("t1", {
        name: "Beispielreise",
        status: "planning",
        start_date: "2031-05-01",
        end_date: "2031-05-02",
        currency: "EUR",
        country_codes: ["XX"],
        route_profile: "scenic",
        description: null,
      }),
    ],
    trip_days: [
      row("d1", {
        trip_id: "t1",
        date: "2031-05-01",
        title: "Anreise",
        notes: null,
        start_place_id: null,
        end_place_id: null,
        overnight_place_id: null,
        rain_place_id: null,
        avoid_ferries: false,
        use_unpaved: false,
        route_profile: null,
      }),
    ],
    trip_places: [
      row("l-alt", {
        trip_id: "t1",
        place_id: "alt",
        trip_day_id: "d1",
        position: 1,
        planning_status: "saved",
      }),
      row("l-see", {
        trip_id: "t1",
        place_id: "see",
        trip_day_id: null,
        position: 0,
        planning_status: "saved",
      }),
    ],
    places: [
      row("alt", { name: "Alter Halt", location: null }),
      row("see", {
        name: "Beispielplatz am See",
        location: { type: "Point", coordinates: [10, 50] },
        research_summary: "Alt.",
        country_code: null,
        verification_status: "verified",
      }),
    ],
    sources: [
      row("q-old", {
        place_id: "see",
        supported_fields: ["research_summary"],
      }),
      row("q-osm", { place_id: "see", supported_fields: ["location"] }),
    ],
    routes: [],
    ...over,
  };
}

const run = (
  snapshot: Snapshot,
  over: Partial<ImportOptions> = {},
  file: PlanFile = example,
) => buildImport(file, snapshot, options(over));
const into = (snapshot = existing(), over: Partial<ImportOptions> = {}) =>
  run(snapshot, { tripId: "t1", ...over });
/** Stimmt allem zu, was die Vorschau anbietet, auch Änderungen. */
const all = (snapshot: Snapshot, over: Partial<ImportOptions> = {}) => {
  const preview = into(snapshot, over);
  return into(snapshot, {
    ...over,
    approved: Object.fromEntries(preview.items.map((i) => [i.key, i.stamp])),
  });
};
const byKey = (result: ReturnType<typeof run>, key: string) =>
  result.items.find((i) => i.key === key)!;
const of = (ops: Op[], table: string) => ops.filter((op) => op.table === table);

describe("Neue Reise", () => {
  const result = run(nothing);

  it("hat Zeitraum und Name aus der Datei", () => {
    expect(result.newTrip).toMatchObject({
      name: "Beispielreise",
      start_date: "2031-05-01",
      end_date: "2031-05-02",
    });
  });

  it("wählt alles vor und legt Orte, Tage und Stopps an", () => {
    expect(result.items.every(preselected)).toBe(true);
    expect(of(result.ops, "places")).toHaveLength(3);
    expect(of(result.ops, "trip_days")).toHaveLength(2);
    const assign = of(result.ops, "trip_places").filter(
      (op) => op.action === "update",
    );
    expect(assign).toHaveLength(1);
    expect(assign[0].fields.position).toBe(1);
  });

  it("legt Orte und Verknüpfungen vor den Tagen an", () => {
    const tables = result.ops.map((op) => op.table);
    expect(tables.indexOf("trip_days")).toBeGreaterThan(
      tables.lastIndexOf("places"),
    );
  });

  it("gilt auch in der Vergangenheit als neu", () => {
    const old = run(nothing, { today: "2040-01-01" });
    expect(old.items.every(preselected)).toBe(true);
  });

  it("lässt einen abgewählten Ort auch in den Tagen weg", () => {
    const approved = Object.fromEntries(
      result.items
        .filter((i) => i.key !== "place:fall")
        .map((i) => [i.key, i.stamp]),
    );
    const without = run(nothing, { approved });
    expect(of(without.ops, "places")).toHaveLength(2);
    expect(
      of(without.ops, "trip_places").filter((o) => o.action === "update"),
    ).toHaveLength(0);
  });
});

describe("Bestehende Reise", () => {
  it("ändert Vorhandenes nicht ohne Zustimmung", () => {
    const result = into();
    expect(byKey(result, "day:2031-05-01:title")).toMatchObject({
      kind: "change",
      before: "Anreise",
      after: "Erste Etappe",
    });
    expect(byKey(result, "day:2031-05-01:stops").kind).toBe("change");
    expect(byKey(result, "place:see:research").kind).toBe("change");
    const touched = result.ops.filter((op) => op.action === "update");
    // Nur das leere Land wird ergänzt.
    expect(touched.find((op) => op.record_id === "see")!.fields).toEqual({
      country_code: "XX",
    });
    expect(touched.filter((op) => op.record_id === "l-alt")).toHaveLength(0);
    const day = touched.find((op) => op.record_id === "d1")!;
    expect(day.fields).not.toHaveProperty("title");
    // Leere Felder sind neu und vorausgewählt.
    expect(day.fields).toHaveProperty("end_place_id", "see");
    expect(day.base_version).toBe(3);
  });

  it("ersetzt mit Zustimmung Stopps und Recherche-Quellen", () => {
    const { ops } = all(existing());
    expect(ops.find((o) => o.record_id === "l-alt")!.fields).toEqual({
      trip_day_id: null,
      position: 0,
    });
    expect(ops.find((o) => o.record_id === "q-old")!.fields).toHaveProperty(
      "deleted_at",
    );
    expect(ops.find((o) => o.record_id === "q-osm")).toBeUndefined();
    expect(ops.find((o) => o.record_id === "see")!.fields).toMatchObject({
      verification_status: "verified",
    });
  });

  it.each<[string, Partial<Snapshot>, Partial<ImportOptions>]>([
    ["vergangener Tag", {}, { today: "2031-06-01" }],
    [
      "gefahrener Tag",
      { routes: [row("r", { kind: "actual", trip_day_id: "d1" })] },
      {},
    ],
    [
      "abgeschlossene Reise",
      { trips: [{ ...existing().trips[0], status: "completed" }] },
      {},
    ],
  ])("wählt nichts vor: %s", (_, snapshot, over) => {
    const result = into(existing(snapshot), over);
    const day = result.items.filter((i) => i.key.startsWith("day:2031-05-01"));
    expect(day.length).toBeGreaterThan(0);
    expect(day.filter(preselected)).toHaveLength(0);
    expect(result.ops.find((op) => op.record_id === "d1")).toBeUndefined();
  });

  it("kennzeichnet einen besuchten Ort", () => {
    const snapshot = existing();
    snapshot.trip_places[1].planning_status = "visited";
    expect(byKey(into(snapshot), "place:see:research").completed).toBe(true);
  });

  it("verschiebt einen Ort nur mit Zustimmung", () => {
    const snapshot = existing();
    // „Beispielwasserfall“ liegt schon an einem anderen Tag.
    snapshot.places.push(row("fall", { name: "Beispielwasserfall" }));
    snapshot.trip_days.push(row("d9", { trip_id: "t1", date: "2031-05-09" }));
    snapshot.trip_places.push(
      row("l-fall", {
        trip_id: "t1",
        place_id: "fall",
        trip_day_id: "d9",
        position: 1,
        planning_status: "saved",
      }),
    );
    const preview = into(snapshot);
    const stops = byKey(preview, "day:2031-05-01:stops");
    expect(byKey(preview, "move:fall").before).toBe("2031-05-09");
    const only = into(snapshot, { approved: { [stops.key]: stops.stamp } });
    expect(only.ops.find((o) => o.record_id === "l-fall")).toBeUndefined();
    expect(
      all(snapshot).ops.find((o) => o.record_id === "l-fall")!.fields,
    ).toMatchObject({ trip_day_id: "d1" });
  });

  it("lässt Tage weg, wenn die Verlängerung abgelehnt wird", () => {
    const later = { startDate: "2031-05-02" };
    const result = into(existing(), later);
    expect(byKey(result, "trip:period")).toMatchObject({
      kind: "change",
      after: "2031-05-01 bis 2031-05-03",
    });
    expect(of(result.ops, "trip_days")).toHaveLength(1);
    expect(result.problems.join()).toContain("2031-05-03");
    expect(of(all(existing(), later).ops, "trip_days")).toHaveLength(2);
  });

  it("bietet bei gleichem Stand nichts an", () => {
    const snapshot = existing();
    snapshot.trips[0].budget_plan = example.trip.budget_plan;
    const places = snapshot.places;
    places[1].research_summary = example.places[1].summary;
    places[1].country_code = "XX";
    places.push(row("start", { name: "Beispielstadt" }));
    places.push(row("fall", { name: "Beispielwasserfall" }));
    Object.assign(snapshot.trip_days[0], {
      title: "Erste Etappe",
      start_place_id: "start",
      end_place_id: "see",
      overnight_place_id: "see",
      avoid_ferries: true,
    });
    snapshot.trip_days.push(
      row("d2", {
        trip_id: "t1",
        date: "2031-05-02",
        title: "Ruhetag",
        overnight_place_id: "see",
      }),
    );
    snapshot.trip_places = [
      ...snapshot.trip_places.map((l) => ({ ...l, trip_day_id: null })),
      row("l-start", { trip_id: "t1", place_id: "start" }),
      row("l-fall", {
        trip_id: "t1",
        place_id: "fall",
        trip_day_id: "d1",
        position: 1,
      }),
    ];
    const result = into(snapshot);
    expect(result.items).toEqual([]);
    expect(result.ops).toEqual([]);
  });

  it("lehnt eine veraltete Zustimmung ab", () => {
    const stale = into(existing()).items.find(
      (i) => i.key === "day:2031-05-01:title",
    )!;
    const changed = existing();
    changed.trip_days[0].title = "Inzwischen anders";
    expect(() =>
      into(changed, { approved: { [stale.key]: stale.stamp } }),
    ).toThrow(StaleError);
  });

  it("überschreibt eine gewählte Routenart nicht von selbst", () => {
    const snapshot = existing();
    Object.assign(snapshot.trip_days[0], {
      title: null,
      route_profile: "scenic",
    });
    snapshot.trip_places[0].trip_day_id = null;
    const item = byKey(into(snapshot), "day:2031-05-01:route");
    expect(item.kind).toBe("change");
  });

  const fall = (status: string) => {
    const snapshot = existing();
    snapshot.places.push(row("fall", { name: "Beispielwasserfall" }));
    snapshot.trip_places.push(
      row("l-fall", {
        trip_id: "t1",
        place_id: "fall",
        trip_day_id: null,
        planning_status: status,
      }),
    );
    return snapshot;
  };

  it("fragt vor dem Einplanen eines besuchten Ortes ohne Tag", () => {
    const result = into(fall("visited"));
    expect(byKey(result, "move:fall").completed).toBe(true);
    expect(byKey(result, "day:2031-05-01:stops").completed).toBe(true);
    expect(result.ops.find((o) => o.record_id === "l-fall")).toBeUndefined();
  });

  it("plant einen verworfenen Ort nur auf Wunsch wieder ein", () => {
    const preview = into(fall("discarded"));
    expect(preselected(byKey(preview, "revive:fall"))).toBe(false);
    expect(preview.problems.join()).toContain("nicht mehr relevant");
    expect(
      all(fall("discarded")).ops.find((o) => o.record_id === "l-fall")!.fields,
    ).toMatchObject({ planning_status: "planned", trip_day_id: "d1" });
  });

  it("legt gleichnamige Orte ohne Lage nicht zusammen", () => {
    const file = structuredClone(example);
    file.places.push({ ...file.places[2], ref: "fall2" });
    const result = run(nothing, {}, file);
    expect(of(result.ops, "places")).toHaveLength(4);
  });

  const withBudget = {
    ...example,
    trip: { ...example.trip, budget_plan: { fuel: 200, food: 150 } },
  };

  it("füllt das Budget einer neuen Reise vor", () => {
    const result = run(nothing, {}, withBudget);
    expect(preselected(byKey(result, "trip:budget_plan"))).toBe(true);
    expect(byKey(result, "trip:budget_plan").after).toContain("350 €");
    expect(of(result.ops, "trips")[0].fields.budget_plan).toEqual({
      fuel: 200,
      food: 150,
    });
  });

  it.each<[string, Record<string, unknown>]>([
    ["vorhandener Plan", { budget_plan: { fuel: 90, camping: 50 } }],
    ["vorhandenes Gesamtbudget", { budget: 800 }],
  ])("ändert das Budget nicht von selbst: %s", (_, fields) => {
    const snapshot = existing();
    Object.assign(snapshot.trips[0], fields);
    const result = run(snapshot, { tripId: "t1" }, withBudget);
    expect(byKey(result, "trip:budget_plan").kind).toBe("change");
    expect(of(result.ops, "trips")).toHaveLength(0);
  });

  it("behält Kategorien, die die Datei nicht nennt", () => {
    const snapshot = existing();
    snapshot.trips[0].budget_plan = { camping: 50 };
    const preview = run(snapshot, { tripId: "t1" }, withBudget);
    const item = byKey(preview, "trip:budget_plan");
    const approved = { [item.key]: item.stamp };
    const result = run(snapshot, { tripId: "t1", approved }, withBudget);
    expect(of(result.ops, "trips")[0].fields.budget_plan).toEqual({
      camping: 50,
      fuel: 200,
      food: 150,
    });
  });
});

describe("Freistehplätze", () => {
  const wild: PlanFile = {
    ...example,
    places: example.places.map((p) =>
      p.ref === "see" ? { ...p, wild_spot: true } : p,
    ),
  };
  const seeOf = (ops: Op[]) =>
    of(ops, "places").filter((op) => op.fields.wild_spot !== undefined);

  it("kennzeichnet nur den genannten neuen Ort", () => {
    const marked = seeOf(run(nothing, {}, wild).ops);
    expect(marked).toHaveLength(1);
    expect(marked[0].fields).toMatchObject({ wild_spot: true });
  });

  it("ergänzt die Kennzeichnung bei einem vorhandenen Ort", () => {
    const result = run(existing(), { tripId: "t1" }, wild);
    expect(byKey(result, "place:see:wild_spot")).toMatchObject({
      kind: "new",
      after: "ja",
    });
    expect(seeOf(result.ops)[0].record_id).toBe("see");
  });
});

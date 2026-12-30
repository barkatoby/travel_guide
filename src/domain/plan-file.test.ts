import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlanFile } from "./plan-file";

const example = readFileSync("tests/fixtures/plan-example.json", "utf8");
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const changed = (change: (file: Json) => void) => {
  const file = JSON.parse(example);
  change(file);
  return JSON.stringify(file);
};

describe("Reiseplan-Datei", () => {
  it("liest das Beispiel", () => {
    const file = parsePlanFile(example);
    expect(file.days).toHaveLength(2);
    expect(file.places[0]).toMatchObject({ location: null, sources: [] });
  });

  it.each([
    ["kein JSON", "{", "keine lesbare"],
    ["fremdes Format", '{"format":"x","version":1}', "nicht das Format"],
    ["zu groß", " ".repeat(1_000_001), "größer als 1 MB"],
  ])("lehnt ab: %s", (_, content, message) => {
    expect(() => parsePlanFile(content)).toThrow(message);
  });

  it.each<[string, (f: Json) => void, string]>([
    ["unbekannte ref", (f) => (f.days[0].end = "nix"), "unbekannte ref"],
    ["doppelte ref", (f) => (f.places[2].ref = "see"), "ist doppelt"],
    [
      "Stopp an zwei Tagen",
      (f) => (f.days[1].stops = ["fall"]),
      "erlaubt ist ein Mal",
    ],
    [
      "unbekannte Budgetkategorie",
      (f) => (f.trip.budget_plan = { taxi: 1 }),
      "trip.budget_plan",
    ],
    [
      "Koordinate ohne Quelle",
      (f) => delete f.places[1].location.source_url,
      "places.1.location.source_url",
    ],
    [
      "Einschätzung ohne Quelle",
      (f) => (f.places[1].sources = []),
      "places.1.summary",
    ],
  ])("lehnt ab: %s", (_, change, message) => {
    expect(() => parsePlanFile(changed(change))).toThrow(message);
  });

  it("zählt den Start vom Vortag zu den Stationen", () => {
    const stops = Array.from({ length: 20 }, (_, i) => `s${i}`);
    const content = changed((f) => {
      f.places.push(...stops.map((ref) => ({ ref, name: ref })));
      f.days[1] = { stops };
    });
    expect(() => parsePlanFile(content)).toThrow("21 Stationen");
  });
});

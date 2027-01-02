import { describe, expect, it } from "vitest";
import { parseResearchFile } from "./research-file";

const entry = {
  id: null,
  name: "Beispielort",
  category: "camping",
  location: { lat: 0, lon: 0, source_url: "https://example.org/karte" },
  country_code: "NO",
  summary: "In eigenen Worten.",
  researched_at: "2027-01-15",
  sources: [
    {
      url: "https://example.org/bericht",
      publisher: "Beispielblog",
      retrieved_at: "2027-01-15",
      official: false,
    },
  ],
};
const file = (places: unknown[], extra = {}) =>
  JSON.stringify({
    format: "travel-guide-research",
    version: 1,
    places,
    ...extra,
  });

describe("Recherche-Datei lesen", () => {
  it("liest das Beispiel und ignoriert Zusatzfelder", () => {
    const { entries, invalid } = parseResearchFile(
      file([{ ...entry, legal: { status: "unknown" } }]),
    );
    expect(invalid).toEqual([]);
    expect(entries).toEqual([entry]);
  });

  it.each([
    ["kein JSON", "kein json", "keine lesbare JSON-Datei"],
    ["ein anderes Format", '{"format":"x","version":1,"places":[]}', "Format"],
    ["eine neuere Version", file([], { version: 2 }), "Format"],
    ["zu viele Orte", file(Array(201).fill(entry)), "200"],
    ["zu große Datei", file([], { pad: "x".repeat(1_100_000) }), "1 MB"],
  ])("lehnt %s ab", (_, text, message) => {
    expect(() => parseResearchFile(text)).toThrow(message);
  });

  it.each([
    ["ohne Quelle", { sources: [] }],
    ["mit zu langem Text", { summary: "x".repeat(1501) }],
    [
      "mit Skript-Adresse",
      { sources: [{ ...entry.sources[0], url: "javascript:x" }] },
    ],
    ["mit unmöglicher Lage", { location: { ...entry.location, lat: 91 } }],
  ])("überspringt nur den Eintrag %s", (_, change) => {
    const { entries, invalid } = parseResearchFile(
      file([entry, { ...entry, name: "Falsch", ...change }]),
    );
    expect(entries).toHaveLength(1);
    expect(invalid).toEqual([{ name: "Falsch", reason: expect.any(String) }]);
  });
});

describe("Zeichen und Daten, die die Datenbank ablehnt", () => {
  const source = entry.sources[0];
  it.each([
    ["NUL im Text", { summary: "a\u0000b" }],
    ["halbem Zeichen im Namen", { name: "a\ud83d" }],
    ["NUL im Herausgeber", { sources: [{ ...source, publisher: "\u0000" }] }],
    [
      "halbem Zeichen in der Adresse",
      { sources: [{ ...source, url: "https://a/\udc00" }] },
    ],
    ["Jahr 0", { researched_at: "0000-01-01" }],
    [
      "Jahr 0 beim Abruf",
      { sources: [{ ...source, retrieved_at: "0000-01-01" }] },
    ],
  ])("überspringt Einträge mit %s", (_, change) => {
    const { entries, invalid } = parseResearchFile(
      file([{ ...entry, ...change }]),
    );
    expect(entries).toEqual([]);
    expect(invalid).toHaveLength(1);
  });
});

describe("Freistehplatz in der Recherche-Datei", () => {
  it("behält die Kennzeichnung", () => {
    const { entries } = parseResearchFile(
      file([{ ...entry, wild_spot: true }]),
    );
    expect(entries[0].wild_spot).toBe(true);
  });
});

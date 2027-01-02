import { describe, expect, it } from "vitest";
import {
  CATEGORIES,
  categoryOf,
  dedupeSights,
  distanceToPath,
  filterSights,
  kindFor,
  ratingOf,
  searchCircles,
  sightList,
  type FoundSight,
} from "./sights";

const line = [
  { lat: 60, lng: 6 },
  { lat: 60, lng: 7 },
];

const found = (over: Partial<FoundSight> = {}): FoundSight => ({
  name: "Låtefossen",
  kind: "waterfall",
  coordinates: { lat: 60.01, lng: 6.5 },
  address: "",
  countryCode: "NO",
  website: "",
  openingHours: null,
  sourceUrl: "https://www.openstreetmap.org/node/1",
  wikidata: "Q37387",
  wikipedia: "no:Låtefossen",
  ...over,
});

describe("Freistehplätze", () => {
  it("sind eine eigene Art, egal welche Kategorie der Ort hat", () => {
    expect(kindFor(null, "camping", true)).toBe("wild");
    expect(kindFor("hiking", "nature", true)).toBe("wild");
    expect(kindFor(null, "camping", false)).toBeNull();
    expect(categoryOf("wild")).toBe("wild");
    expect(CATEGORIES.wild).toBe("Freistehen");
  });
});

describe("distanceToPath", () => {
  it("misst zur Strecke, nicht nur zu ihren Punkten", () => {
    const { distanceM, nearest } = distanceToPath(
      { lat: 60.01, lng: 6.5 },
      line,
    )!;
    expect(distanceM).toBeGreaterThan(1080);
    expect(distanceM).toBeLessThan(1140);
    expect(nearest.lng).toBeCloseTo(6.5, 3);
  });

  it("nimmt am Ende der Strecke den Endpunkt", () => {
    const { nearest } = distanceToPath({ lat: 60, lng: 8 }, line)!;
    expect(nearest).toEqual({ lat: 60, lng: 7 });
  });

  it("kennt ohne Strecke keinen Abstand", () => {
    expect(distanceToPath(line[0], [])).toBeNull();
    expect(distanceToPath(line[0], [line[0]])!.distanceM).toBe(0);
  });
});

describe("searchCircles", () => {
  it("deckt eine kurze Strecke lückenlos ab", () => {
    const { centers, radiusM } = searchCircles(line);
    expect(radiusM).toBe(10_000);
    expect(centers.length).toBeGreaterThanOrEqual(4);
    expect(centers[0]).toEqual(line[0]);
    expect(centers.at(-1)).toEqual(line[1]);
  });

  it("bleibt bei langen Strecken unter der Höchstzahl", () => {
    const { centers, radiusM } = searchCircles([
      { lat: 40, lng: 6 },
      { lat: 55, lng: 6 },
    ]);
    expect(centers.length).toBeLessThanOrEqual(30);
    expect(radiusM).toBeGreaterThan(10_000);
  });

  it("sucht um einen einzelnen Punkt", () => {
    expect(searchCircles([line[0]]).centers).toEqual([line[0]]);
  });
});

describe("dedupeSights", () => {
  it("führt denselben Eintrag zusammen", () => {
    const result = dedupeSights([
      found(),
      found({
        name: "Låtefoss",
        sourceUrl: "https://www.openstreetmap.org/node/2",
      }),
      found({ name: "Anderes", wikidata: null, sourceUrl: null }),
    ]);
    expect(result.map((s) => s.name)).toEqual(["Låtefossen", "Anderes"]);
  });
});

describe("sightList und filterSights", () => {
  const saved = {
    id: "p1",
    placeId: "p1",
    name: "Låtefossen",
    kind: "nature" as const,
    coordinates: { lat: 60.01, lng: 6.5 },
    sourceUrls: ["https://www.openstreetmap.org/node/1"],
    dayId: null,
    rating: null,
  };
  const far = found({
    name: "Fern",
    coordinates: { lat: 60.5, lng: 6.5 },
    wikidata: "Q1",
    sourceUrl: null,
  });
  const unknown = found({
    name: "Unbekannt",
    kind: "sight",
    wikidata: null,
    wikipedia: null,
    sourceUrl: null,
  });
  const names = (
    list: ReturnType<typeof sightList>,
    filter: Parameters<typeof filterSights>[1] = {},
  ) => filterSights(list, filter).map((s) => s.name);

  it("zeigt Gespeichertes einmal und übernimmt die Einträge des Fundes", () => {
    const list = sightList([saved], [found()], line);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      placeId: "p1",
      wikidata: "Q37387",
      kind: "waterfall",
    });
  });

  it("liest den Wikidata-Eintrag aus den Quellen", () => {
    const [entry] = sightList(
      [{ ...saved, sourceUrls: ["https://www.wikidata.org/wiki/Q5"] }],
      [],
      line,
    );
    expect(entry.wikidata).toBe("Q5");
  });

  it("filtert nach Kategorie, Sternen, Abstand und Kleinkram", () => {
    const kayak = {
      ...saved,
      id: "p2",
      placeId: "p2",
      name: "Paddeln",
      kind: "kayak" as const,
      sourceUrls: [],
      rating: { stars: 4, own: false },
    };
    const list = sightList([kayak], [found(), far, unknown], line);
    expect(names(list, { category: "water" })).toEqual(["Paddeln"]);
    expect(names(list, { minStars: 4 })).toEqual(["Paddeln"]);
    expect(names(list, { minStars: 5 })).toEqual([]);
    expect(names(list, { withinM: 3000, notableOnly: true })).toEqual([
      "Paddeln",
      "Låtefossen",
    ]);
  });

  it("stellt gute Bewertungen vor kurze Wege", () => {
    const list = sightList(
      [{ ...saved, name: "Bewertet", rating: { stars: 3, own: true } }],
      [far],
      line,
    );
    expect(names(list)).toEqual(["Bewertet", "Fern"]);
  });

  it("behält Einträge ohne Lage beim Abstandsfilter", () => {
    const list = sightList(
      [{ ...saved, coordinates: null, placeId: null }],
      [],
      line,
    );
    expect(names(list, { withinM: 10 })).toEqual(["Låtefossen"]);
  });
});

describe("Art und Sterne", () => {
  it("ordnet Aktivitäten und Orte ein", () => {
    expect(kindFor("rafting", "activity")).toBe("rafting");
    expect(categoryOf("rafting")).toBe("water");
    expect(kindFor("nature", "activity")).toBe("wildlife");
    expect(kindFor(null, "nature")).toBe("nature");
    expect(kindFor(null, "activity")).toBe("activity");
    expect(kindFor(null, "camping")).toBeNull();
  });

  it("zieht eigene Sterne der Einschätzung vor", () => {
    expect(ratingOf(2, 5)).toEqual({ stars: 2, own: true });
    expect(ratingOf(null, 5)).toEqual({ stars: 5, own: false });
    expect(ratingOf(null, null)).toBeNull();
  });
});

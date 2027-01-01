import { describe, expect, it } from "vitest";
import {
  dedupeSights,
  distanceToPath,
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

describe("sightList", () => {
  const saved = {
    id: "p1",
    name: "Låtefossen",
    kind: "nature" as const,
    coordinates: { lat: 60.01, lng: 6.5 },
    sourceUrls: ["https://www.openstreetmap.org/node/1"],
    dayId: null,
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

  it("zeigt Gespeichertes einmal und übernimmt die Einträge des Fundes", () => {
    const list = sightList([saved], [found()], line, {});
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      placeId: "p1",
      wikidata: "Q37387",
      kind: "waterfall",
    });
  });

  it("liest den Wikidata-Eintrag aus den Quellen", () => {
    const list = sightList(
      [{ ...saved, sourceUrls: ["https://www.wikidata.org/wiki/Q5"] }],
      [],
      line,
      {},
    );
    expect(list[0].wikidata).toBe("Q5");
  });

  it("filtert Funde, nie Gespeichertes", () => {
    const names = (filter: Parameters<typeof sightList>[3]) =>
      sightList([], [found(), far, unknown], line, filter).map((s) => s.name);
    expect(names({ notableOnly: true, withinM: 3000 })).toEqual(["Låtefossen"]);
    expect(names({ kind: "viewpoint" })).toEqual([]);
    expect(
      sightList([saved], [], line, { withinM: 10, kind: "viewpoint" }),
    ).toHaveLength(1);
  });

  it("behält Wasserfälle ohne Eintrag", () => {
    const fall = found({ wikidata: null, wikipedia: null });
    expect(sightList([], [fall], line, { notableOnly: true })).toHaveLength(1);
  });

  it("sortiert nach Abstand", () => {
    const list = sightList([], [far, found()], line, {});
    expect(list.map((s) => s.name)).toEqual(["Låtefossen", "Fern"]);
  });
});

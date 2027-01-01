import { describe, expect, it, vi } from "vitest";
import { sightsAlong } from "./geoapify-sights";

const feature = (
  name: string,
  id: number,
  categories: string[],
  extra: Record<string, unknown> = {},
  raw: Record<string, unknown> = {},
) => ({
  properties: {
    name,
    lat: 60,
    lon: 6 + id / 10,
    categories,
    formatted: name,
    country_code: "no",
    datasource: { raw: { osm_type: "n", osm_id: id, ...raw } },
    ...extra,
  },
});

const answer = (features: unknown[]) =>
  vi.fn(async () => Response.json({ features }));

const path = [{ lat: 60, lng: 6 }];

describe("sightsAlong", () => {
  it("liest Art, Quelle und Einträge", async () => {
    const fetcher = answer([
      feature(
        "Låtefossen",
        1,
        ["natural.water.whitewater", "tourism.attraction"],
        {
          wiki_and_media: { wikidata: "Q37387", wikipedia: "no:Låtefossen" },
        },
        { waterway: "waterfall" },
      ),
      feature("Blick", 2, ["tourism.attraction.viewpoint"]),
      feature("Gletscher", 3, ["natural.mountain.glacier"]),
      feature("Denkmal", 4, ["tourism.sights.memorial"]),
    ]);
    const { hits, failed } = await sightsAlong(path, "k", fetcher);
    expect(failed).toBe(0);
    expect(hits.map((h) => h.kind)).toEqual([
      "waterfall",
      "viewpoint",
      "nature",
      "sight",
    ]);
    expect(hits[0]).toMatchObject({
      wikidata: "Q37387",
      wikipedia: "no:Låtefossen",
      sourceUrl: "https://www.openstreetmap.org/node/1",
      countryCode: "NO",
    });
  });

  it("lässt Stromschnellen, Namenloses und falsche Kennungen weg", async () => {
    const fetcher = answer([
      feature("Schnelle", 1, ["natural.water.whitewater"]),
      feature("", 2, ["tourism.sights"]),
      feature("Ding", 3, ["tourism.sights"], {
        wiki_and_media: { wikidata: "../x", wikipedia: "kaputt" },
      }),
    ]);
    const { hits } = await sightsAlong(path, "k", fetcher);
    expect(hits.map((h) => h.name)).toEqual(["Ding"]);
    expect(hits[0]).toMatchObject({ wikidata: null, wikipedia: null });
  });

  it("zeigt Teilergebnisse, wenn einzelne Anfragen scheitern", async () => {
    let call = 0;
    const fetcher = vi.fn(async () =>
      call++ === 0
        ? new Response("", { status: 500 })
        : Response.json({
            features: [feature("Ding", 1, ["tourism.sights"])],
          }),
    );
    const long = [
      { lat: 60, lng: 6 },
      { lat: 60, lng: 6.5 },
    ];
    const result = await sightsAlong(long, "k", fetcher, 0);
    expect(result.failed).toBe(1);
    expect(result.hits).toHaveLength(1);
  });

  it("meldet Ausfall, Limit und fehlenden Schlüssel", async () => {
    await expect(sightsAlong(path, undefined)).rejects.toMatchObject({
      status: 503,
    });
    await expect(
      sightsAlong(
        path,
        "k",
        vi.fn(async () => new Response("", { status: 429 })),
      ),
    ).rejects.toMatchObject({ status: 429 });
  });
});

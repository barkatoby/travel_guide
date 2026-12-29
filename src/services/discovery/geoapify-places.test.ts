import { describe, expect, it, vi } from "vitest";
import { searchNearby } from "./geoapify-places";

const center = { lat: 50, lng: 10 };
const query = { kind: "camping", center, radiusKm: 5 } as const;
const feature = (props: Record<string, unknown>, raw = {}) => ({
  properties: { lat: 50, lon: 10, ...props, datasource: { raw } },
});
const answer = (features: unknown[], status = 200) =>
  vi.fn(async () =>
    Response.json({ features }, { status }),
  ) as unknown as typeof fetch;

describe("Orte in der Nähe", () => {
  it("fragt Kategorie, Umkreis und 61 Treffer ab", async () => {
    const fetcher = answer([]);
    await searchNearby(query, "k", fetcher);
    const url = String(vi.mocked(fetcher).mock.calls[0][0]);
    expect(url).toContain(
      "categories=camping.camp_site%2Ccamping.caravan_site",
    );
    expect(url).toContain("filter=circle%3A10%2C50%2C5000");
    expect(url).toContain("limit=61");
  });

  it("formt Treffer um und lässt namenlose weg", async () => {
    const { hits, truncated } = await searchNearby(
      query,
      "k",
      answer([
        feature({}),
        feature(
          { name: "Platz", website: "example.org" },
          { osm_type: "w", osm_id: 5 },
        ),
      ]),
    );
    expect(truncated).toBe(false);
    expect(hits).toEqual([
      {
        name: "Platz",
        coordinates: center,
        address: "",
        countryCode: null,
        website: "",
        openingHours: null,
        sourceUrl: "https://www.openstreetmap.org/way/5",
        distanceM: 0,
      },
    ]);
  });

  it("übernimmt Adresse, Land, Website und Öffnungszeiten", async () => {
    const { hits } = await searchNearby(
      query,
      "k",
      answer([
        feature(
          {
            name: "A",
            formatted: "Weg 1",
            country_code: "no",
            website: "https://a.example",
          },
          { osm_type: "n", osm_id: 1, opening_hours: "24/7" },
        ),
      ]),
    );
    expect(hits[0]).toMatchObject({
      address: "Weg 1",
      countryCode: "NO",
      website: "https://a.example",
      openingHours: "24/7",
      sourceUrl: "https://www.openstreetmap.org/node/1",
    });
  });

  it("gibt keine Zeichen weiter, die den Abgleich blockieren", async () => {
    const { hits } = await searchNearby(
      query,
      "k",
      answer([feature({ name: `${"x".repeat(299)}😀\u0000` })]),
    );
    expect(hits[0].name.isWellFormed()).toBe(true);
    expect(hits[0].name).not.toContain("\u0000");
  });

  it("behält bei Wasserfällen nur Wasserfälle", async () => {
    const { hits } = await searchNearby(
      { ...query, kind: "waterfall" },
      "k",
      answer([
        feature({ name: "Schnelle" }, { waterway: "rapids" }),
        feature({ name: "Fall" }, { waterway: "waterfall" }),
      ]),
    );
    expect(hits.map((h) => h.name)).toEqual(["Fall"]);
  });

  it("kürzt auf 60 Treffer, nächste zuerst", async () => {
    const many = Array.from({ length: 61 }, (_, i) =>
      feature({ name: `O${i}`, lat: 50 + (61 - i) / 1000 }),
    );
    const { hits, truncated } = await searchNearby(query, "k", answer(many));
    expect(truncated).toBe(true);
    expect(hits).toHaveLength(60);
    expect(hits[0].distanceM).toBeLessThan(hits[59].distanceM);
  });

  it("meldet fehlenden Schlüssel, Ausfall und Limit", async () => {
    await expect(searchNearby(query, undefined)).rejects.toMatchObject({
      status: 503,
    });
    const down = vi.fn(async () => {
      throw new Error("apiKey=geheim");
    });
    await expect(searchNearby(query, "k", down)).rejects.toMatchObject({
      status: 503,
    });
    await expect(
      searchNearby(query, "k", answer([], 429)),
    ).rejects.toMatchObject({ status: 429 });
  });
});

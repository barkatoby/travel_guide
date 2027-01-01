import { describe, expect, it, vi } from "vitest";
import { searchAddress } from "./geoapify";
import {
  calculateRoute,
  calculateSeaRoute,
  chunks,
  valhallaBody,
} from "./valhalla";

const points = [
  { lat: 38.5, lng: -120.2 },
  { lat: 40.7, lng: -120.95 },
];
const request = { points, avoidFerries: false };
const answer = (body: unknown, status = 200) =>
  vi.fn(async () => Response.json(body, { status })) as unknown as typeof fetch;

describe("Routendienst", () => {
  it("schickt Maße und Fährenwahl mit", () => {
    const body = valhallaBody({
      points,
      avoidFerries: true,
      height: 2.85,
      width: 2,
      topSpeed: 80,
    });
    expect(body.costing_options.auto).toEqual({
      height: 2.85,
      width: 2,
      top_speed: 80,
      use_ferry: 0,
    });
  });

  it("liest Strecke, Zeit, Fähre und Verlauf", async () => {
    const trip = {
      summary: { length: 12.5, time: 900.4, has_ferry: true },
      legs: [{ shape: "_izlhA~rlgdF_{geC~ywl@" }],
    };
    const edges = [{ length: 2.5, unpaved: true }, { length: 10 }];
    // Kurze Etappe; nur bei ihr wird der Schotter ausgewertet.
    const short = { ...request, points: [points[0], points[0]] };
    await expect(
      calculateRoute(short, answer({ trip, edges })),
    ).resolves.toEqual({
      path: points,
      distanceM: 12_500,
      durationS: 900,
      hasFerry: true,
      unpavedM: 2500,
      info: { ferries: [] },
    });
  });

  it("wertet lange Etappen nicht aus, damit die Anfrage fertig wird", async () => {
    const trip = {
      summary: { length: 300, time: 9000 },
      legs: [{ shape: "_izlhA~rlgdF_{geC~ywl@" }],
    };
    const fetcher = answer({ trip });
    const result = await calculateRoute(request, fetcher);
    expect(result.unpavedM).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("merkt sich die Fähr-Abschnitte", async () => {
    const trip = {
      summary: { length: 12.5, time: 900, has_ferry: true },
      legs: [
        {
          shape: "_izlhA~rlgdF_{geC~ywl@",
          maneuvers: [
            { ferry: true, begin_shape_index: 0, end_shape_index: 1 },
          ],
        },
      ],
    };
    const result = await calculateRoute(request, answer({ trip, edges: [] }));
    expect(result.info).toEqual({ ferries: [[0, 1]] });
  });

  it("nimmt den Seeweg, wenn er fast ganz auf dem Wasser liegt", async () => {
    const leg = (from: number, to: number) => ({
      summary: { length: 1, time: 1, has_ferry: true },
      legs: [
        {
          shape: "_izlhA~rlgdF_{geC~ywl@",
          maneuvers: [
            { ferry: true, begin_shape_index: from, end_shape_index: to },
          ],
        },
      ],
    });
    await expect(
      calculateSeaRoute(request, answer({ trip: leg(0, 1) })),
    ).resolves.toMatchObject({ hasFerry: true, info: { ferries: [[0, 1]] } });
    await expect(
      calculateSeaRoute(request, answer({ trip: leg(0, 0) })),
    ).resolves.toMatchObject({ hasFerry: false, path: request.points });
  });

  it("wählt für Schotter die kürzeste Strecke", () => {
    const body = valhallaBody({ ...request, unpaved: true });
    expect(body.costing_options.auto).toEqual({ shortest: true });
  });

  it("teilt lange Strecken für die Auswertung", () => {
    const line = [0, 1, 2, 3, 4].map((lat) => ({ lat, lng: 0 }));
    const parts = chunks(line);
    expect(parts.map((part) => part.length)).toEqual([3, 3]);
    expect(parts[1][0]).toEqual(parts[0].at(-1));
  });

  it.each([
    [429, 429],
    [400, 422],
    [500, 503],
  ])(
    "macht aus %i den Status %i",
    async (from, to) => {
      await expect(
        calculateRoute(request, answer({}, from)),
      ).rejects.toMatchObject({ status: to });
    },
    10_000,
  );
});

describe("Adresssuche", () => {
  it("formt Treffer um", async () => {
    const results = [
      {
        lat: 1,
        lon: 2,
        address_line1: "Hauptstraße 1",
        formatted: "Hauptstraße 1, Ort",
        country_code: "de",
      },
    ];
    await expect(
      searchAddress("Haupt", "k", answer({ results })),
    ).resolves.toEqual([
      {
        name: "Hauptstraße 1",
        address: "Hauptstraße 1, Ort",
        coordinates: { lat: 1, lng: 2 },
        countryCode: "DE",
      },
    ]);
  });

  it("ist ohne Schlüssel nicht erreichbar", async () => {
    await expect(searchAddress("Haupt", undefined)).rejects.toMatchObject({
      status: 503,
    });
  });
});

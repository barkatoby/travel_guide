import { describe, expect, it, vi } from "vitest";
import { calculateProfileRoute, insertVia } from "./profile";

/** Polyline mit 6 Nachkommastellen. */
function encode(points: [number, number][]) {
  let out = "";
  const last = [0, 0];
  for (const point of points) {
    point.forEach((value, i) => {
      const scaled = Math.round(value * 1e6);
      let v = scaled - last[i];
      last[i] = scaled;
      v = v < 0 ? ~(v << 1) : v << 1;
      while (v >= 0x20) {
        out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
        v >>= 5;
      }
      out += String.fromCharCode(v + 63);
    });
  }
  return out;
}

const points = [
  { lat: 47, lng: 8 },
  { lat: 47, lng: 8.2 },
];

/** Routendienst, der je nach Tempolimit andere Zeiten nennt; keine Karten. */
const service = (async (url: string, init?: { body?: string }) => {
  if (url.includes("valhalla") && url.endsWith("/route")) {
    const body = JSON.parse(init!.body!);
    const capped = body.costing_options.auto.top_speed === 90;
    return Response.json({
      trip: {
        summary: { length: 100, time: capped ? 4200 : 3300 },
        legs: [
          {
            shape: encode(
              body.locations.map((p: { lat: number; lon: number }) => [
                p.lat,
                p.lon,
              ]),
            ),
          },
        ],
      },
    });
  }
  if (url.endsWith("trace_attributes")) return Response.json({ edges: [] });
  return new Response(null, { status: 503 });
}) as typeof fetch;

describe("calculateProfileRoute", () => {
  it("rechnet sparsam mit 90 km/h und nennt die Ersparnis", async () => {
    const result = await calculateProfileRoute(
      { points, avoidFerries: false, profile: "eco" },
      { fetcher: service },
    );
    expect(result.durationS).toBe(4200);
    expect(result.info).toMatchObject({ maxKmh: 90 });
    expect(result.info!.savedPercent).toBeGreaterThan(0);
  });

  it("liefert ohne Karten und Aussichtspunkte trotzdem eine Route", async () => {
    const result = await calculateProfileRoute(
      {
        points,
        avoidFerries: false,
        profile: "scenic",
        highlights: [{ name: "Turm", lat: 47.001, lng: 8.1 }],
      },
      { fetcher: service },
    );
    expect(result.path.length).toBeGreaterThan(1);
    expect(result.info).toMatchObject({
      unrated: true,
      highlights: ["Turm"],
    });
  }, 20_000);
});

describe("lange Etappen", () => {
  const far = [points[0], { lat: 52, lng: 8 }];

  it.each(["eco", "scenic"] as const)(
    "kommt beim Profil %s mit einer Anfrage aus",
    async (profile) => {
      const fetcher = vi.fn(service);
      const result = await calculateProfileRoute(
        { points: far, avoidFerries: true, profile },
        { fetcher },
      );
      expect(fetcher).toHaveBeenCalledTimes(1);
      expect(result.info).toMatchObject({ long: true });
      expect(result.unpavedM).toBeNull();
    },
  );
});

describe("Fähren vermeiden", () => {
  /** Nur die kürzeste Strecke nimmt trotz Verbot die Fähre. */
  const ferryOnShortest = (async (url: string, init?: { body?: string }) => {
    if (!url.endsWith("/route")) return service(url, init);
    const shortest = !!JSON.parse(init!.body!).costing_options.auto.shortest;
    return Response.json({
      trip: {
        summary: {
          length: shortest ? 10 : 100,
          time: shortest ? 600 : 3300,
          has_ferry: shortest,
        },
        legs: [{ shape: encode(points.map((p) => [p.lat, p.lng])) }],
      },
    });
  }) as typeof fetch;

  it.each(["eco", "scenic"] as const)(
    "gilt auch beim Profil %s",
    async (profile) => {
      const result = await calculateProfileRoute(
        { points, avoidFerries: true, profile },
        { fetcher: ferryOnShortest },
      );
      expect(result.hasFerry).toBe(false);
    },
    20_000,
  );
});

describe("insertVia", () => {
  it("fügt das Zwischenziel an der passenden Stelle ein", () => {
    const via = { lat: 47, lng: 8.3 };
    const route = [...points, { lat: 47, lng: 8.5 }];
    expect(insertVia(route, via)[2]).toBe(via);
  });
});

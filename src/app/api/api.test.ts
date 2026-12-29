import { beforeEach, describe, expect, it, vi } from "vitest";
import { withinLimit } from "@/services/routing/api";
import { GET } from "./geocode/route";
import { GET as searchPlaces } from "./places/search/route";
import { GET as getRates } from "./rates/route";
import { POST } from "./routes/calculate/route";

const getUser = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getUser } }),
}));

const points = [
  { lat: 38.5, lng: -120.2 },
  { lat: 40.7, lng: -120.95 },
];
const request = { points, avoidFerries: false };

const post = (body: unknown, token = "t") =>
  POST(
    new Request("http://app/api/routes/calculate", {
      method: "POST",
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:1");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "key");
  getUser.mockResolvedValue({ data: { user: { id: "u" } }, error: null });
});

describe("Route Handler", () => {
  it("verlangt eine gültige Sitzung", async () => {
    expect((await post(request, "")).status).toBe(401);
    getUser.mockResolvedValue({ data: { user: null }, error: new Error() });
    expect((await post(request)).status).toBe(401);
  });

  it("begrenzt die Anfragen je Konto", () => {
    expect(withinLimit("x", 2, 0)).toBe(true);
    expect(withinLimit("x", 2, 1)).toBe(true);
    expect(withinLimit("x", 2, 2)).toBe(false);
    expect(withinLimit("x", 2, 3_600_001)).toBe(true);
  });

  it("lehnt ungültige Eingaben ab", async () => {
    expect((await post({ points: [points[0]] })).status).toBe(400);
    const search = await GET(
      new Request("http://app/api/geocode?text=ab", {
        headers: { authorization: "Bearer t" },
      }),
    );
    expect(search.status).toBe(400);
  });

  it("prüft die Ortssuche", async () => {
    const search = (query: string, token = "t") =>
      searchPlaces(
        new Request(`http://app/api/places/search?${query}`, {
          headers: token ? { authorization: `Bearer ${token}` } : {},
        }),
      );
    const ok = "kind=camping&lat=50&lng=10&radius=5";
    expect((await search(ok, "")).status).toBe(401);
    for (const bad of [
      "kind=x&lat=50&lng=10&radius=5",
      "kind=camping&lat=91&lng=10&radius=5",
      "kind=camping&lat=50&lng=10&radius=7",
      "kind=camping&lng=10&radius=5",
    ]) {
      expect((await search(bad)).status).toBe(400);
    }
  });
});

describe("/api/rates", () => {
  const ask = (query: string, token = "t") =>
    getRates(
      new Request(`http://app/api/rates?${query}`, {
        headers: token ? { authorization: `Bearer ${token}` } : {},
      }),
    );

  it("verlangt Sitzung und gültige Währung", async () => {
    expect((await ask("currency=NOK", "")).status).toBe(401);
    expect((await ask("currency=NOKK")).status).toBe(400);
    expect((await ask("currency=NOK&date=morgen")).status).toBe(400);
  });

  it("fragt die Zentralbank nur nach Währung und Datum", async () => {
    const fetched = vi
      .fn()
      .mockResolvedValue(
        new Response("TIME_PERIOD,OBS_VALUE\n2026-01-05,10.0"),
      );
    vi.stubGlobal("fetch", fetched);
    const response = await ask("currency=NOK&date=2026-01-06");
    expect(await response.json()).toEqual({
      data: { rate: 0.1, date: "2026-01-05" },
    });
    expect(String(fetched.mock.calls[0][0])).toBe(
      "https://data-api.ecb.europa.eu/service/data/EXR/D.NOK.EUR.SP00.A?endPeriod=2026-01-06&lastNObservations=1&detail=dataonly&format=csvdata",
    );
    vi.unstubAllGlobals();
  });

  it("meldet unbekannte Währungen und Ausfälle", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 404 })),
    );
    expect((await ask("currency=XXA")).status).toBe(404);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 500 })),
    );
    expect((await ask("currency=NOK")).status).toBe(503);
    vi.unstubAllGlobals();
  });
});

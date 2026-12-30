import { describe, expect, it } from "vitest";
import { fuelEstimate, pickRoute, scenicScore } from "./route-profile";
import { dayDistances, routeKey } from "./routing";
import { alongPath, insideRings, samplePath } from "./scenery";

const none = {
  water: 0,
  forest: 0,
  unpaved: 0,
  viewpoints: 0,
  highlights: 0,
};

describe("fuelEstimate", () => {
  const km = 100_000;
  it("rechnet 90 km/h günstiger als 130 km/h und als Stadtverkehr", () => {
    const at = (kmh: number) => fuelEstimate(km, (km / kmh) * 3.6);
    expect(at(90)).toBeLessThan(at(130));
    expect(at(60)).toBeLessThan(at(20));
  });
  it("ist ohne Strecke null", () => expect(fuelEstimate(0, 0)).toBe(0));
});

describe("pickRoute", () => {
  const fast = { id: "fast", durationS: 1000, v: 0 };
  it("wählt die beste ohne extremen Umweg", () => {
    const near = { id: "near", durationS: 1300, v: 1 };
    const far = { id: "far", durationS: 1301, v: 9 };
    expect(pickRoute([fast, near, far], (c) => c.v).id).toBe("near");
  });
  it("bleibt bei Gleichstand bei der schnellsten", () => {
    const same = { id: "same", durationS: 900, v: 0 };
    expect(pickRoute([fast, same], (c) => c.v).id).toBe("fast");
  });
});

describe("scenicScore", () => {
  it("zählt Wasser, Wald und Highlights", () => {
    for (const key of Object.keys(none)) {
      expect(scenicScore({ ...none, [key]: 1 })).toBeGreaterThan(0);
    }
  });
});

describe("Geometrie", () => {
  const path = [
    { lat: 47, lng: 8 },
    { lat: 47, lng: 8.1 },
  ];
  it("verteilt Punkte entlang der Strecke", () => {
    const samples = samplePath(path, 1000);
    expect(samples.length).toBeGreaterThanOrEqual(8);
    expect(samples.at(-1)).toEqual(path[1]);
  });
  it("findet Orte am Weg", () => {
    const near = { lat: 47.002, lng: 8.05 };
    const far = { lat: 47.1, lng: 8.05 };
    expect(alongPath([near, far], path, 1000)).toEqual([near]);
  });
  it("achtet Löcher in Flächen", () => {
    const square = (from: number, to: number) => [
      { x: from, y: from },
      { x: to, y: from },
      { x: to, y: to },
      { x: from, y: to },
    ];
    const rings = [square(0, 10), square(4, 6)];
    expect(insideRings({ x: 2, y: 2 }, rings)).toBe(true);
    expect(insideRings({ x: 5, y: 5 }, rings)).toBe(false);
  });
});

describe("Profil in dayDistances", () => {
  const day = {
    id: "0f1e2d3c-0000-4000-8000-000000000001",
    date: "2031-05-02",
    start_place_id: "a",
    end_place_id: "b",
    overnight_place_id: null,
    use_unpaved: true,
  };
  const coordinates = new Map([
    ["a", { lat: 47, lng: 8 }],
    ["b", { lat: 47, lng: 8.4 }],
  ]);
  const highlights = [
    { name: "Nah", lat: 47.05, lng: 8.2 },
    { name: "Fern", lat: 48, lng: 8.2 },
  ];
  const run = (own: string | null, trip: "fast" | "scenic") =>
    dayDistances(
      [{ ...day, route_profile: own }],
      [],
      coordinates,
      [],
      null,
      trip,
      highlights,
    )[0];

  it("folgt der Reise, bis der Tag selbst wählt", () => {
    expect(run(null, "scenic").profile).toBe("scenic");
    expect(run("eco", "scenic").profile).toBe("eco");
  });
  it("nimmt nur nahe Highlights und ersetzt die Schotter-Wahl", () => {
    const scenic = run(null, "scenic");
    expect(scenic.options.highlights?.map((h) => h.name)).toEqual(["Nah"]);
    expect(scenic.options.unpaved).toBe(false);
    expect(scenic.alternativeKey).toBeNull();
  });
  it("lässt Schlüssel schneller Routen unverändert", () => {
    const points = [...coordinates.values()];
    const base = { avoidFerries: false, unpaved: false, vehicle: null };
    expect(routeKey(points, { ...base, profile: "fast" })).toBe(
      routeKey(points, base),
    );
    expect(routeKey(points, { ...base, profile: "eco" })).not.toBe(
      routeKey(points, base),
    );
  });
});

import { describe, expect, it } from "vitest";
import {
  areaTiles,
  regionTiles,
  routeTiles,
  shouldPrompt,
  tileKey,
  tileOfKey,
  tilesAround,
  tripLegs,
  type Station,
} from "./offline-maps";

const at = (id: string, lat: number, lng: number): Station => ({
  id,
  name: id,
  coordinates: { lat, lng },
});
const only = (radiusKm: number, zoom: number) => ({
  radiusKm,
  minZoom: zoom,
  maxZoom: zoom,
});
const tiles = (set: Set<number>) => [...set].map(tileOfKey);

describe("Kacheln um einen Weg", () => {
  it("kodiert Kacheln verlustfrei", () => {
    expect(tileOfKey(tileKey(14, 16383, 9000))).toEqual([14, 16383, 9000]);
  });

  it("nimmt die eigene Kachel und die im Umkreis, sonst nichts", () => {
    // Am Äquator ist eine Kachel in Zoom 10 rund 39 km breit.
    const set = tilesAround([{ lat: 0.1, lng: 0.1 }], only(10, 10));
    expect(set.has(tileKey(10, 512, 511))).toBe(true);
    expect(set.size).toBeLessThanOrEqual(4);
    const wide = tilesAround([{ lat: 0.1, lng: 0.1 }], only(100, 10));
    expect(wide.has(tileKey(10, 514, 511))).toBe(true);
    expect(wide.has(tileKey(10, 516, 511))).toBe(false);
  });

  it("schließt Zwischenräume zwischen weit entfernten Punkten", () => {
    const set = tilesAround(
      [
        { lat: 0, lng: 0 },
        { lat: 0, lng: 5 },
      ],
      only(10, 10),
    );
    for (let x = 512; x <= 519; x++) {
      expect(set.has(tileKey(10, x, 511)) || set.has(tileKey(10, x, 512))).toBe(
        true,
      );
    }
  });

  it("läuft über die Datumsgrenze den kurzen Weg", () => {
    const set = tilesAround(
      [
        { lat: 0, lng: 179.8 },
        { lat: 0, lng: -179.8 },
      ],
      only(10, 8),
    );
    const columns = new Set(tiles(set).map(([, x]) => x));
    expect([...columns].sort((a, b) => a - b)).toEqual([0, 255]);
  });

  it("liefert auch in hohen Breiten gültige Kacheln", () => {
    for (const [z, x, y] of tiles(
      tilesAround([{ lat: 84.9, lng: -179.9 }], only(100, 6)),
    )) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(2 ** z);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(2 ** z);
    }
  });

  it("nimmt ohne Route grob Zoom 0 bis 10 und fein bis 14", () => {
    const zooms = tiles(areaTiles({ lat: 10, lng: 10 })).map(([z]) => z);
    expect(Math.min(...zooms)).toBe(0);
    expect(Math.max(...zooms)).toBe(14);
  });
});

describe("geplante Route", () => {
  const a = at("a", 0, 0);
  const b = at("b", 0, 1);
  const far = at("c", 0, 10);

  it("verbindet Stationen und lässt Orte ohne Koordinaten aus", () => {
    const legs = tripLegs(
      [a, a, { id: "x", name: "x", coordinates: null }, b],
      [],
    );
    expect(legs.map((l) => l.key)).toEqual(["a~b"]);
    expect(legs[0].jump).toBe(false);
  });

  it("ersetzt die Gerade durch die berechnete Straße", () => {
    const road = [a.coordinates!, { lat: 60, lng: 12 }, b.coordinates!];
    const legs = tripLegs([a, b], [], [road]);
    expect(legs.map((l) => l.key)).toEqual(["route:0"]);
  });

  it("deckt eine einzelne Station ab", () => {
    expect(routeTiles(tripLegs([a], [])).size).toBeGreaterThan(0);
  });

  it("markiert lange Etappen ohne gespeicherte Route", () => {
    expect(tripLegs([b, far], [])[0].jump).toBe(true);
    const saved = [b.coordinates!, far.coordinates!];
    expect(tripLegs([b, far], [saved]).at(-1)!.jump).toBe(false);
  });

  it("fasst Hin- und Rückweg zusammen", () => {
    const [there, back] = tripLegs([b, far, b], []);
    expect(there.key).toBe(back.key);
  });

  it("lädt lange Etappen mit, außer sie sind abgewählt", () => {
    const legs = tripLegs([b, far], []);
    const middle = tileKey(11, 1055, 1023);
    expect(routeTiles(legs).has(middle)).toBe(true);
    const skipped = routeTiles(legs, ["b~c"]);
    expect(skipped.has(middle)).toBe(false);
    expect(skipped.has(tileKey(11, 1029, 1023))).toBe(true);
  });
});

describe("Region", () => {
  it("nimmt den Ausschnitt bis Zoom 11", () => {
    const set = regionTiles([0, 0, 1, 1])!;
    expect(Math.max(...tiles(set).map(([z]) => z))).toBe(11);
  });

  it("lehnt die halbe Welt ab", () => {
    expect(regionTiles([-180, -80, 180, 80])).toBeNull();
  });

  it("reicht über die Datumsgrenze", () => {
    const set = regionTiles([179.5, 0, 180.5, 1])!;
    const columns = tiles(set)
      .filter(([z]) => z === 8)
      .map(([, x]) => x);
    expect(columns).toContain(0);
    expect(columns).toContain(255);
  });
});

describe("Rückfrage", () => {
  const base = {
    today: "2031-05-01",
    firstDay: "2031-05-10",
    lastDay: "2031-05-20",
    bytes: 5_000_000,
    signature: "s",
    dismissed: null,
  };

  it("fragt ab 14 Tagen vor Beginn und während der Reise", () => {
    expect(shouldPrompt(base)).toBe(true);
    expect(shouldPrompt({ ...base, firstDay: "2031-05-16" })).toBe(false);
    expect(shouldPrompt({ ...base, firstDay: "2031-04-20" })).toBe(true);
    expect(shouldPrompt({ ...base, lastDay: "2031-04-30" })).toBe(false);
  });

  it("fragt nicht unter 1 MB", () => {
    expect(shouldPrompt({ ...base, bytes: 999_999 })).toBe(false);
  });

  it("ruht nach „Später“ bis zum nächsten Tag oder zur neuen Route", () => {
    const dismissed = { day: "2031-05-01", signature: "s" };
    expect(shouldPrompt({ ...base, dismissed })).toBe(false);
    expect(shouldPrompt({ ...base, dismissed, signature: "t" })).toBe(true);
    expect(shouldPrompt({ ...base, dismissed, today: "2031-05-02" })).toBe(
      true,
    );
  });
});

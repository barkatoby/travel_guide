import { describe, expect, it } from "vitest";
import { parseRadar } from "./radar";

describe("parseRadar", () => {
  it("baut Kachelvorlagen aus dem Verzeichnis", () => {
    expect(
      parseRadar({
        host: "https://kacheln.example",
        radar: { past: [{ time: 1_900_000_000, path: "/v2/radar/abc" }] },
      }),
    ).toEqual([
      {
        time: "2030-03-17T17:46:40.000Z",
        tiles: "https://kacheln.example/v2/radar/abc/512/{z}/{x}/{y}/2/1_1.png",
      },
    ]);
  });

  it("lehnt Kacheln ohne Verschlüsselung ab", () => {
    expect(() =>
      parseRadar({ host: "http://kacheln.example", radar: { past: [] } }),
    ).toThrow();
  });
});

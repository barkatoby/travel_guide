import { describe, expect, it } from "vitest";
import { formatDuration, parseGpx } from "./gpx";

const point = (lat: number, ele: number, minute: number) =>
  `<trkpt lat="${lat}" lon="8"><ele>${ele}</ele><time>2031-01-01T10:${String(minute).padStart(2, "0")}:00Z</time></trkpt>`;

describe("parseGpx", () => {
  it("rechnet Strecke, Höhenmeter ohne Rauschen und Dauer", () => {
    const track = parseGpx(
      `<gpx><trk><trkseg>${point(47, 400, 0)}${point(47.01, 402, 10)}${point(47.02, 450, 30)}${point(47.03, 420, 45)}</trkseg></trk></gpx>`,
    );
    expect(track.distanceM).toBeGreaterThan(3300);
    expect(track.distanceM).toBeLessThan(3370);
    expect(track.ascentM).toBe(50);
    expect(track.descentM).toBe(30);
    expect(track.durationS).toBe(45 * 60);
    expect(track.points).toHaveLength(4);
  });

  it("liest Routenpunkte ohne Höhe und Zeit", () => {
    const track = parseGpx(
      `<gpx><rte><rtept lon='8' lat='47'/><rtept lon='8.1' lat='47'/></rte></gpx>`,
    );
    expect(track.ascentM).toBeNull();
    expect(track.durationS).toBeNull();
  });

  it("lehnt Dateien ohne Strecke ab", () => {
    expect(() => parseGpx("<gpx></gpx>")).toThrow("keine Strecke");
  });
});

describe("formatDuration", () => {
  it("zeigt Stunden und Minuten", () => {
    expect(formatDuration(3900)).toBe("1:05 h");
  });
});

/** Geometrie, um eine Route gegen Kartendaten zu halten. */
import { distanceMeters } from "./geo";
import type { Coordinates } from "./places";

/** Punkte in gleichem Abstand entlang der Strecke, mit Anfang und Ende. */
export function samplePath(path: Coordinates[], stepM: number): Coordinates[] {
  if (path.length < 2) return path;
  const samples = [path[0]];
  let left = stepM;
  for (let i = 1; i < path.length; i++) {
    let from = path[i - 1];
    let length = distanceMeters(from, path[i]);
    while (length >= left && left > 0) {
      const share = left / length;
      from = {
        lat: from.lat + (path[i].lat - from.lat) * share,
        lng: from.lng + (path[i].lng - from.lng) * share,
      };
      samples.push(from);
      length -= left;
      left = stepM;
    }
    left -= length;
  }
  if (left < stepM) samples.push(path.at(-1)!);
  return samples;
}

export interface Point {
  x: number;
  y: number;
}

/** Innerhalb der Ringe eines Vielecks; Löcher zählen nicht dazu. */
export function insideRings(p: Point, rings: Point[][]): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i];
      const b = ring[j];
      if (
        a.y > p.y !== b.y > p.y &&
        p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
      ) {
        inside = !inside;
      }
    }
  }
  return inside;
}

export function nearLines(p: Point, lines: Point[][], within: number): boolean {
  return lines.some((line) =>
    line.some((b, i) => {
      const a = line[i - 1] ?? b;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = dx * dx + dy * dy;
      const t = length
        ? Math.max(
            0,
            Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length),
          )
        : 0;
      return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy) <= within;
    }),
  );
}

/** Welche der Orte höchstens `withinM` von der Strecke entfernt liegen. */
export function alongPath<T extends Coordinates>(
  places: T[],
  path: Coordinates[],
  withinM: number,
): T[] {
  const samples = samplePath(path, withinM / 2);
  return places.filter((place) =>
    samples.some((s) => distanceMeters(s, place) <= withinM),
  );
}

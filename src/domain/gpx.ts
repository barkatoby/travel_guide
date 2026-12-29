import { pathLength } from "./geo";
import type { Coordinates } from "./places";

/** Auswertung einer GPX-Datei: Strecke, Höhenmeter, Dauer und Linie. */
/** Ein Punkt des Verlaufs: Länge, Breite, Höhe in Metern. */
export type TrackPoint = [lng: number, lat: number, ele: number | null];

export interface GpxTrack {
  points: Coordinates[];
  /** Dieselben Punkte mit Höhe. */
  track: TrackPoint[];
  distanceM: number;
  ascentM: number | null;
  descentM: number | null;
  durationS: number | null;
}

/** Höhenunterschiede darunter gelten als Messrauschen. */
const ELEVATION_NOISE_M = 5;
const MAX_STORED_POINTS = 2000;

const attribute = (tag: string, name: string) => {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`));
  return match ? Number(match[1]) : NaN;
};

function climb(elevations: number[]) {
  let up = 0;
  let down = 0;
  let reference = elevations[0];
  for (const value of elevations) {
    const change = value - reference;
    if (Math.abs(change) < ELEVATION_NOISE_M) continue;
    if (change > 0) up += change;
    else down -= change;
    reference = value;
  }
  return { up: Math.round(up), down: Math.round(down) };
}

/** Liest Trackpunkte, sonst Routenpunkte. */
export function parseGpx(xml: string): GpxTrack {
  const read = (element: string) => [
    ...xml.matchAll(
      new RegExp(
        `<${element}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${element}>)`,
        "g",
      ),
    ),
  ];
  let matches = read("trkpt");
  if (matches.length === 0) matches = read("rtept");

  const points: Coordinates[] = [];
  const elevations: number[] = [];
  const times: number[] = [];
  const heights: (number | null)[] = [];
  for (const [, tag, body = ""] of matches) {
    const lat = attribute(tag, "lat");
    const lng = attribute(tag, "lon");
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) continue;
    points.push({ lat, lng });
    const elevation = Number(body.match(/<ele>\s*([^<]+?)\s*<\/ele>/)?.[1]);
    if (Number.isFinite(elevation)) elevations.push(elevation);
    heights.push(Number.isFinite(elevation) ? elevation : null);
    const time = Date.parse(
      body.match(/<time>\s*([^<]+?)\s*<\/time>/)?.[1] ?? "",
    );
    if (!Number.isNaN(time)) times.push(time);
  }
  if (points.length < 2) {
    throw new Error("Die Datei enthält keine Strecke (GPX-Track oder -Route).");
  }

  const height = elevations.length > 1 ? climb(elevations) : null;
  const step = Math.ceil(points.length / MAX_STORED_POINTS);
  const kept = (_: unknown, i: number) =>
    i % step === 0 || i === points.length - 1;
  return {
    points: points.filter(kept),
    track: points
      .map((p, i): TrackPoint => [p.lng, p.lat, heights[i]])
      .filter(kept),
    distanceM: Math.round(pathLength(points)),
    ascentM: height?.up ?? null,
    descentM: height?.down ?? null,
    durationS:
      times.length > 1
        ? Math.round((Math.max(...times) - Math.min(...times)) / 1000)
        : null,
  };
}

const escapeXml = (text: string) =>
  text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Schreibt den gespeicherten Verlauf als GPX-Datei. */
export function toGpx(name: string, track: TrackPoint[]) {
  const points = track.map(
    ([lng, lat, ele]) =>
      `<trkpt lat="${lat}" lon="${lng}">${ele === null ? "" : `<ele>${ele}</ele>`}</trkpt>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Reiseplaner" xmlns="http://www.topografix.com/GPX/1/1">
<trk><name>${escapeXml(name)}</name><trkseg>
${points.join("\n")}
</trkseg></trk></gpx>
`;
}

export function formatDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")} h`;
}

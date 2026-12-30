/**
 * Anteil einer Strecke am Wasser und im Wald, aus den Vektorkacheln von
 * OpenFreeMap. Läuft nur auf dem Server.
 */
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import type { Coordinates } from "@/domain/places";
import { insideRings, nearLines, samplePath } from "@/domain/scenery";

const TILEJSON = "https://tiles.openfreemap.org/planet";
const ZOOM = 11;
const MAX_TILES = 120;
const MAX_SAMPLES = 150;
const WATER_M = 300;
const FOREST_M = 100;
const EQUATOR_M = 40_075_016;

/** Kacheln werden zwischen den Varianten einer Strecke wiederverwendet. */
const cache = new Map<string, Promise<VectorTile>>();
const CACHED = 200;

function loadTile(url: string, fetcher: typeof fetch) {
  let tile = cache.get(url);
  if (!tile) {
    tile = fetcher(url, { signal: AbortSignal.timeout(10_000) }).then(
      async (response) => {
        if (!response.ok) throw new Error(`Kachel ${response.status}`);
        return new VectorTile(
          new PbfReader(new Uint8Array(await response.arrayBuffer())),
        );
      },
    );
    cache.set(url, tile);
    tile.catch(() => cache.delete(url));
    if (cache.size > CACHED) cache.delete(cache.keys().next().value!);
  }
  return tile;
}

/** Lage in Kacheln: ganzzahlig die Kachel, der Rest die Stelle darin. */
function project({ lat, lng }: Coordinates) {
  const sin = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * 2 ** ZOOM,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * 2 ** ZOOM,
  };
}

/** Flächen und Linien einer Ebene, die zur Auswahl passen. */
function shapes(
  tile: VectorTile,
  name: string,
  keep: (kind: string) => boolean = () => true,
) {
  const layer = tile.layers[name];
  if (!layer) return [];
  return Array.from({ length: layer.length }, (_, i) => layer.feature(i))
    .filter((f) => keep(String(f.properties.class ?? "")))
    .map((f) => ({ extent: layer.extent, rings: f.loadGeometry() }));
}

export async function sceneryAlong(
  path: Coordinates[],
  lengthM: number,
  fetcher: typeof fetch = fetch,
): Promise<{ water: number; forest: number }> {
  const source = await fetcher(TILEJSON, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!source.ok) throw new Error(`Kacheln ${source.status}`);
  const template = ((await source.json()) as { tiles: string[] }).tiles[0];

  const samples = samplePath(path, Math.max(500, lengthM / MAX_SAMPLES));
  const groups = Map.groupBy(samples, (p) => {
    const at = project(p);
    return `${Math.floor(at.x)}/${Math.floor(at.y)}`;
  });
  if (groups.size > MAX_TILES) throw new Error("Strecke zu lang");

  let water = 0;
  let forest = 0;
  await Promise.all(
    [...groups].map(async ([key, points]) => {
      const [x, y] = key.split("/");
      const tile = await loadTile(
        template
          .replace("{z}", String(ZOOM))
          .replace("{x}", x)
          .replace("{y}", y),
        fetcher,
      );
      const lakes = shapes(tile, "water", (k) => k !== "swimming_pool");
      const rivers = shapes(tile, "waterway");
      const woods = shapes(tile, "landcover", (k) => k === "wood");
      for (const sample of points) {
        const at = project(sample);
        const meters =
          (EQUATOR_M * Math.cos((sample.lat * Math.PI) / 180)) / 2 ** ZOOM;
        const local = (extent: number) => ({
          x: (at.x - Number(x)) * extent,
          y: (at.y - Number(y)) * extent,
        });
        const within = (m: number, extent: number) => (m / meters) * extent;
        if (
          lakes.some(
            (s) =>
              insideRings(local(s.extent), s.rings) ||
              nearLines(local(s.extent), s.rings, within(WATER_M, s.extent)),
          ) ||
          rivers.some((s) =>
            nearLines(local(s.extent), s.rings, within(WATER_M, s.extent)),
          )
        ) {
          water++;
        }
        if (
          woods.some(
            (s) =>
              insideRings(local(s.extent), s.rings) ||
              nearLines(local(s.extent), s.rings, within(FOREST_M, s.extent)),
          )
        ) {
          forest++;
        }
      }
    }),
  );
  return { water: water / samples.length, forest: forest / samples.length };
}

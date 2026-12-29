import { findTile, PMTiles, SharedPromiseCache, zxyToTileId } from "pmtiles";
import { tileOfKey } from "@/domain/offline-maps";

/**
 * Liest einzelne Kacheln aus einer großen PMTiles-Datei per Bereichsabfrage.
 * Benachbarte Kacheln werden zusammen geholt.
 */

export interface TileRef {
  key: number;
  /** Lage in der Datei; Länge 0: die Quelle hat hier keine Kachel. */
  offset: number;
  length: number;
}

export interface Archive {
  /** Ändert sich, wenn die Quelle neue Kartendaten bereitstellt. */
  version(): Promise<string>;
  locate(keys: number[], signal?: AbortSignal): Promise<TileRef[]>;
  read(
    refs: TileRef[],
    onTiles: (tiles: { key: number; data: ArrayBuffer }[]) => Promise<void>,
    signal?: AbortSignal,
  ): Promise<void>;
}

const MAX_GAP = 16 * 1024;
const MAX_RANGE = 4 * 1024 * 1024;
const PARALLEL = 4;
const ATTEMPTS = 3;

export function openArchive(url: string): Archive {
  const pmtiles = new PMTiles(url, new SharedPromiseCache(200));

  async function fetchRange(
    start: number,
    end: number,
    signal?: AbortSignal,
  ): Promise<ArrayBuffer> {
    for (let attempt = 1; ; attempt++) {
      try {
        const controller = new AbortController();
        const response = await fetch(url, {
          headers: { Range: `bytes=${start}-${end - 1}` },
          signal: signal
            ? AbortSignal.any([signal, controller.signal])
            : controller.signal,
        });
        if (response.status !== 206) {
          // Sonst käme die ganze Weltkarte.
          controller.abort();
          throw new Error("Die Kartenquelle liefert keine Ausschnitte.");
        }
        const data = await response.arrayBuffer();
        if (data.byteLength !== end - start) {
          throw new Error("Die Kartenquelle hat unvollständig geantwortet.");
        }
        return data;
      } catch (error) {
        if (signal?.aborted || attempt >= ATTEMPTS) throw error;
        await new Promise((resolve) => setTimeout(resolve, attempt * 500));
      }
    }
  }

  return {
    async version() {
      return (await pmtiles.getHeader()).etag ?? "";
    },

    async locate(keys, signal) {
      const header = await pmtiles.getHeader();
      const wanted = keys
        .map((key) => ({ key, id: zxyToTileId(...tileOfKey(key)) }))
        .sort((a, b) => a.id - b.id);
      const refs: TileRef[] = [];
      for (const { key, id } of wanted) {
        signal?.throwIfAborted();
        let offset = header.rootDirectoryOffset;
        let length = header.rootDirectoryLength;
        const ref = { key, offset: 0, length: 0 };
        for (let depth = 0; depth <= 3; depth++) {
          const directory = await pmtiles.cache.getDirectory(
            pmtiles.source,
            offset,
            length,
            header,
            signal,
          );
          const entry = findTile(directory, id);
          if (!entry) break;
          if (entry.runLength > 0) {
            ref.offset = header.tileDataOffset + entry.offset;
            ref.length = entry.length;
            break;
          }
          offset = header.leafDirectoryOffset + entry.offset;
          length = entry.length;
        }
        refs.push(ref);
      }
      return refs;
    },

    async read(refs, onTiles, signal) {
      const empty = refs.filter((r) => r.length === 0);
      if (empty.length) {
        await onTiles(
          empty.map((r) => ({ key: r.key, data: new ArrayBuffer(0) })),
        );
      }
      const groups: { start: number; end: number; refs: TileRef[] }[] = [];
      const sorted = refs
        .filter((r) => r.length > 0)
        .sort((a, b) => a.offset - b.offset);
      for (const ref of sorted) {
        const group = groups.at(-1);
        const end = ref.offset + ref.length;
        if (
          group &&
          ref.offset - group.end <= MAX_GAP &&
          Math.max(end, group.end) - group.start <= MAX_RANGE
        ) {
          group.end = Math.max(end, group.end);
          group.refs.push(ref);
        } else {
          groups.push({ start: ref.offset, end, refs: [ref] });
        }
      }
      let next = 0;
      let failed = false;
      const worker = async () => {
        while (next < groups.length && !failed) {
          const group = groups[next++];
          try {
            signal?.throwIfAborted();
            const data = await fetchRange(group.start, group.end, signal);
            await onTiles(
              group.refs.map((r) => ({
                key: r.key,
                data: data.slice(
                  r.offset - group.start,
                  r.offset - group.start + r.length,
                ),
              })),
            );
          } catch (error) {
            failed = true;
            throw error;
          }
        }
      };
      await Promise.all(Array.from({ length: PARALLEL }, worker));
    },
  };
}

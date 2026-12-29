import type { Archive, TileRef } from "./archive";
import type { OfflineMap, OfflineStore } from "./store";

export interface Plan {
  keys: number[];
  refs: TileRef[];
  bytes: number;
  version: string;
}

/** Was fehlt und wie groß es ist, bevor geladen wird. */
export async function planDownload(
  store: OfflineStore,
  archive: Archive,
  keys: Set<number>,
  options: { mapId?: string; refresh?: boolean; signal?: AbortSignal } = {},
): Promise<Plan> {
  const old = options.mapId ? await store.getMap(options.mapId) : undefined;
  // Eine Karte wächst nur: Kacheln früherer Routen bleiben ihr zugeordnet.
  const all = new Set([...(old?.tileKeys ?? []), ...keys]);
  const version = await archive.version();
  const stale = !!options.refresh && !!old && old.dataVersion !== version;
  const wanted = stale ? [...all] : await store.missing(all);
  const refs = wanted.length
    ? await archive.locate(wanted, options.signal)
    : [];
  return {
    keys: [...all],
    refs,
    bytes: refs.reduce((sum, ref) => sum + ref.length, 0),
    version,
  };
}

export async function download(
  store: OfflineStore,
  archive: Archive,
  map: Omit<
    OfflineMap,
    "tileKeys" | "bytes" | "updatedAt" | "dataVersion" | "complete"
  >,
  plan: Plan,
  options: {
    onProgress?: (done: number, total: number) => void;
    signal?: AbortSignal;
  } = {},
) {
  const old = await store.getMap(map.id);
  const row: OfflineMap = {
    ...map,
    tileKeys: plan.keys,
    bytes: 0,
    updatedAt: new Date().toISOString(),
    dataVersion: old?.dataVersion || plan.version,
    complete: false,
  };
  // Vor den Kacheln: So ordnet auch ein Abbruch sie dieser Karte zu.
  await store.saveMap(row);
  let done = 0;
  try {
    await archive.read(
      plan.refs,
      async (tiles) => {
        await store.putTiles(tiles);
        done += tiles.reduce((sum, t) => sum + t.data.byteLength, 0);
        options.onProgress?.(done, plan.bytes);
      },
      options.signal,
    );
    row.complete = (await store.missing(plan.keys)).length === 0;
    row.dataVersion = plan.version;
  } finally {
    const sizes = await store.sizes();
    row.bytes = plan.keys.reduce((sum, key) => sum + (sizes.get(key) ?? 0), 0);
    await store.saveMap(row);
  }
}

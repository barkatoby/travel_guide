import type { Archive, TileRef } from "./archive";
import type { OfflineMap, OfflineStore } from "./store";
import { unpack } from "./unpack";

export interface Plan {
  keys: number[];
  refs: TileRef[];
  bytes: number;
  version: string;
  dataDate: string;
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
  const all = [...new Set([...(old?.tileKeys ?? []), ...keys])];
  const missing = await store.missing(all);
  // Ist alles da, braucht es die Quelle nicht und damit kein Datenvolumen.
  if (missing.length === 0 && !options.refresh) {
    return { keys: all, refs: [], bytes: 0, version: "", dataDate: "" };
  }
  const version = await archive.version();
  const wanted = options.refresh ? await store.outdated(all, version) : missing;
  const refs = wanted.length
    ? await archive.locate(wanted, options.signal)
    : [];
  return {
    keys: all,
    refs,
    bytes: refs.reduce((sum, ref) => sum + ref.length, 0),
    version,
    dataDate: await archive.dataDate(),
  };
}

export async function download(
  store: OfflineStore,
  archive: Archive,
  map: Omit<
    OfflineMap,
    "tileKeys" | "bytes" | "updatedAt" | "dataDate" | "complete"
  >,
  plan: Plan,
  options: {
    onProgress?: (done: number, total: number) => void;
    signal?: AbortSignal;
  } = {},
) {
  const old = await store.getMap(map.id);
  // Vor den Kacheln: So ordnet auch ein Abbruch sie dieser Karte zu.
  await store.saveMap({
    ...map,
    tileKeys: plan.keys,
    bytes: old?.bytes ?? 0,
    updatedAt: new Date().toISOString(),
    dataDate: old?.dataDate ?? "",
    complete: false,
  });
  let done = 0;
  const finish = async () => {
    const sizes = await store.sizes();
    const changes: Partial<OfflineMap> = {
      bytes: plan.keys.reduce((sum, key) => sum + (sizes.get(key) ?? 0), 0),
      complete: plan.keys.every((key) => sizes.has(key)),
    };
    // Der neue Kartenstand gilt erst, wenn alle Kacheln daher stammen.
    if (
      plan.version &&
      (await store.outdated(plan.keys, plan.version)).length === 0
    ) {
      changes.dataDate = plan.dataDate;
    }
    await store.updateMap(map.id, changes);
  };
  try {
    await archive.read(
      plan.refs,
      async (tiles) => {
        // Nur lesbare Kacheln speichern.
        await Promise.all(tiles.map((t) => unpack(t.data)));
        await store.putTiles(tiles, plan.version);
        done += tiles.reduce((sum, t) => sum + t.data.byteLength, 0);
        options.onProgress?.(done, plan.bytes);
      },
      options.signal,
    );
  } catch (error) {
    // Der ursprüngliche Fehler zählt, auch wenn das Nachtragen scheitert.
    await finish().catch(() => {});
    throw error;
  }
  await finish();
}

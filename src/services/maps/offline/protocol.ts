import { tileKey } from "@/domain/offline-maps";
import type { OfflineStore } from "./store";
import { unpack } from "./unpack";

/** Beantwortet `offline://tiles/z/x/y` für MapLibre; Fehlendes ist leer. */
export function tileLoader(store: OfflineStore) {
  return async ({ url }: { url: string }) => {
    const [z, x, y] = url.split("/").slice(-3).map(Number);
    const data = await store.tile(tileKey(z, x, y));
    return { data: data ? await unpack(data) : new ArrayBuffer(0) };
  };
}

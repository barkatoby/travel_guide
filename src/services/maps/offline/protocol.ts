import { tileKey } from "@/domain/offline-maps";
import type { OfflineStore } from "./store";

async function unpack(data: ArrayBuffer): Promise<ArrayBuffer> {
  const head = new Uint8Array(data, 0, Math.min(2, data.byteLength));
  if (head[0] !== 0x1f || head[1] !== 0x8b) return data;
  return new Response(
    new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}

/** Beantwortet `offline://tiles/z/x/y` für MapLibre; Fehlendes ist leer. */
export function tileLoader(store: OfflineStore) {
  return async ({ url }: { url: string }) => {
    const [z, x, y] = url.split("/").slice(-3).map(Number);
    const data = await store.tile(tileKey(z, x, y));
    return { data: data ? await unpack(data) : new ArrayBuffer(0) };
  };
}

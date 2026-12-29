import "fake-indexeddb/auto";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { tileKey } from "@/domain/offline-maps";
import { tileLoader } from "./protocol";
import { OfflineStore } from "./store";
import { offlineStyle } from "./style";

describe("Kacheln ohne Netz", () => {
  it("entpackt gespeicherte Kacheln und liefert Fehlendes leer", async () => {
    const store = new OfflineStore(crypto.randomUUID());
    const packed = new Uint8Array(gzipSync("kachel"));
    await store.putTiles([{ key: tileKey(3, 1, 2), data: packed.buffer }], "1");
    const load = tileLoader(store);
    const found = await load({ url: "offline://tiles/3/1/2" });
    expect(new TextDecoder().decode(found.data)).toBe("kachel");
    const none = await load({ url: "offline://tiles/3/1/3" });
    expect(none.data.byteLength).toBe(0);
  });

  it("verweist im Stil nirgends ins Internet", () => {
    const style = offlineStyle("https://app.example");
    const loaded = [
      style.glyphs,
      style.sprite,
      ...Object.values(style.sources).flatMap(
        (s) => (s as { tiles: string[] }).tiles,
      ),
    ] as string[];
    for (const url of loaded) {
      expect(url).toMatch(/^(offline:\/\/|https:\/\/app\.example\/)/);
    }
    expect(new Set(style.layers.map((l) => l.id)).size).toBe(
      style.layers.length,
    );
  });
});

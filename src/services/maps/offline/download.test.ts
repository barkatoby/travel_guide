import "fake-indexeddb/auto";
import { zxyToTileId } from "pmtiles";
import { afterEach, describe, expect, it, vi } from "vitest";
import { tileKey } from "@/domain/offline-maps";
import {
  buildPmtiles,
  rangeResponse,
} from "../../../../tests/fixtures/pmtiles";
import { openArchive } from "./archive";
import { download, planDownload } from "./download";
import { OfflineStore } from "./store";

const bytes = (text: string) => new TextEncoder().encode(text);
const keys = [tileKey(1, 0, 0), tileKey(1, 1, 0), tileKey(1, 1, 1)];
const file = buildPmtiles([
  { tileId: zxyToTileId(1, 0, 0), data: bytes("eins") },
  { tileId: zxyToTileId(1, 1, 0), data: bytes("zwei!") },
  { tileId: zxyToTileId(1, 1, 1), data: bytes("drei!!") },
]);

let requests: string[] = [];
let broken = false;
function serve() {
  requests = [];
  broken = false;
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const range = new Headers(init.headers).get("range")!;
    requests.push(range);
    if (broken) return new Response("alles", { status: 200 });
    return rangeResponse(file, range);
  });
}
afterEach(() => vi.unstubAllGlobals());

const setup = () => {
  serve();
  return {
    store: new OfflineStore(crypto.randomUUID()),
    archive: openArchive("https://karten.example/welt.pmtiles"),
  };
};
const map = (id: string) => ({ id, kind: "region" as const, name: id });
const text = async (store: OfflineStore, key: number) =>
  new TextDecoder().decode(await store.tile(key));

describe("Karte laden", () => {
  it("nennt die Größe vorher und speichert jede Kachel", async () => {
    const { store, archive } = setup();
    const plan = await planDownload(store, archive, new Set(keys));
    expect(plan.bytes).toBe(15);
    const progress: number[] = [];
    await download(store, archive, map("a"), plan, {
      onProgress: (done) => progress.push(done),
    });
    expect(await text(store, keys[1])).toBe("zwei!");
    expect(progress.at(-1)).toBe(15);
    expect(await store.getMap("a")).toMatchObject({
      complete: true,
      bytes: 15,
    });
  });

  it("lädt Vorhandenes nicht noch einmal", async () => {
    const { store, archive } = setup();
    await download(
      store,
      archive,
      map("a"),
      await planDownload(store, archive, new Set(keys)),
    );
    const again = await planDownload(store, archive, new Set(keys), {
      mapId: "a",
    });
    expect(again.bytes).toBe(0);
    expect(again.refs).toEqual([]);
  });

  it("bleibt nach einem Abbruch unvollständig und lässt sich fortsetzen", async () => {
    const { store, archive } = setup();
    const plan = await planDownload(store, archive, new Set(keys));
    const stop = AbortSignal.abort();
    await expect(
      download(store, archive, map("a"), plan, { signal: stop }),
    ).rejects.toThrow();
    expect((await store.getMap("a"))!.complete).toBe(false);

    await store.putTiles(
      [{ key: keys[0], data: bytes("eins").buffer }],
      '"fixture"',
    );
    const rest = await planDownload(store, archive, new Set(keys), {
      mapId: "a",
    });
    expect(rest.bytes).toBe(11);
    await download(store, archive, map("a"), rest);
    expect((await store.getMap("a"))!.complete).toBe(true);
  });

  it("merkt sich Stellen ohne Kachel als leer", async () => {
    const { store, archive } = setup();
    const sea = tileKey(1, 0, 1);
    await download(
      store,
      archive,
      map("a"),
      await planDownload(store, archive, new Set([sea])),
    );
    expect((await store.tile(sea))!.byteLength).toBe(0);
  });

  it("holt nie die ganze Datei", async () => {
    const { store, archive } = setup();
    const plan = await planDownload(store, archive, new Set(keys));
    broken = true;
    await expect(download(store, archive, map("a"), plan)).rejects.toThrow(
      "keine Ausschnitte",
    );
  });

  it("wächst mit neuer Route und verliert nichts", async () => {
    const { store, archive } = setup();
    const load = async (set: number[]) =>
      download(
        store,
        archive,
        map("a"),
        await planDownload(store, archive, new Set(set), { mapId: "a" }),
      );
    await load([keys[0]]);
    await load([keys[1]]);
    expect((await store.getMap("a"))!.tileKeys).toEqual([keys[0], keys[1]]);
  });
});

describe("neue Kartendaten", () => {
  it("erneuert beim Aktualisieren nur Kacheln aus anderem Stand", async () => {
    const { store, archive } = setup();
    await store.putTiles([{ key: keys[0], data: bytes("alt").buffer }], "alt");
    await store.putTiles(
      [{ key: keys[1], data: bytes("zwei!").buffer }],
      '"fixture"',
    );
    const set = new Set([keys[0], keys[1]]);
    expect((await planDownload(store, archive, set)).refs).toEqual([]);
    const plan = await planDownload(store, archive, set, { refresh: true });
    expect(plan.refs.map((r) => r.key)).toEqual([keys[0]]);
    await download(store, archive, map("a"), plan);
    expect(await text(store, keys[0])).toBe("eins");
  });

  it("speichert nichts aus einer inzwischen ersetzten Datei", async () => {
    const { store, archive } = setup();
    const plan = await planDownload(store, archive, new Set(keys));
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      const range = new Headers(init.headers).get("range");
      const response = rangeResponse(file, range);
      response.headers.set("ETag", '"neu"');
      return response;
    });
    await expect(download(store, archive, map("a"), plan)).rejects.toThrow(
      "geändert",
    );
    expect(await store.missing(keys)).toEqual(keys);
  });

  it("lässt eine währenddessen gelöschte Karte gelöscht", async () => {
    const { store, archive } = setup();
    const plan = await planDownload(store, archive, new Set(keys));
    await download(store, archive, map("a"), plan, {
      onProgress: () => void store.deleteMap("a"),
    });
    expect(await store.getMap("a")).toBeUndefined();
  });
});

describe("Karte löschen", () => {
  it("behält Kacheln, die eine andere Karte braucht", async () => {
    const { store, archive } = setup();
    for (const [id, set] of [
      ["a", [keys[0], keys[1]]],
      ["b", [keys[1]]],
    ] as const) {
      await download(
        store,
        archive,
        map(id),
        await planDownload(store, archive, new Set(set)),
      );
    }
    await store.deleteMap("a");
    expect(await store.tile(keys[0])).toBeUndefined();
    expect(await text(store, keys[1])).toBe("zwei!");
    expect(await store.totalBytes()).toBe(5);
  });

  it("erkennt geräumte Kacheln", async () => {
    const { store } = setup();
    await store.saveMap({
      ...map("a"),
      tileKeys: [keys[0]],
      bytes: 4,
      updatedAt: "",
      complete: true,
    });
    await store.verify();
    expect((await store.getMap("a"))!.complete).toBe(false);
  });
});

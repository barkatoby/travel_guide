import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { LocalDb, type AnyRow, type Operation } from "../local-db/db";
import { SyncEngine, type Changes, type ServerResult } from "./engine";

/** Kleiner Server mit Versionsprüfung wie apply_sync_operations. */
class FakeServer {
  days = new Map<string, AnyRow>();
  offline = false;
  seen: string[] = [];

  async push(operations: Operation[]): Promise<ServerResult[]> {
    if (this.offline) throw new Error("offline");
    return operations.map((op) => {
      this.seen.push(op.id);
      const row = this.days.get(op.record_id);
      if (op.action === "insert") {
        this.days.set(op.record_id, {
          ...op.fields,
          id: op.record_id,
          version: 1,
        });
        return { id: op.id, status: "applied", version: 1 };
      }
      if (!row) return { id: op.id, status: "not_found" };
      if (row.version !== op.base_version) {
        return { id: op.id, status: "conflict", server: { ...row } };
      }
      const version = (row.version as number) + 1;
      this.days.set(op.record_id, { ...row, ...op.fields, version });
      return { id: op.id, status: "applied", version };
    });
  }

  async pull(): Promise<Changes> {
    if (this.offline) throw new Error("offline");
    return {
      cursor: "1",
      changes: { trip_days: [...this.days.values()] },
      trip_ids: [],
      place_ids: [],
    };
  }
}

let server: FakeServer;
let engine: SyncEngine;
const day = () => engine.db.rows("trip_days").get("d");
const open = () => engine.db.outbox.toArray();
const change = (fields: Record<string, unknown>) =>
  engine.write([{ table: "trip_days", id: "d", action: "update", fields }]);

beforeEach(async () => {
  server = new FakeServer();
  server.days.set("d", { id: "d", version: 1, title: "alt", notes: null });
  engine = new SyncEngine(new LocalDb(crypto.randomUUID()), server, "u");
  await engine.sync({ full: true });
});

describe("Abgleich", () => {
  it("speichert offline und überträgt später", async () => {
    server.offline = true;
    await change({ title: "neu" });
    await change({ notes: "n" });
    expect((await day())?.title).toBe("neu");
    expect(await open()).toHaveLength(1);
    await expect(engine.sync()).rejects.toThrow("offline");
    expect((await open())[0].status).toBe("pending");

    server.offline = false;
    await engine.sync();
    expect(server.days.get("d")).toMatchObject({
      title: "neu",
      notes: "n",
      version: 2,
    });
    expect(await open()).toEqual([]);
    expect((await day())?.version).toBe(2);
  });

  it("führt Änderungen an verschiedenen Feldern zusammen", async () => {
    await change({ title: "meins" });
    server.days.set("d", {
      ...server.days.get("d")!,
      notes: "fremd",
      version: 2,
    });
    await engine.sync();
    expect(server.days.get("d")).toMatchObject({
      title: "meins",
      notes: "fremd",
      version: 3,
    });
    expect(await open()).toEqual([]);
  });

  it("überschreibt dasselbe Feld nicht ohne Entscheidung", async () => {
    await change({ title: "meins" });
    server.days.set("d", {
      ...server.days.get("d")!,
      title: "fremd",
      version: 2,
    });
    await engine.sync();
    expect(server.days.get("d")?.title).toBe("fremd");
    const [op] = await open();
    expect(op).toMatchObject({ status: "conflict" });
    // Die eigene Fassung bleibt bis zur Entscheidung sichtbar.
    expect((await day())?.title).toBe("meins");

    await engine.resolve(op.seq!, "mine");
    expect(server.days.get("d")?.title).toBe("meins");
    expect(await open()).toEqual([]);
  });

  it("fragt bei berechneten Routen nie nach", async () => {
    const route = {
      id: "r",
      version: 2,
      calculation_source: "valhalla",
      distance_m: 2,
    };
    await engine.db.rows("routes").put({ ...route, version: 1, distance_m: 1 });
    server.days.set("r", route);
    await engine.write([
      {
        table: "routes",
        id: "r",
        action: "update",
        fields: { distance_m: 3 },
      },
    ]);
    await engine.sync();
    expect(await open()).toEqual([]);
    expect(server.days.get("r")?.distance_m).toBe(2);
  });

  it("übernimmt auf Wunsch die Fassung des Servers", async () => {
    await change({ title: "meins" });
    server.days.set("d", {
      ...server.days.get("d")!,
      title: "fremd",
      version: 2,
    });
    await engine.sync();
    await engine.resolve((await open())[0].seq!, "server");
    expect((await day())?.title).toBe("fremd");
    expect(await open()).toEqual([]);
  });

  it("behält Abgelehntes sichtbar in der Warteschlange", async () => {
    await change({ title: "meins" });
    server.days.delete("d");
    await engine.sync();
    expect(await open()).toMatchObject([
      { status: "failed", reason: "not_found" },
    ]);
  });

  it("sendet nach einem Abbruch dieselbe Vorgangs-ID erneut", async () => {
    const [id] = await change({ title: "meins" });
    await engine.db.outbox.toCollection().modify({ status: "sending" });
    await engine.recover();
    await engine.sync();
    expect(server.seen).toEqual([id]);
  });

  it("behält offline Angelegtes nach einem vollständigen Abruf", async () => {
    server.offline = true;
    await engine.write([
      { table: "notes", id: "n", action: "insert", fields: { body: "x" } },
    ]);
    const reopened = new SyncEngine(
      new LocalDb(engine.db.name.slice(7)),
      server,
      "u",
    );
    expect(await reopened.db.rows("notes").get("n")).toMatchObject({
      body: "x",
    });
    expect(await reopened.db.outbox.count()).toBe(1);
  });
});

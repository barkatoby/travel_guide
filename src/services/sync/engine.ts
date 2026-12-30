import { ROUTE_SOURCE } from "@/domain/routing";
import { emitDataChanged } from "@/lib/data-events";
import {
  LocalDb,
  SYNCED_TABLES,
  type AnyRow,
  type Operation,
  type SyncedTable,
} from "../local-db/db";
import { applyPending, canAutoMerge, mergeOperation } from "./merge";

export interface ServerResult {
  id: string;
  status: "applied" | "conflict" | "not_found" | "rejected";
  version?: number;
  server?: AnyRow;
  reason?: string;
}

export interface Changes {
  cursor: string;
  changes: Partial<Record<SyncedTable, AnyRow[]>>;
  trip_ids: string[];
  place_ids: string[];
  categories?: unknown[];
}

/** Verbindung zum Server. In Tests ersetzt. */
export interface Transport {
  push(operations: Operation[]): Promise<ServerResult[]>;
  pull(cursor: string | null): Promise<Changes>;
}

export interface Change {
  table: SyncedTable;
  id: string;
  action: "insert" | "update";
  fields: Record<string, unknown>;
  /** Nur nötig, wo die lokale Form von der des Servers abweicht. */
  local?: Record<string, unknown>;
}

export class SyncEngine {
  private running: Promise<void> | null = null;
  private again = false;
  private wantFull = false;

  constructor(
    readonly db: LocalDb,
    private transport: Transport,
    private userId: string,
  ) {}

  /** Nach einem Abbruch steht nichts mehr „unterwegs“. */
  async recover() {
    await this.db.outbox
      .filter((op) => op.status === "sending")
      .modify({ status: "pending" });
  }

  /**
   * Speichert Änderungen sofort auf dem Gerät. Änderung und Eintrag in der
   * Warteschlange stehen in derselben Transaktion.
   */
  async write(changes: Change[]): Promise<string[]> {
    const tables = [...new Set(changes.map((c) => c.table))];
    const ids: string[] = [];
    await this.db.transaction(
      "rw",
      [this.db.outbox, ...tables.map((t) => this.db.rows(t))],
      async () => {
        for (const change of changes) ids.push(await this.enqueue(change));
      },
    );
    emitDataChanged();
    return ids;
  }

  private async enqueue(change: Change): Promise<string> {
    const { table, id, action, fields } = change;
    const local = change.local ?? fields;
    const rows = this.db.rows(table);
    const row = await rows.get(id);
    const now = new Date().toISOString();
    const stamp = { updated_at: now, updated_by: this.userId };

    if (action === "insert") {
      await rows.put({
        version: 1,
        created_at: now,
        deleted_at: null,
        ...local,
        ...stamp,
        id,
      });
    } else {
      if (!row) throw new Error(`Unbekannter Datensatz in ${table}`);
      await rows.put({ ...row, ...local, ...stamp });
    }

    const operation: Operation = {
      id: crypto.randomUUID(),
      table,
      record_id: id,
      action,
      base_version: action === "insert" ? null : (row!.version as number),
      fields,
      local,
      before: Object.fromEntries(
        Object.keys(local).map((key) => [key, row?.[key] ?? null]),
      ),
      status: "pending",
    };
    const waiting = await this.db.outbox
      .where("record_id")
      .equals(id)
      .filter((op) => op.status === "pending" || op.status === "conflict")
      .last();
    if (waiting) {
      await this.db.outbox.put(mergeOperation(waiting, operation));
      return waiting.id;
    }
    await this.db.outbox.add(operation);
    return operation.id;
  }

  /** Überträgt Offenes und holt den Stand des Servers. */
  sync({ full = false } = {}): Promise<void> {
    this.wantFull ||= full;
    if (this.running) {
      this.again = true;
      return this.running;
    }
    const run = async () => {
      do {
        this.again = false;
        const fullNow = this.wantFull;
        this.wantFull = false;
        await this.push();
        await this.pull(fullNow);
      } while (this.again);
    };
    // Nur ein Tab gleichzeitig.
    const locked =
      typeof navigator !== "undefined" && navigator.locks
        ? navigator.locks.request(this.db.name, run)
        : run();
    this.running = Promise.resolve(locked).finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async push() {
    for (;;) {
      const batch = await this.db.outbox
        .orderBy("seq")
        .filter((op) => op.status === "pending")
        .limit(200)
        .toArray();
      if (batch.length === 0) return;
      const seqs = batch.map((op) => op.seq!);
      await this.db.outbox
        .where("seq")
        .anyOf(seqs)
        .modify({ status: "sending" });
      let results: ServerResult[];
      try {
        results = await this.transport.push(batch);
      } catch (error) {
        await this.db.outbox
          .where("seq")
          .anyOf(seqs)
          .modify({ status: "pending" });
        throw error;
      }
      for (const [i, op] of batch.entries()) await this.settle(op, results[i]);
    }
  }

  private async settle(sent: Operation, result: ServerResult) {
    await this.db.transaction(
      "rw",
      [this.db.outbox, this.db.rows(sent.table)],
      async () => {
        const rows = this.db.rows(sent.table);
        if (result.status === "applied") {
          await this.db.outbox.delete(sent.seq!);
          const version = result.version!;
          if (await rows.get(sent.record_id)) {
            await rows.update(sent.record_id, { version });
          }
          // Spätere Änderungen bauen auf der neuen Version auf.
          await this.db.outbox
            .where("record_id")
            .equals(sent.record_id)
            .modify({ base_version: version });
          return;
        }
        const op = (await this.db.outbox.get(sent.seq!))!;
        // Berechnete Routen hat niemand selbst geschrieben: Die Fassung des
        // Servers gilt, veraltete rechnet die App neu. Kein Konflikt.
        if (
          result.status === "conflict" &&
          sent.table === "routes" &&
          result.server?.calculation_source === ROUTE_SOURCE &&
          // Eine gelöschte Aufzeichnung ist eine eigene Entscheidung.
          !(result.server.kind === "actual" && op.fields.deleted_at)
        ) {
          await this.db.outbox
            .where("record_id")
            .equals(sent.record_id)
            .delete();
          await rows.put(result.server);
          return;
        }
        if (result.status === "conflict" && result.server) {
          const version = result.server.version as number;
          await this.db.outbox.put(
            canAutoMerge(op, result.server)
              ? { ...op, status: "pending", base_version: version }
              : { ...op, status: "conflict", server: result.server },
          );
          return;
        }
        await this.db.outbox.put({
          ...op,
          status: "failed",
          reason: result.reason ?? result.status,
        });
      },
    );
  }

  private async pull(full: boolean): Promise<void> {
    const cursor = full
      ? null
      : (((await this.db.meta.get("cursor"))?.value as string) ?? null);
    const data = await this.transport.pull(cursor);
    let incomplete = false;

    await this.db.transaction(
      "rw",
      [
        this.db.outbox,
        this.db.meta,
        ...SYNCED_TABLES.map((t) => this.db.rows(t)),
      ],
      async () => {
        for (const table of SYNCED_TABLES) {
          const rows = this.db.rows(table);
          if (cursor === null) await rows.clear();
          await rows.bulkPut(data.changes[table] ?? []);
        }
        if (cursor !== null) incomplete = await this.dropInvisible(data);
        await this.reapply();
        await this.db.meta.bulkPut([
          { key: "cursor", value: data.cursor },
          { key: "lastSync", value: new Date().toISOString() },
          ...(data.categories
            ? [{ key: "categories", value: data.categories }]
            : []),
        ]);
      },
    );
    // Neuer Zugriff auf alte Daten, etwa nach einem Beitritt.
    if (incomplete) return this.pull(true);
    emitDataChanged();
  }

  /** Entfernt Entzogenes. Liefert true, wenn etwas Sichtbares lokal fehlt. */
  private async dropInvisible(data: Changes): Promise<boolean> {
    const trips = new Set(data.trip_ids);
    const places = new Set(data.place_ids);
    for (const table of SYNCED_TABLES) {
      await this.db
        .rows(table)
        .filter(
          (row) =>
            (table === "trips" && !trips.has(row.id)) ||
            (table === "places" && !places.has(row.id)) ||
            (typeof row.trip_id === "string" && !trips.has(row.trip_id)),
        )
        .delete();
    }
    const [localTrips, localPlaces] = await Promise.all([
      this.db.rows("trips").bulkGet(data.trip_ids),
      this.db.rows("places").bulkGet(data.place_ids),
    ]);
    return [...localTrips, ...localPlaces].some((row) => !row);
  }

  private async reapply() {
    const open = await this.db.outbox.orderBy("seq").toArray();
    const byRecord = Map.groupBy(open, (op) => `${op.table}/${op.record_id}`);
    for (const operations of byRecord.values()) {
      const { table, record_id } = operations[0];
      const rows = this.db.rows(table);
      const row = applyPending(await rows.get(record_id), operations);
      if (row) await rows.put(row);
    }
  }

  /** Behält die eigene oder die Fassung des Servers. */
  async resolve(seq: number, keep: "mine" | "server") {
    const op = await this.db.outbox.get(seq);
    if (!op) return;
    if (keep === "mine" && op.server) {
      await this.db.outbox.put({
        ...op,
        status: "pending",
        base_version: op.server.version as number,
        server: undefined,
      });
      emitDataChanged();
      await this.sync();
    } else {
      await this.discard(seq);
    }
  }

  async discard(seq: number) {
    await this.db.outbox.delete(seq);
    emitDataChanged();
    await this.sync({ full: true });
  }
}

import Dexie, { type Table } from "dexie";
import type { Bounds } from "@/domain/geo";
import type { Coordinates } from "@/domain/places";

/**
 * Kacheln und Karten auf dem Gerät. Eine eigene Datenbank für alle Konten:
 * Kartendaten sind nicht persönlich und bleiben beim Abmelden erhalten.
 */

export interface OfflineMap {
  /** `trip:<Reise>`, `area:<Zeit>` oder `region:<Zeit>` */
  id: string;
  kind: "trip" | "area" | "region";
  name: string;
  tripId?: string;
  center?: Coordinates;
  bounds?: Bounds;
  /** Abgewählte lange Etappen. */
  skipped?: string[];
  tileKeys: number[];
  bytes: number;
  updatedAt: string;
  dataDate?: string;
  complete: boolean;
}

interface Tile {
  key: number;
  size: number;
  /** Stand der Quelle, aus der die Kachel stammt. */
  version: string;
  data: ArrayBuffer;
}

export class OfflineStore extends Dexie {
  private tiles!: Table<Tile, number>;
  private mapRows!: Table<OfflineMap, string>;

  constructor(name = "offline-maps") {
    super(name);
    this.version(1).stores({ tiles: "key, size, version", mapRows: "id" });
  }

  maps() {
    return this.mapRows.toArray();
  }

  getMap(id: string) {
    return this.mapRows.get(id);
  }

  async saveMap(map: OfflineMap) {
    await this.mapRows.put(map);
  }

  /** Ändert nur, was noch da ist: Eine gelöschte Karte bleibt gelöscht. */
  async updateMap(id: string, changes: Partial<OfflineMap>) {
    await this.mapRows.update(id, changes);
  }

  async tile(key: number) {
    return (await this.tiles.get(key))?.data;
  }

  async missing(keys: Iterable<number>): Promise<number[]> {
    const stored = new Set(await this.tiles.toCollection().primaryKeys());
    return [...keys].filter((key) => !stored.has(key));
  }

  /** Kacheln, die fehlen oder aus einem anderen Stand stammen. */
  async outdated(keys: Iterable<number>, version: string): Promise<number[]> {
    const current = new Set(
      await this.tiles.where("version").equals(version).primaryKeys(),
    );
    return [...keys].filter((key) => !current.has(key));
  }

  async putTiles(tiles: { key: number; data: ArrayBuffer }[], version: string) {
    await this.tiles.bulkPut(
      tiles.map((t) => ({ ...t, version, size: t.data.byteLength })),
    );
  }

  /** Größe je Kachel, ohne die Inhalte zu laden. */
  async sizes(): Promise<Map<number, number>> {
    const sizes = new Map<number, number>();
    await this.tiles
      .orderBy("size")
      .eachKey((size, cursor) =>
        sizes.set(cursor.primaryKey as number, size as number),
      );
    return sizes;
  }

  async totalBytes() {
    let total = 0;
    for (const size of (await this.sizes()).values()) total += size;
    return total;
  }

  /** Löscht die Karte; Kacheln, die eine andere braucht, bleiben. */
  async deleteMap(id: string) {
    await this.transaction("rw", this.tiles, this.mapRows, async () => {
      const map = await this.mapRows.get(id);
      if (!map) return;
      await this.mapRows.delete(id);
      const used = new Set<number>();
      await this.mapRows.each((m) => m.tileKeys.forEach((k) => used.add(k)));
      await this.tiles.bulkDelete(map.tileKeys.filter((k) => !used.has(k)));
    });
  }

  /** Räumt das Gerät Speicher, gilt eine Karte nicht mehr als vollständig. */
  async verify() {
    const stored = new Set(await this.tiles.toCollection().primaryKeys());
    for (const map of await this.maps()) {
      if (map.complete && !map.tileKeys.every((k) => stored.has(k))) {
        await this.mapRows.update(map.id, { complete: false });
      }
    }
  }

  /** Beim Abmelden: Die Karten bleiben, ihre Namen nicht. */
  async clearNames() {
    await this.mapRows.toCollection().modify((map) => {
      map.name = "Gespeicherte Karte";
    });
  }
}

let shared: OfflineStore | undefined;
export const offlineStore = () => (shared ??= new OfflineStore());

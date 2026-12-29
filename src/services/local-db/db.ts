import Dexie, { type Table } from "dexie";
import type { Database } from "../supabase/database.types";

export const SYNCED_TABLES = [
  "profiles",
  "trips",
  "trip_members",
  "trip_regions",
  "places",
  "trip_days",
  "trip_places",
  "place_user_data",
  "accommodations",
  "sources",
  "routes",
  "route_stops",
  "activities",
  "bookings",
  "expenses",
  "expense_shares",
  "notes",
  "journal_entries",
  "media",
] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

export type Row<T extends SyncedTable> = Database["public"]["Tables"][T]["Row"];
export type AnyRow = { id: string; [column: string]: unknown };

export interface Operation {
  seq?: number;
  id: string;
  table: SyncedTable;
  record_id: string;
  action: "insert" | "update";
  base_version: number | null;
  /** Werte für den Server. */
  fields: Record<string, unknown>;
  /** Dieselben Werte in der Form, in der sie lokal liegen. */
  local: Record<string, unknown>;
  /** Werte der geänderten Felder vor der Änderung, für das Zusammenführen. */
  before: Record<string, unknown>;
  status: "pending" | "sending" | "conflict" | "failed";
  server?: AnyRow;
  reason?: string;
}

/** Eine Datenbank je Benutzer: Daten verschiedener Konten mischen sich nie. */
export class LocalDb extends Dexie {
  outbox!: Table<Operation, number>;
  meta!: Table<{ key: string; value: unknown }, string>;

  constructor(userId: string) {
    super(`travel-${userId}`);
    this.version(1).stores({
      ...Object.fromEntries(SYNCED_TABLES.map((t) => [t, "id"])),
      outbox: "++seq, record_id",
      meta: "key",
    });
  }

  rows(table: SyncedTable): Table<AnyRow, string> {
    return this.table(table);
  }
}

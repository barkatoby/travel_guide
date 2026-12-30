import { emitDataChanged } from "@/lib/data-events";
import { LocalDb, type LocalFile, type Operation } from "../local-db/db";
import { DataError, toDataError } from "../data/errors";
import { flushFiles } from "./files";
import { SyncEngine, type Change } from "./engine";
import { supabaseTransport } from "./transport";

/** Die lokale Datenbank und der Abgleich des angemeldeten Benutzers. */

export interface SyncStatus {
  syncing: boolean;
  /** Meldung des letzten fehlgeschlagenen Versuchs. */
  error: string | null;
  lastSync: string | null;
  pending: number;
  problems: number;
  /** Fotos, die noch hochgeladen werden. */
  uploads: number;
  hasData: boolean;
}

const INITIAL: SyncStatus = {
  syncing: false,
  error: null,
  lastSync: null,
  pending: 0,
  problems: 0,
  uploads: 0,
  hasData: false,
};
const FIRST_SYNC_TIMEOUT_MS = 6000;
const INTERVAL_MS = 60_000;

let engine: SyncEngine | null = null;
let ready: Promise<void> = Promise.resolve();
let status = INITIAL;
let stop = () => {};
const listeners = new Set<() => void>();

export const getStatus = () => status;
export const initialStatus = () => INITIAL;
export function subscribeStatus(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

async function refreshStatus(change: Partial<SyncStatus> = {}) {
  if (!engine) return;
  const [open, lastSync, uploads] = await Promise.all([
    engine.db.outbox.toArray(),
    engine.db.meta.get("lastSync"),
    engine.db.files.filter((f) => f.state === "upload").count(),
  ]);
  const problem = (op: Operation) =>
    op.status === "conflict" || op.status === "failed";
  status = {
    ...status,
    ...change,
    pending: open.filter((op) => !problem(op)).length,
    problems: open.filter(problem).length,
    uploads,
    lastSync: (lastSync?.value as string) ?? null,
    hasData: !!lastSync,
  };
  listeners.forEach((listener) => listener());
}

/** Gleicht ab. Fehler stehen danach im Status und werden weitergereicht. */
export async function syncNow(options?: { full?: boolean }) {
  if (!engine) return;
  await refreshStatus({ syncing: true });
  try {
    await engine.sync(options);
    await flushFiles(engine);
    await refreshStatus({ syncing: false, error: null });
  } catch (error) {
    await refreshStatus({
      syncing: false,
      error: toDataError(error as Error).message,
    });
    throw error;
  }
}

const trySync = (options?: { full?: boolean }) =>
  syncNow(options).catch(() => {});

export function startSession(userId: string) {
  if (engine?.db.name === `travel-${userId}`) return;
  stopSession();
  engine = new SyncEngine(new LocalDb(userId), supabaseTransport, userId);
  status = INITIAL;

  const current = engine;
  // Online wartet das erste Lesen auf den Abgleich, offline gar nicht.
  ready = current.recover().then(async () => {
    await refreshStatus();
    if (!navigator.onLine) return;
    await Promise.race([
      trySync({ full: true }),
      new Promise((resolve) => setTimeout(resolve, FIRST_SYNC_TIMEOUT_MS)),
    ]);
  });

  const resume = () => {
    if (document.visibilityState === "visible") trySync();
  };
  const offline = () => refreshStatus();
  window.addEventListener("online", resume);
  window.addEventListener("offline", offline);
  document.addEventListener("visibilitychange", resume);
  const timer = setInterval(resume, INTERVAL_MS);
  stop = () => {
    window.removeEventListener("online", resume);
    window.removeEventListener("offline", offline);
    document.removeEventListener("visibilitychange", resume);
    clearInterval(timer);
  };
}

export function stopSession() {
  stop();
  engine?.db.close();
  engine = null;
}

/** Beim Abmelden werden die Daten auf dem Gerät gelöscht. */
export async function deleteLocalData(userId: string) {
  const db = new LocalDb(userId);
  if (engine?.db.name === db.name) stopSession();
  await db.delete();
}

function current(): SyncEngine {
  if (!engine) throw new DataError("Nicht angemeldet.");
  return engine;
}

/** Lokale Datenbank zum Lesen, nach dem ersten Laden. */
export async function localDb(): Promise<LocalDb> {
  const db = current().db;
  await ready;
  if (!(await db.meta.get("lastSync"))) {
    // Noch nie abgeglichen: noch einmal versuchen, sonst ehrlich scheitern.
    await trySync({ full: true });
    if (!(await db.meta.get("lastSync"))) {
      throw new DataError(
        status.error ?? "Auf diesem Gerät sind noch keine Daten gespeichert.",
      );
    }
  }
  return db;
}

/**
 * Speichert auf dem Gerät. Online wird sofort übertragen und eine Ablehnung
 * als Fehler gemeldet; offline wartet die Änderung in der Warteschlange.
 */
export async function save(changes: Change[]) {
  if (changes.length === 0) return;
  await localDb();
  const target = current();
  const ids = new Set(await target.write(changes));
  await refreshStatus();
  if (!navigator.onLine) return;
  try {
    await syncNow();
  } catch {
    return; // Bleibt in der Warteschlange.
  }
  const rejected = await target.db.outbox
    .filter((op) => ids.has(op.id) && op.status === "failed")
    .toArray();
  if (rejected.length === 0) return;
  await target.db.outbox.bulkDelete(rejected.map((op) => op.seq!));
  await trySync({ full: true });
  throw toDataError({ message: rejected[0].reason });
}

/** Für Abläufe, die nur der Server ausführen kann. */
export async function online<T>(action: () => Promise<T>): Promise<T> {
  if (!navigator.onLine) {
    throw new DataError("Dafür brauchst du eine Verbindung.");
  }
  const result = await action();
  await trySync({ full: true });
  return result;
}

export const openOperations = async () => current().db.outbox.toArray();

export async function resolveConflict(seq: number, keep: "mine" | "server") {
  await current().resolve(seq, keep);
  await refreshStatus();
  emitDataChanged();
}

export async function discardOperation(seq: number) {
  await current().discard(seq);
  await refreshStatus();
}

/** Legt eine Bilddatei auf dem Gerät ab; hochgeladen wird beim Abgleich. */
export async function putFile(file: LocalFile) {
  const db = await localDb();
  await db.files.put(file);
  await refreshStatus();
}

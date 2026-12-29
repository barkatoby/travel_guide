import { useSyncExternalStore } from "react";
import { emitDataChanged } from "@/lib/data-events";
import { openArchive, type Archive } from "@/services/maps/offline/archive";
import {
  download,
  planDownload,
  type Plan,
} from "@/services/maps/offline/download";
import { offlineStore, type OfflineMap } from "@/services/maps/offline/store";
import { mapProvider } from "@/services/maps/provider";

/** Höchstens ein Laden zur Zeit; der Stand überlebt den Seitenwechsel. */

export interface Running {
  name: string;
  done: number;
  total: number;
}

export interface State {
  running: Running | null;
  error: string | null;
}

export type MapMeta = Parameters<typeof download>[2];

const IDLE: State = { running: null, error: null };
let state = IDLE;
let current: {
  id: string;
  controller: AbortController;
  done: Promise<void>;
} | null = null;
let archive: Archive | null = null;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useDownload = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => IDLE,
  );

const source = () => (archive ??= openArchive(mapProvider.archiveUrl));

export async function plan(
  keys: Set<number>,
  options?: Parameters<typeof planDownload>[3],
) {
  try {
    return await planDownload(offlineStore(), source(), keys, options);
  } catch (error) {
    // pmtiles merkt sich auch Fehlschläge; beim nächsten Versuch neu öffnen.
    archive = null;
    throw error;
  }
}

/** Voller Speicher steckt bei Dexie oft in `inner` oder `failures`. */
function quotaExceeded(error: unknown, depth = 0): boolean {
  if (!error || typeof error !== "object" || depth > 3) return false;
  const { name, inner, failures } = error as {
    name?: string;
    inner?: unknown;
    failures?: unknown[];
  };
  return (
    name === "QuotaExceededError" ||
    quotaExceeded(inner, depth + 1) ||
    !!failures?.some((failure) => quotaExceeded(failure, depth + 1))
  );
}

const message = (error: unknown) =>
  quotaExceeded(error)
    ? "Der Speicher des Geräts ist voll. Lösche eine Karte und versuche es noch einmal."
    : "Die Karte ließ sich nicht vollständig laden. Beim nächsten Versuch geht es bei den fehlenden Teilen weiter.";

export function startDownload(map: MapMeta, planned: Plan) {
  if (current) return;
  const controller = new AbortController();
  const running = { name: map.name, done: 0, total: planned.bytes };
  set({ running, error: null });
  const run = async () => {
    try {
      // Bittet den Browser, die Karten nicht von selbst zu räumen.
      await navigator.storage?.persist?.();
      await download(offlineStore(), source(), map, planned, {
        signal: controller.signal,
        onProgress: (done, total) =>
          set({ running: { ...running, done, total }, error: null }),
      });
      set(IDLE);
    } catch (error) {
      archive = null;
      set({
        running: null,
        error: controller.signal.aborted ? null : message(error),
      });
    } finally {
      current = null;
      emitDataChanged();
    }
  };
  current = { id: map.id, controller, done: run() };
}

/** Kehrt zurück, wenn nichts mehr geschrieben wird. */
export async function cancelDownload() {
  current?.controller.abort();
  await current?.done;
}

export const dismissError = () => set(IDLE);

export async function deleteMap(id: OfflineMap["id"]) {
  if (current?.id === id) await cancelDownload();
  await offlineStore().deleteMap(id);
  emitDataChanged();
}

export function formatSize(bytes: number) {
  const mb = bytes / 1_000_000;
  return `${mb.toLocaleString("de-DE", { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`;
}

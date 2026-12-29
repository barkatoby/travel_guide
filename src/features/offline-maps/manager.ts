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
let controller: AbortController | null = null;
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

export const plan = (
  keys: Set<number>,
  options?: Parameters<typeof planDownload>[3],
) => planDownload(offlineStore(), source(), keys, options);

function message(error: unknown) {
  const name = (error as Error).name;
  if (name === "QuotaExceededError") {
    return "Der Speicher des Geräts ist voll. Lösche eine Karte und versuche es noch einmal.";
  }
  if (name === "AbortError") return null;
  return "Die Karte ließ sich nicht vollständig laden. Beim nächsten Versuch geht es bei den fehlenden Teilen weiter.";
}

export async function startDownload(map: MapMeta, planned: Plan) {
  if (controller) return;
  controller = new AbortController();
  const running = { name: map.name, done: 0, total: planned.bytes };
  set({ running, error: null });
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
    set({ running: null, error: message(error) });
  } finally {
    controller = null;
    emitDataChanged();
  }
}

export const cancelDownload = () => controller?.abort();

export async function deleteMap(id: OfflineMap["id"]) {
  await offlineStore().deleteMap(id);
  emitDataChanged();
}

export function formatSize(bytes: number) {
  const mb = bytes / 1_000_000;
  return `${mb.toLocaleString("de-DE", { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`;
}

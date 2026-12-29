import { offlineStore } from "@/services/maps/offline/store";
import { localDb } from "@/services/sync/session";

export interface Check {
  label: string;
  ok: boolean;
  /** Was zu tun ist, wenn etwas fehlt. */
  hint: string;
}

const cached = async (path: string) =>
  !!(await caches.match(path, { ignoreSearch: true }).catch(() => undefined));

/**
 * Prüft, ob alles auf dem Gerät liegt, was ohne Netz gebraucht wird
 * (Lastenheft 5.5). Ersetzt nicht den Versuch im Flugmodus.
 */
export async function testOffline(): Promise<Check[]> {
  const store = offlineStore();
  await store.verify();
  const maps = await store.maps();
  const data = await localDb()
    .then((db) => db.meta.get("lastSync"))
    .catch(() => undefined);
  const app =
    !!navigator.serviceWorker?.controller && (await cached("/offline"));
  const assets =
    (await cached("/basemap/sprites/light.json")) &&
    (await cached("/basemap/fonts/Noto%20Sans%20Regular/0-255.pbf"));
  return [
    {
      label: "App startet ohne Netz",
      ok: app,
      hint: "Lade die Seite einmal neu, solange du online bist.",
    },
    {
      label: "Reisedaten gespeichert",
      ok: !!data,
      hint: "Gleiche einmal ab, solange du online bist.",
    },
    {
      label: "Schrift und Symbole der Karte",
      ok: assets,
      hint: "Lade die Seite einmal neu, solange du online bist.",
    },
    {
      label: "Offline-Karten vollständig",
      ok: maps.length > 0 && maps.every((m) => m.complete),
      hint:
        maps.length === 0
          ? "Noch keine Karte geladen."
          : "Aktualisiere die unvollständige Karte.",
    },
  ];
}

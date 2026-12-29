import type { Bounds } from "@/domain/geo";
import {
  areaTiles,
  regionTiles,
  routeTiles,
  type Leg,
} from "@/domain/offline-maps";
import type { Coordinates } from "@/domain/places";
import type { Plan } from "@/services/maps/offline/download";
import { offlineStore, type OfflineMap } from "@/services/maps/offline/store";
import { formatSize, plan, type MapMeta } from "./manager";

export type Request =
  | { kind: "trip"; tripId: string; name: string; legs: Leg[] }
  | { kind: "area" }
  | { kind: "region"; bounds: Bounds }
  | { kind: "update"; map: OfflineMap; legs?: Leg[] };

export interface Jump {
  key: string;
  label: string;
}

export interface Prepared {
  map: MapMeta;
  plan: Plan;
  jumps: Jump[];
}

export function currentPosition(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    const fail = () =>
      reject(new Error("Der Standort lässt sich nicht bestimmen."));
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      fail,
      { timeout: 10_000 },
    );
  });
}

const date = () => new Date().toLocaleDateString("de-DE");

/** Ermittelt Kacheln und Größe, ohne schon etwas zu laden. */
export async function prepare(
  request: Request,
  skipped?: string[],
): Promise<Prepared> {
  if (request.kind === "area") {
    const center = await currentPosition();
    return {
      map: {
        id: `area:${Date.now()}`,
        kind: "area",
        name: `Umgebung vom ${date()}`,
        center,
      },
      plan: await plan(areaTiles(center)),
      jumps: [],
    };
  }
  if (request.kind === "region") {
    const tiles = regionTiles(request.bounds);
    if (!tiles) {
      throw new Error(
        "Der Ausschnitt ist zu groß. Zoome näher heran und versuche es noch einmal.",
      );
    }
    return {
      map: {
        id: `region:${Date.now()}`,
        kind: "region",
        name: `Ausschnitt vom ${date()}`,
        bounds: request.bounds,
      },
      plan: await plan(tiles),
      jumps: [],
    };
  }

  const old =
    request.kind === "update"
      ? request.map
      : await offlineStore().getMap(`trip:${request.tripId}`);
  const skip = skipped ?? old?.skipped ?? [];
  const legs = request.legs ?? [];
  const meta: MapMeta =
    request.kind === "update"
      ? {
          id: request.map.id,
          kind: request.map.kind,
          name: request.map.name,
          tripId: request.map.tripId,
          center: request.map.center,
          bounds: request.map.bounds,
          skipped: skip,
        }
      : {
          id: `trip:${request.tripId}`,
          kind: "trip",
          name: request.name,
          tripId: request.tripId,
          skipped: skip,
        };
  const tiles = routeTiles(legs, skip);
  const planned = await plan(tiles, {
    mapId: meta.id,
    refresh: request.kind === "update",
  });
  // Je lange Etappe: wie viel nur ihretwegen dazukommt.
  const sizes = new Map(planned.refs.map((r) => [r.key, r.length]));
  const jumps: Jump[] = [];
  const long = new Map(legs.filter((l) => l.jump).map((l) => [l.key, l]));
  for (const leg of long.values()) {
    const off = skip.includes(leg.key);
    const without = off ? tiles : routeTiles(legs, [...skip, leg.key]);
    let bytes = 0;
    for (const [key, length] of sizes) if (!without.has(key)) bytes += length;
    jumps.push({
      key: leg.key,
      label: `${leg.fromName} nach ${leg.toName} mitladen${off || !bytes ? "" : ` (${formatSize(bytes)})`}`,
    });
  }
  return { map: meta, plan: planned, jumps };
}

/** Wann unterwegs getankt werden sollte, aus Strecke, Verbrauch und Tank. */
import { distanceMeters } from "./geo";
import type { Coordinates } from "./places";

/** Spätestens bei diesem Rest im Tank wird getankt. */
const RESERVE_SHARE = 0.25;

export interface FuelData {
  consumption?: number | null;
  tankL?: number | null;
}

export interface FuelDay {
  dayId: string;
  meters: number;
  path: Coordinates[];
  /** Gefahren: zählt mit, braucht aber keinen Hinweis mehr. */
  done?: boolean;
}

export interface FuelStop {
  /** Kilometer des Tages bis zum Stopp, in Metern. */
  meters: number;
  /** Stelle auf der Linie, um die nach Tankstellen gesucht wird. */
  point: Coordinates | null;
}

/** Reichweite mit vollem Tank und Strecke bis zum Tankstopp. */
export function fuelRange(data: FuelData | null | undefined) {
  if (!data?.consumption || !data.tankL) return null;
  const fullM = Math.round((data.tankL / data.consumption) * 100_000);
  return { fullM, stopM: Math.round(fullM * (1 - RESERVE_SHARE)) };
}

/** Punkt nach dem Anteil `share` der Linienlänge. */
function along(path: Coordinates[], share: number): Coordinates | null {
  if (path.length === 0) return null;
  const steps = path.slice(1).map((p, i) => distanceMeters(path[i], p));
  let rest = steps.reduce((sum, m) => sum + m, 0) * share;
  for (const [i, step] of steps.entries()) {
    if (step > 0 && rest <= step) {
      const t = rest / step;
      const [a, b] = [path[i], path[i + 1]];
      return {
        lat: a.lat + (b.lat - a.lat) * t,
        lng: a.lng + (b.lng - a.lng) * t,
      };
    }
    rest -= step;
  }
  return path[path.length - 1];
}

/** Tankstopps je Reisetag; die Reise beginnt mit vollem Tank. */
export function fuelPlan(
  days: FuelDay[],
  data: FuelData | null | undefined,
): Map<string, FuelStop[]> {
  const plan = new Map<string, FuelStop[]>();
  const range = fuelRange(data);
  if (!range) return plan;
  let since = 0;
  for (const day of days) {
    if (day.meters <= 0) continue;
    const stops: FuelStop[] = [];
    let at = range.stopM - since;
    while (at < day.meters) {
      stops.push({ meters: at, point: along(day.path, at / day.meters) });
      at += range.stopM;
    }
    since = range.stopM - (at - day.meters);
    if (stops.length && !day.done) plan.set(day.dayId, stops);
  }
  return plan;
}

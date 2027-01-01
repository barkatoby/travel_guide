/** Kennzahlen des Reise-Dashboards. Datumswerte sind ISO-Strings. */
import type { Progress } from "./overview";

/** Reisetage, die noch vor einem liegen, unterwegs einschließlich heute. */
export const daysLeft = (progress: Progress) =>
  progress.today ? progress.remaining + 1 : progress.remaining;

/**
 * Bisher gefahren: abgehakte Etappen mit ihrer Länge, sonst die geplante Länge
 * der vergangenen Tage.
 */
export function drivenMeters(
  legs: { dayId: string; date: string; meters: number }[],
  driven: { dayId: string; meters: number }[],
  today: string,
): number {
  const actual = new Map(driven.map((d) => [d.dayId, d.meters]));
  return legs.reduce(
    (sum, leg) =>
      sum + (actual.get(leg.dayId) ?? (leg.date < today ? leg.meters : 0)),
    0,
  );
}

/** Länder der Reise und ihrer Orte; bereist zählt erst ein vergangener Tag. */
export function tripCountries(
  tripCodes: string[],
  days: { date: string; codes: (string | null | undefined)[] }[],
  today: string,
): { code: string; visited: boolean }[] {
  const clean = (codes: (string | null | undefined)[]) =>
    codes.flatMap((c) => (c?.trim() ? [c.trim().toUpperCase()] : []));
  const visited = new Set(
    days.filter((d) => d.date < today).flatMap((d) => clean(d.codes)),
  );
  const all = new Set([
    ...clean(tripCodes),
    ...days.flatMap((d) => clean(d.codes)),
  ]);
  return [...all].map((code) => ({ code, visited: visited.has(code) }));
}

/** Eine leere Liste ist noch nicht erledigt. */
export const packingDone = (items: { done: boolean }[]) =>
  items.length > 0 && items.every((i) => i.done);

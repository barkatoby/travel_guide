/** Fachregeln zu Reisen und Reisetagen. Datumswerte sind ISO-Strings (JJJJ-MM-TT). */
export const TRIP_PHASES = ["active", "upcoming", "undated", "past"] as const;
export type TripPhase = (typeof TRIP_PHASES)[number];

export const PHASE_LABELS: Record<TripPhase, string> = {
  active: "Unterwegs",
  upcoming: "Kommend",
  undated: "Ohne Termin",
  past: "Vergangen",
};

export interface DatedTrip {
  start_date: string | null;
  end_date: string | null;
}

export function tripPhase(trip: DatedTrip, today: string): TripPhase {
  const start = trip.start_date ?? trip.end_date;
  const end = trip.end_date ?? trip.start_date;
  if (!start || !end) return "undated";
  if (end < today) return "past";
  return start > today ? "upcoming" : "active";
}

/** Laufende zuerst, dann nach Beginn; vergangene absteigend. */
export function sortTrips<T extends DatedTrip>(trips: T[], today: string): T[] {
  return [...trips].sort((a, b) => {
    const pa = tripPhase(a, today);
    const pb = tripPhase(b, today);
    if (pa !== pb) return TRIP_PHASES.indexOf(pa) - TRIP_PHASES.indexOf(pb);
    const order = (a.start_date ?? "").localeCompare(b.start_date ?? "");
    return pa === "past" ? -order : order;
  });
}

/** Laufende oder nächste Reise; vergangene zählen nicht. */
export function currentTrip<T extends DatedTrip>(
  trips: T[],
  today: string,
): T | undefined {
  const first = sortTrips(trips, today)[0];
  return first && tripPhase(first, today) !== "past" ? first : undefined;
}

const DAY_MS = 86_400_000;
/** Längste Spanne, für die Reisetage am Stück angelegt werden. */
export const MAX_GENERATED_DAYS = 366;

export function datesBetween(start: string, end: string): string[] {
  const from = Date.parse(`${start}T00:00:00Z`);
  const to = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to) || to < from) return [];
  const count = Math.min((to - from) / DAY_MS + 1, MAX_GENERATED_DAYS);
  return Array.from({ length: count }, (_, i) =>
    new Date(from + i * DAY_MS).toISOString().slice(0, 10),
  );
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

/** Heutiges Datum in der Zeitzone des Geräts. */
export function localToday(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Verschiebt ein Element um eine Stelle; an den Rändern bleibt die Liste gleich. */
export function moveItem<T>(items: T[], index: number, offset: -1 | 1): T[] {
  const target = index + offset;
  if (index < 0 || index >= items.length || target < 0) return items;
  if (target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

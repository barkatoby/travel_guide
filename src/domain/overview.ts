/** Kennzahlen der Reise-Übersicht. Datumswerte sind ISO-Strings (JJJJ-MM-TT). */
import { pathLength } from "./geo";
import type { Coordinates } from "./places";
import { datesBetween, tripPhase, type DatedTrip } from "./trips";

export interface Progress {
  phase: ReturnType<typeof tripPhase>;
  /** Anzahl der Reisetage; 0, wenn die Reise keinen Termin hat. */
  total: number;
  /** Laufender Reisetag ab 1, nur unterwegs. */
  today: number | null;
  daysUntilStart: number | null;
  /** Tage nach heute. */
  remaining: number;
}

const span = (from: string, to: string) => datesBetween(from, to).length;

export function tripProgress(trip: DatedTrip, today: string): Progress {
  const phase = tripPhase(trip, today);
  const start = trip.start_date ?? trip.end_date;
  const end = trip.end_date ?? trip.start_date;
  if (!start || !end) {
    return {
      phase,
      total: 0,
      today: null,
      daysUntilStart: null,
      remaining: 0,
    };
  }
  const total = span(start, end);
  const day = phase === "active" ? span(start, today) : null;
  return {
    phase,
    total,
    today: day,
    daysUntilStart: phase === "upcoming" ? span(today, start) - 1 : null,
    remaining: day ? total - day : phase === "upcoming" ? total : 0,
  };
}

export interface RouteDay {
  id: string;
  date: string;
  start_place_id: string | null;
  end_place_id: string | null;
  overnight_place_id: string | null;
}

export interface Leg {
  dayId: string;
  date: string;
  fromId: string | null;
  toId: string | null;
  /** Luftlinie über alle Stationen des Tages; die Fahrstrecke ist länger. */
  meters: number;
  /** Stationen mit Koordinaten, für die Linie auf der Karte. */
  points: Coordinates[];
}

/**
 * Etappen in der Reihenfolge der Tage. Ein Tag ohne eigenen Start beginnt dort,
 * wo der vorige endete.
 */
export function dayLegs(
  days: RouteDay[],
  stops: { dayId: string | null; placeId: string; status?: string }[],
  coordinates: Map<string, Coordinates | null>,
): Leg[] {
  let last: string | null = null;
  return days.map((day) => {
    const ids = [
      day.start_place_id ?? last,
      ...stops
        .filter((s) => s.dayId === day.id && s.status !== "discarded")
        .map((s) => s.placeId),
      day.end_place_id,
      day.overnight_place_id,
    ].filter((id): id is string => !!id);
    const points = ids.flatMap((id) => coordinates.get(id) ?? []);
    const fromId = ids[0] ?? null;
    const toId = ids.at(-1) ?? null;
    last = toId ?? last;
    return {
      dayId: day.id,
      date: day.date,
      fromId,
      toId,
      meters: pathLength(points),
      points,
    };
  });
}

/** Orte, an denen die Reise nacheinander ankommt, ohne direkte Wiederholung. */
export function stations(legs: Leg[]): string[] {
  const ids = legs.flatMap((leg, i) =>
    i === 0 ? [leg.fromId, leg.toId] : [leg.toId],
  );
  return ids.filter((id, i): id is string => !!id && id !== ids[i - 1]);
}

/** Ziel von heute, sonst das der nächsten Etappe. */
export function nextDestination(legs: Leg[], today: string): string | null {
  return (
    legs.find((l) => l.date >= today && l.toId && l.toId !== l.fromId)?.toId ??
    null
  );
}

export const metersUntil = (legs: Leg[], date: string) =>
  legs.reduce((sum, l) => sum + (l.date <= date ? l.meters : 0), 0);

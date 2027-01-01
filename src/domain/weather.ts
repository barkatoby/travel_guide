/** Wetterdaten und ihre Zuordnung zu den Stationen einer Reise. */
import type { Leg } from "./overview";
import type { Coordinates } from "./places";

/** Werte eines Tages am Ort, in dessen Zeitzone. */
export interface DayWeather {
  date: string;
  /** Wettercode nach WMO 4677, wie ihn der Dienst liefert. */
  code: number | null;
  minC: number | null;
  maxC: number | null;
  precipitationMm: number | null;
  uvIndex: number | null;
  gustsMs: number | null;
  windMs: number | null;
}

const CONDITIONS: [codes: number[], text: string][] = [
  [[0], "Klar"],
  [[1], "Überwiegend klar"],
  [[2], "Teilweise bewölkt"],
  [[3], "Bedeckt"],
  [[45, 48], "Nebel"],
  [[51, 53, 55], "Nieselregen"],
  [[56, 57], "Gefrierender Nieselregen"],
  [[61], "Leichter Regen"],
  [[63], "Regen"],
  [[65], "Starker Regen"],
  [[66, 67], "Gefrierender Regen"],
  [[71, 73, 75, 77], "Schneefall"],
  [[80, 81, 82], "Regenschauer"],
  [[85, 86], "Schneeschauer"],
  [[95, 96, 99], "Gewitter"],
];

export const conditionLabel = (code: number | null) =>
  CONDITIONS.find(([codes]) => code !== null && codes.includes(code))?.[1] ??
  "Unbekannt";

export interface Station {
  placeId: string;
  coordinates: Coordinates;
  /** Reisetag der Ankunft; der nächste ab heute, sonst der erste. */
  date: string;
}

/** Orte, an denen ein Reisetag endet, jeder einmal und in Reisereihenfolge. */
export function weatherStations(
  legs: Leg[],
  coordinates: Map<string, Coordinates | null>,
  today: string,
): Station[] {
  const found = new Map<string, Station>();
  for (const leg of legs) {
    const at = leg.toId && coordinates.get(leg.toId);
    if (!at) continue;
    const known = found.get(leg.toId!);
    if (known && !(known.date < today && leg.date >= today)) continue;
    found.set(leg.toId!, {
      placeId: leg.toId!,
      coordinates: at,
      date: leg.date,
    });
  }
  return [...found.values()];
}

/**
 * Der Tag, den die Übersicht für eine Station zeigt: der Reisetag, sobald die
 * Vorhersage so weit reicht, sonst heute.
 */
export function dayFor(
  days: DayWeather[],
  travelDate: string,
): { day: DayWeather; isTravelDay: boolean } | null {
  const travel = days.find((d) => d.date === travelDate);
  if (travel) return { day: travel, isTravelDay: true };
  return days[0] ? { day: days[0], isTravelDay: false } : null;
}

/** Für die Anzeige: ab heute in Reisereihenfolge, Vergangenes am Ende. */
export const fromToday = <T extends { date: string }>(
  list: T[],
  today: string,
): T[] =>
  [...list].sort(
    (a, b) =>
      Number(a.date < today) - Number(b.date < today) ||
      a.date.localeCompare(b.date),
  );

/**
 * Umstellen von Reisetagen. Die Daten der Tage bleiben, ihr Inhalt wandert:
 * So gibt es nie zwei Tage mit demselben Datum.
 */
export interface DayContent {
  title: string | null;
  notes: string | null;
  start_place_id: string | null;
  end_place_id: string | null;
  overnight_place_id: string | null;
  rain_place_id: string | null;
  avoid_ferries: boolean;
  use_unpaved: boolean;
  route_profile: string | null;
  /** Zwischenstopps in ihrer Reihenfolge. */
  stops: string[];
  activities: string[];
}

export const emptyDay = (): DayContent => ({
  title: null,
  notes: null,
  start_place_id: null,
  end_place_id: null,
  overnight_place_id: null,
  rain_place_id: null,
  avoid_ferries: false,
  use_unpaved: false,
  route_profile: null,
  stops: [],
  activities: [],
});

export function swapDays(days: DayContent[], index: number, offset: -1 | 1) {
  const other = index + offset;
  if (!days[index] || !days[other]) return days;
  const next = [...days];
  [next[index], next[other]] = [next[other], next[index]];
  return next;
}

/** Leerer Tag vor `index`; alles danach rückt einen Tag nach hinten. */
export function insertDay(days: DayContent[], index: number) {
  return [...days.slice(0, index), emptyDay(), ...days.slice(index)];
}

/** Ab `stop` beginnt ein neuer Tag, mit Ziel und Übernachtung des alten. */
export function splitDay(days: DayContent[], index: number, stop: number) {
  const day = days[index];
  if (!day || stop < 1 || stop >= day.stops.length) return days;
  const first: DayContent = {
    ...day,
    end_place_id: null,
    overnight_place_id: null,
    stops: day.stops.slice(0, stop),
  };
  const second: DayContent = {
    ...emptyDay(),
    avoid_ferries: day.avoid_ferries,
    use_unpaved: day.use_unpaved,
    route_profile: day.route_profile,
    end_place_id: day.end_place_id,
    overnight_place_id: day.overnight_place_id,
    stops: day.stops.slice(stop),
  };
  return [...days.slice(0, index), first, second, ...days.slice(index + 1)];
}

const join = (a: string | null, b: string | null, separator: string) =>
  [a, b].filter(Boolean).join(separator) || null;

/** Der folgende Tag geht in `index` auf; alles danach rückt nach vorn. */
export function mergeWithNext(days: DayContent[], index: number) {
  const day = days[index];
  const after = days[index + 1];
  if (!day || !after) return days;
  const merged: DayContent = {
    title: join(day.title, after.title, " / "),
    notes: join(day.notes, after.notes, "\n\n"),
    start_place_id: day.start_place_id ?? after.start_place_id,
    end_place_id: after.end_place_id ?? day.end_place_id,
    overnight_place_id: after.overnight_place_id ?? day.overnight_place_id,
    rain_place_id: day.rain_place_id ?? after.rain_place_id,
    avoid_ferries: day.avoid_ferries || after.avoid_ferries,
    use_unpaved: day.use_unpaved || after.use_unpaved,
    route_profile: day.route_profile ?? after.route_profile,
    stops: [...day.stops, ...after.stops],
    activities: [...day.activities, ...after.activities],
  };
  return [...days.slice(0, index), merged, ...days.slice(index + 2)];
}

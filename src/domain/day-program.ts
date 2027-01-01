/** Was an einem Reisetag ansteht: Aktivitäten und Buchungen. */
export interface ProgramEntry {
  title: string;
  trip_day_id: string | null;
  starts_at: string | null;
  status?: string;
}

export function dayProgram<T extends ProgramEntry>(
  day: { id: string; date: string },
  entries: T[],
  localDate: (iso: string) => string,
): T[] {
  return entries
    .filter(
      (e) =>
        e.status !== "cancelled" &&
        (e.trip_day_id
          ? e.trip_day_id === day.id
          : !!e.starts_at && localDate(e.starts_at) === day.date),
    )
    .sort(
      (a, b) =>
        (a.starts_at ?? "9999").localeCompare(b.starts_at ?? "9999") ||
        a.title.localeCompare(b.title, "de"),
    );
}

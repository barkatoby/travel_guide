import { dayProgram } from "@/domain/day-program";
import {
  ACTIVITY_KINDS,
  BOOKING_KINDS,
  BOOKING_STATUS,
  label as kindLabel,
} from "@/domain/travel-modules";
import { localToday } from "@/domain/trips";
import { formatTime } from "@/lib/format";
import type { Activity, Booking } from "@/services/data/modules";

/** Was für den Tag geplant ist: Notiz, Aktivitäten und Buchungen. */
export function DayProgram({
  day,
  dayLabel,
  activities,
  bookings,
}: {
  day: { id: string; date: string; notes: string | null };
  dayLabel: string;
  activities: Activity[];
  bookings: Booking[];
}) {
  const localDate = (iso: string) => localToday(new Date(iso));
  const entries = dayProgram(
    day,
    [
      ...activities.map((a) => ({
        ...a,
        detail: kindLabel(ACTIVITY_KINDS, a.kind),
        status: undefined,
      })),
      ...bookings.map((b) => ({
        ...b,
        detail: `${kindLabel(BOOKING_KINDS, b.kind)}, ${BOOKING_STATUS[b.status].toLowerCase()}`,
      })),
    ],
    localDate,
  );
  if (!day.notes && entries.length === 0) return null;
  return (
    <section
      aria-label={`Programm ${dayLabel}`}
      className="mt-3 flex flex-col gap-2 rounded-lg bg-muted p-3 text-sm"
    >
      <h3 className="font-medium">Programm</h3>
      {day.notes && (
        <p className="max-w-prose break-words whitespace-pre-line">
          {day.notes}
        </p>
      )}
      {entries.length > 0 && (
        <ul className="flex flex-col gap-1">
          {entries.map((e) => (
            <li key={e.id} className="break-words">
              {e.starts_at && (
                <span className="font-medium">{formatTime(e.starts_at)} </span>
              )}
              {e.title}{" "}
              <span className="text-muted-foreground">({e.detail})</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

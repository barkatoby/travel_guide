import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { daySummary, type DayDistance } from "@/domain/routing";
import { formatDay, formatShortDay } from "@/lib/format";
import type { TripDay } from "@/services/data/itinerary";

/** Alle Tage auf einen Blick; ein Tipp öffnet den Tag. */
export function DayList({
  tripId,
  days,
  distances,
  names,
  today,
}: {
  tripId: string;
  days: TripDay[];
  distances: DayDistance[];
  names: Map<string, string>;
  today: string;
}) {
  return (
    <ol className="divide-y overflow-hidden rounded-2xl bg-card empty:hidden">
      {days.map((day, i) => {
        const leg = distances.find((d) => d.dayId === day.id);
        const route = [...new Set([leg?.fromId, leg?.toId])]
          .map((id) => id && names.get(id))
          .filter(Boolean)
          .join(" → ");
        return (
          <li key={day.id}>
            <Link
              href={`/reisen/${tripId}/planung?tag=${i + 1}`}
              aria-current={day.date === today ? "date" : undefined}
              className="flex items-center gap-3 p-4 hover:bg-accent aria-[current=date]:shadow-[inset_4px_0_var(--signal)]"
            >
              <div className="min-w-0 flex-1">
                <h2 className="text-lg break-words">
                  Tag {i + 1}
                  {day.title && `: ${day.title}`}
                </h2>
                <p className="text-sm break-words text-muted-foreground">
                  <time dateTime={day.date} title={formatDay(day.date)}>
                    {formatShortDay(day.date)}
                  </time>
                  {route && ` · ${route}`}
                </p>
                {leg && leg.meters > 0 && (
                  <p className="text-sm text-muted-foreground">
                    {daySummary(leg)}
                  </p>
                )}
              </div>
              <ChevronRight
                aria-hidden
                className="size-5 shrink-0 text-muted-foreground"
              />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

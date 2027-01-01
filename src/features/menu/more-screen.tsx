"use client";

import { Luggage, MapPinned, Settings } from "lucide-react";
import { LinkList } from "@/components/link-list";
import { ErrorState, Loading, PageHeader } from "@/components/states";
import { summarize } from "@/domain/budget";
import { doneCount } from "@/domain/checklist";
import { HOME_CURRENCY } from "@/domain/rates";
import { TRIP_AREAS, type TripArea } from "@/features/trips/trip-areas";
import { useCurrentTrip } from "@/features/trips/use-current-trip";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { listChecklist } from "@/services/data/checklist";
import { getBookedCosts } from "@/services/data/booked";
import { listExpenses } from "@/services/data/expenses";
import { listBookings } from "@/services/data/modules";
import type { TripWithRole } from "@/services/data/trips";

/** Stand je Bereich, soweit er sich in einer Zeile sagen lässt. */
async function notes(tripId: string) {
  const [expenses, bookings, packing, todos] = await Promise.all([
    listExpenses(tripId),
    listBookings(tripId),
    listChecklist(tripId, "packing"),
    listChecklist(tripId, "todo"),
  ]);
  const sum = summarize(expenses, HOME_CURRENCY);
  const requested = bookings.filter(
    (b) => b.status === "planned" || b.status === "requested",
  ).length;
  const open = todos.filter((t) => !t.done).length;
  const result: Partial<Record<TripArea, string>> = {};
  const booked = await getBookedCosts(bookings, expenses);
  const costs = sum.shared + sum.personal + booked.total;
  if (costs > 0) {
    result.budget = formatMoney(costs, HOME_CURRENCY);
  }
  if (requested) result.bookings = `${requested} offen`;
  if (packing.length) {
    result.packing = `${doneCount(packing)} von ${packing.length}`;
  }
  if (open) result.todo = `${open} ${open === 1 ? "Punkt" : "Punkte"}`;
  return result;
}

function TripSection({ trip }: { trip: TripWithRole }) {
  const query = useQuery(`notes:${trip.id}`, () => notes(trip.id));
  // Tagesplan und Orte stehen schon in der Leiste.
  const rows = TRIP_AREAS.filter(
    (a) => a.key !== "plan" && a.key !== "places",
  ).map((a) => ({
    href: `/reisen/${trip.id}${a.path}`,
    label: a.label,
    icon: a.icon,
    note: query.data?.[a.key],
  }));
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg break-words">{trip.name}</h2>
      <LinkList label="Diese Reise" rows={rows} />
    </section>
  );
}

export function MoreScreen() {
  const { data, trip, error, reload } = useCurrentTrip();
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <>
      <PageHeader title="Mehr" />
      {trip && <TripSection trip={trip} />}
      <section className="flex flex-col gap-2">
        <h2 className="text-lg">Allgemein</h2>
        <LinkList
          label="Allgemein"
          rows={[
            { href: "/reisen", label: "Alle Reisen", icon: Luggage },
            { href: "/orte", label: "Alle Orte", icon: MapPinned },
            { href: "/einstellungen", label: "Einstellungen", icon: Settings },
          ]}
        />
      </section>
    </>
  );
}

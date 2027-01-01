"use client";

import Link from "next/link";
import { EmptyState, ErrorState, Loading } from "@/components/states";
import { useUser } from "@/features/auth/session";
import { formatRange } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { getTrip, type TripWithRole } from "@/services/data/trips";
import { ROLE_LABELS } from "./roles";
import { TRIP_AREAS, type TripArea } from "./trip-areas";

/** Kopf einer Reise oder eines ihrer Bereiche; lädt sie samt eigener Rolle. */
export function TripFrame({
  tripId,
  tab,
  children,
}: {
  tripId: string;
  tab: "overview" | TripArea;
  children: (trip: TripWithRole, reload: () => void) => React.ReactNode;
}) {
  const user = useUser();
  const trip = useQuery(`trip:${tripId}`, () => getTrip(tripId, user.id));

  if (trip.error) {
    return <ErrorState error={trip.error} onRetry={trip.reload} />;
  }
  if (trip.data === undefined) return <Loading />;
  if (trip.data === null) {
    return (
      <EmptyState title="Reise nicht gefunden">
        <p>Sie wurde gelöscht, oder du bist kein Mitglied.</p>
        <Link href="/reisen" className="underline">
          Zu meinen Reisen
        </Link>
      </EmptyState>
    );
  }

  const { data } = trip;
  const area = TRIP_AREAS.find((a) => a.key === tab);
  return (
    <>
      <header className="border-b pb-3">
        <h1 className="break-words">{area?.label ?? data.name}</h1>
        <p className="mt-1 break-words text-muted-foreground">
          {area ? (
            <Link href={`/reisen/${tripId}`} className="underline">
              {data.name}
            </Link>
          ) : (
            formatRange(data.start_date, data.end_date)
          )}
          . Deine Rolle: {ROLE_LABELS[data.role]}
          {data.role === "viewer" && " (nur ansehen)"}
        </p>
      </header>
      {children(data, trip.reload)}
    </>
  );
}

"use client";

import { LinkList } from "@/components/link-list";
import { TRIP_AREAS } from "./trip-areas";
import { useCurrentTrip } from "./use-current-trip";

/**
 * Bereiche einer Reise, die nicht anstehend ist. Die anstehende erreicht man
 * über die Leiste und „Mehr“.
 */
export function TripAreaLinks({ tripId }: { tripId: string }) {
  const { data, trip } = useCurrentTrip();
  if (!data || trip?.id === tripId) return null;
  return (
    <LinkList
      label="Bereiche der Reise"
      rows={TRIP_AREAS.map((a) => ({
        href: `/reisen/${tripId}${a.path}`,
        label: a.label,
        icon: a.icon,
      }))}
    />
  );
}

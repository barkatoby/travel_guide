"use client";

import { currentTrip, localToday } from "@/domain/trips";
import { useUser } from "@/features/auth/session";
import { useQuery } from "@/lib/use-query";
import { listTrips } from "@/services/data/trips";

/** Alle Reisen und die laufende oder nächste darunter. */
export function useCurrentTrip() {
  const user = useUser();
  const trips = useQuery(`trips:${user.id}`, () => listTrips(user.id));
  return {
    ...trips,
    trip: trips.data && currentTrip(trips.data, localToday()),
  };
}

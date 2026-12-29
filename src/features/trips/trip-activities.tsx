"use client";

import { Activities } from "@/features/activities/activities";
import { TripFrame } from "./trip-frame";

export function TripActivities({ tripId }: { tripId: string }) {
  return (
    <TripFrame tripId={tripId} tab="activities">
      {(trip) => <Activities trip={trip} />}
    </TripFrame>
  );
}

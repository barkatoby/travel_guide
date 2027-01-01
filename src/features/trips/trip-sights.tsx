"use client";

import { canOnTrip } from "@/domain/trip-permissions";
import { Discover } from "@/features/places/discover";
import { TripFrame } from "./trip-frame";

export function TripSights({ tripId }: { tripId: string }) {
  return (
    <TripFrame tripId={tripId} tab="sights">
      {(trip) => (
        <Discover
          tripId={trip.id}
          canEdit={canOnTrip(trip.role, "trip:edit-content")}
        />
      )}
    </TripFrame>
  );
}

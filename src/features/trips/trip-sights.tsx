"use client";

import { canOnTrip } from "@/domain/trip-permissions";
import { SightList } from "@/features/places/sight-list";
import { TripFrame } from "./trip-frame";

export function TripSights({ tripId }: { tripId: string }) {
  return (
    <TripFrame tripId={tripId} tab="sights">
      {(trip) => (
        <SightList
          tripId={trip.id}
          canEdit={canOnTrip(trip.role, "trip:edit-content")}
        />
      )}
    </TripFrame>
  );
}

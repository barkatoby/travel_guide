"use client";

import { canOnTrip } from "@/domain/trip-permissions";
import { PlaceBrowser } from "@/features/places/place-browser";
import { TripFrame } from "./trip-frame";

export function TripPlaces({ tripId }: { tripId: string }) {
  return (
    <TripFrame tripId={tripId} tab="places">
      {(trip) => (
        <PlaceBrowser
          tripId={trip.id}
          canEdit={canOnTrip(trip.role, "trip:edit-content")}
        />
      )}
    </TripFrame>
  );
}

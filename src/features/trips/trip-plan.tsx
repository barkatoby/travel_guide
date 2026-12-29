"use client";

import { canOnTrip } from "@/domain/trip-permissions";
import { DayPlan } from "@/features/itinerary/day-plan";
import { TripFrame } from "./trip-frame";

export function TripPlan({ tripId }: { tripId: string }) {
  return (
    <TripFrame tripId={tripId} tab="plan">
      {(trip) => (
        <DayPlan
          tripId={trip.id}
          start={trip.start_date}
          end={trip.end_date}
          canEdit={canOnTrip(trip.role, "trip:edit-content")}
        />
      )}
    </TripFrame>
  );
}

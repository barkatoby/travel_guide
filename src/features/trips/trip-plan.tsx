"use client";

import { canOnTrip } from "@/domain/trip-permissions";
import { PlanImport } from "@/features/import/plan-import";
import { Proposals } from "@/features/import/proposals";
import { DayPlan } from "@/features/itinerary/day-plan";
import { TripFrame } from "./trip-frame";

export function TripPlan({ tripId }: { tripId: string }) {
  return (
    <TripFrame tripId={tripId} tab="plan">
      {(trip) => {
        const canEdit = canOnTrip(trip.role, "trip:edit-content");
        return (
          <>
            <DayPlan
              tripId={trip.id}
              start={trip.start_date}
              end={trip.end_date}
              canEdit={canEdit}
            />
            {canEdit && <Proposals tripId={trip.id} />}
            {canEdit && <PlanImport tripId={trip.id} />}
          </>
        );
      }}
    </TripFrame>
  );
}

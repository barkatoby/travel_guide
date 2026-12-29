"use client";

import { Budget } from "@/features/budget/budget";
import { TripFrame } from "./trip-frame";

export function TripBudget({ tripId }: { tripId: string }) {
  return (
    <TripFrame tripId={tripId} tab="budget">
      {(trip) => <Budget trip={trip} />}
    </TripFrame>
  );
}

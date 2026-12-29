"use client";

import { Journal } from "@/features/journal/journal";
import { TripFrame } from "./trip-frame";

export function TripJournal({ tripId }: { tripId: string }) {
  return (
    <TripFrame tripId={tripId} tab="journal">
      {(trip) => <Journal trip={trip} />}
    </TripFrame>
  );
}

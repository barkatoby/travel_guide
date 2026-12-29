"use client";

import { Bookings } from "@/features/bookings/bookings";
import { TripFrame } from "./trip-frame";

export function TripBookings({ tripId }: { tripId: string }) {
  return (
    <TripFrame tripId={tripId} tab="bookings">
      {(trip) => <Bookings trip={trip} />}
    </TripFrame>
  );
}

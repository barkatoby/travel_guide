"use client";

import Link from "next/link";
import { ErrorState, Loading } from "@/components/states";
import { currentTrip, localToday } from "@/domain/trips";
import { useUser } from "@/features/auth/session";
import { Proposals } from "@/features/import/proposals";
import { TripDashboard } from "@/features/trips/trip-dashboard";
import { TripFrame } from "@/features/trips/trip-frame";
import { useQuery } from "@/lib/use-query";
import { listTrips } from "@/services/data/trips";
import { Dashboard } from "./dashboard";

/**
 * Startseite: das Dashboard der laufenden oder nächsten Reise. Ohne eine
 * solche Reise erscheint die Übersicht.
 */
export function Start() {
  const user = useUser();
  const trips = useQuery(`trips:${user.id}`, () => listTrips(user.id));

  if (trips.error && !trips.data) {
    return <ErrorState error={trips.error} onRetry={trips.reload} />;
  }
  if (!trips.data) return <Loading />;
  const trip = currentTrip(trips.data, localToday());
  if (!trip) return <Dashboard />;
  return (
    <>
      <Proposals />
      <TripFrame tripId={trip.id} tab="overview">
        {(data) => (
          <>
            <TripDashboard trip={data} />
            <p>
              <Link href={`/reisen/${data.id}`} className="underline">
                Reise bearbeiten, Fahrzeug und Mitglieder
              </Link>
            </p>
          </>
        )}
      </TripFrame>
    </>
  );
}

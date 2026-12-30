"use client";

import { useState } from "react";
import { isRouteProfile } from "@/domain/route-profile";
import { ProfilePicker } from "@/features/itinerary/profile-picker";
import { setTripProfile } from "@/services/data/itinerary";
import type { TripWithRole } from "@/services/data/trips";

/** Welche Art Route die Tage dieser Reise standardmäßig bekommen. */
export function TripProfileChoice({
  trip,
  canEdit,
  reload,
}: {
  trip: TripWithRole;
  canEdit: boolean;
  reload: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const value = isRouteProfile(trip.route_profile)
    ? trip.route_profile
    : "fast";

  return (
    <div className="flex max-w-sm flex-col gap-1.5">
      <p className="text-sm font-medium">Routen standardmäßig</p>
      <ProfilePicker
        label="Routen standardmäßig"
        value={value}
        disabled={!canEdit}
        onChange={async (profile) => {
          setError(null);
          try {
            await setTripProfile(trip.id, profile);
          } catch (e) {
            setError((e as Error).message);
          }
          reload();
        }}
      />
      <p className="text-xs text-muted-foreground">
        Gilt für alle Tage ohne eigene Wahl. „Sparsam“ und „Schön“ sind
        Schätzungen, höchstens 30 % länger als die schnellste Fahrt.
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

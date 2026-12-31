"use client";

import Link from "next/link";
import { useState } from "react";
import { Select } from "@/components/field";
import { parseTripVehicle } from "@/domain/vehicle";
import { useUser } from "@/features/auth/session";
import { formatMeters } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { listVehicles, setTripVehicle } from "@/services/data/vehicles";
import type { TripWithRole } from "@/services/data/trips";

/** Mit welchem Fahrzeug die Routen dieser Reise berechnet werden. */
export function TripVehicleChoice({
  trip,
  canEdit,
  reload,
}: {
  trip: TripWithRole;
  canEdit: boolean;
  reload: () => void;
}) {
  const user = useUser();
  const vehicles = useQuery(`vehicles:${user.id}`, () => listVehicles(user.id));
  const [error, setError] = useState<string | null>(null);
  const chosen = parseTripVehicle(trip.vehicle);
  const own = vehicles.data ?? [];
  const foreign = chosen && !own.some((v) => v.id === chosen.vehicleId);

  return (
    <div className="flex max-w-sm flex-col gap-1.5">
      <label htmlFor="trip-vehicle" className="text-sm font-medium">
        Fahrzeug für die Routen
      </label>
      <Select
        id="trip-vehicle"
        value={chosen?.vehicleId ?? ""}
        disabled={!canEdit}
        onChange={async (event) => {
          setError(null);
          try {
            await setTripVehicle(
              trip.id,
              own.find((v) => v.id === event.target.value) ?? null,
            );
          } catch (e) {
            setError((e as Error).message);
          }
          reload();
        }}
      >
        <option value="">Ohne Maße (gewöhnlicher Pkw)</option>
        {foreign && <option value={chosen.vehicleId}>{chosen.name}</option>}
        {own.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
          </option>
        ))}
      </Select>
      <p className="text-xs text-muted-foreground">
        {chosen
          ? `Höhe ${formatMeters(chosen.height)} inkl. Reserve. `
          : "Ohne Fahrzeug wird die Durchfahrtshöhe nicht beachtet. "}
        <Link href="/einstellungen" className="underline">
          Fahrzeuge verwalten
        </Link>
        {own.length > 0 && (
          <>
            {" · "}
            <Link href="/fahrzeug" className="underline">
              Alle Fahrzeugdetails
            </Link>
          </>
        )}
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

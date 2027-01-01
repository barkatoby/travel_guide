"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ErrorState, Loading } from "@/components/states";
import { useCurrentTrip } from "./use-current-trip";

/** Führt zu den Orten der anstehenden Reise, sonst zu allen Orten. */
export function CurrentPlaces() {
  const router = useRouter();
  const { data, trip, error, reload } = useCurrentTrip();
  const target = data && (trip ? `/reisen/${trip.id}/orte` : "/orte");

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  return <Loading />;
}

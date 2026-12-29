"use client";

import { useEffect } from "react";
import type { DayDistance } from "@/domain/routing";
import { useUser } from "@/features/auth/session";
import { updateTripRoutes } from "@/services/data/route-calculation";

/**
 * Stößt die Berechnung an, sobald sich an den Etappen etwas geändert hat und
 * wenn die Verbindung zurückkommt.
 */
export function useRouteUpdates(
  tripId: string,
  distances: DayDistance[] | undefined,
  canEdit: boolean,
) {
  const user = useUser();
  const signature = distances
    ?.map((d) => `${d.dayId}:${d.key}:${d.road}:${d.alternativeChecked}`)
    .join(" ");

  useEffect(() => {
    if (!tripId || !canEdit || signature === undefined) return;
    const update = () => {
      updateTripRoutes(user.id, tripId).catch(() => {});
    };
    update();
    window.addEventListener("online", update);
    return () => window.removeEventListener("online", update);
  }, [user.id, tripId, canEdit, signature]);
}

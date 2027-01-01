"use client";

import { useEffect } from "react";
import type { DrivenDay } from "@/domain/driven";
import type { DayDistance, Transfer } from "@/domain/routing";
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
  driven: DrivenDay[] = [],
  transfers: Transfer[] = [],
) {
  const user = useUser();
  const signature =
    distances &&
    [
      ...distances.map(
        (d) =>
          `${d.dayId}:${d.key}:${d.road}:${d.alternativeChecked}:${d.hasFerry}`,
      ),
      ...transfers.map((t) => `${t.dayId}:${t.key}:${t.known}`),
      ...driven.map((d) => `${d.dayId}:${d.key}:${d.road}:${d.stale}`),
    ].join(" ");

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

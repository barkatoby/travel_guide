"use client";

import { Checklist } from "@/features/checklist/checklist";
import type { ChecklistKind } from "@/domain/checklist";
import { TripFrame } from "./trip-frame";

export function TripChecklist({
  tripId,
  kind,
}: {
  tripId: string;
  kind: ChecklistKind;
}) {
  return (
    <TripFrame tripId={tripId} tab={kind}>
      {(trip) => <Checklist key={kind} trip={trip} kind={kind} />}
    </TripFrame>
  );
}

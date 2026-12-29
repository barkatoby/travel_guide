import { Suspense } from "react";
import { Loading } from "@/components/states";
import { TripChecklist } from "@/features/trips/trip-checklist";

export default function Page({
  params,
}: PageProps<"/reisen/[tripId]/packliste">) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ tripId }) => (
        <TripChecklist tripId={tripId} kind="packing" />
      ))}
    </Suspense>
  );
}

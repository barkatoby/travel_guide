import { Suspense } from "react";
import { Loading } from "@/components/states";
import { TripActivities } from "@/features/trips/trip-activities";

export default function Page({
  params,
}: PageProps<"/reisen/[tripId]/aktivitaeten">) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ tripId }) => (
        <TripActivities tripId={tripId} />
      ))}
    </Suspense>
  );
}

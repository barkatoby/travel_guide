import { Suspense } from "react";
import { Loading } from "@/components/states";
import { TripPlan } from "@/features/trips/trip-plan";

export default function Page({
  params,
}: PageProps<"/reisen/[tripId]/planung">) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ tripId }) => (
        <TripPlan tripId={tripId} />
      ))}
    </Suspense>
  );
}

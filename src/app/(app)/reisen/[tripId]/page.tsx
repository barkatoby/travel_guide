import { Suspense } from "react";
import { Loading } from "@/components/states";
import { TripOverview } from "@/features/trips/trip-overview";

export default function Page({ params }: PageProps<"/reisen/[tripId]">) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ tripId }) => (
        <TripOverview tripId={tripId} />
      ))}
    </Suspense>
  );
}

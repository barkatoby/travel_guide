import { Suspense } from "react";
import { Loading } from "@/components/states";
import { TripPlaces } from "@/features/trips/trip-places";

export default function Page({ params }: PageProps<"/reisen/[tripId]/orte">) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ tripId }) => (
        <TripPlaces tripId={tripId} />
      ))}
    </Suspense>
  );
}

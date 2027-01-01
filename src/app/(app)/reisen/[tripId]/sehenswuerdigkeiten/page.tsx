import { Suspense } from "react";
import { Loading } from "@/components/states";
import { TripSights } from "@/features/trips/trip-sights";

export default function Page({
  params,
}: PageProps<"/reisen/[tripId]/sehenswuerdigkeiten">) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ tripId }) => (
        <TripSights tripId={tripId} />
      ))}
    </Suspense>
  );
}

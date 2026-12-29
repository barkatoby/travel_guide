import { Suspense } from "react";
import { Loading } from "@/components/states";
import { TripBudget } from "@/features/trips/trip-budget";

export default function Page({ params }: PageProps<"/reisen/[tripId]/budget">) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ tripId }) => (
        <TripBudget tripId={tripId} />
      ))}
    </Suspense>
  );
}

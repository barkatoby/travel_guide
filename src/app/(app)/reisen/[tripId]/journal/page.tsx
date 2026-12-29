import { Suspense } from "react";
import { Loading } from "@/components/states";
import { TripJournal } from "@/features/trips/trip-journal";

export default function Page({
  params,
}: PageProps<"/reisen/[tripId]/journal">) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ tripId }) => (
        <TripJournal tripId={tripId} />
      ))}
    </Suspense>
  );
}

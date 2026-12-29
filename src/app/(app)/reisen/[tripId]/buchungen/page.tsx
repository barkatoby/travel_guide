import { Suspense } from "react";
import { Loading } from "@/components/states";
import { TripBookings } from "@/features/trips/trip-bookings";

export default function Page({
  params,
}: PageProps<"/reisen/[tripId]/buchungen">) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ tripId }) => (
        <TripBookings tripId={tripId} />
      ))}
    </Suspense>
  );
}

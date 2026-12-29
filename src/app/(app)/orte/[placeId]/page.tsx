import { Suspense } from "react";
import { Loading } from "@/components/states";
import { PlaceDetail } from "@/features/places/place-detail";

export default function Page({ params }: PageProps<"/orte/[placeId]">) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ placeId }) => (
        <PlaceDetail placeId={placeId} />
      ))}
    </Suspense>
  );
}

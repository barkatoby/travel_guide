import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/states";
import { MapScreen } from "@/features/map/map-screen";

export const metadata: Metadata = { title: "Karte" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <MapScreen />
    </Suspense>
  );
}

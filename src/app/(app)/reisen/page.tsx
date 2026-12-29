import type { Metadata } from "next";
import { TripList } from "@/features/trips/trip-list";

export const metadata: Metadata = { title: "Meine Reisen" };

export default function Page() {
  return <TripList />;
}

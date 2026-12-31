import type { Metadata } from "next";
import { VehicleInfo } from "@/features/vehicle/vehicle-info";

export const metadata: Metadata = { title: "Fahrzeug" };

export default function Page() {
  return <VehicleInfo />;
}

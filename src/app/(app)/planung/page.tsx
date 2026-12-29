import type { Metadata } from "next";
import { CurrentPlan } from "@/features/trips/current-plan";

export const metadata: Metadata = { title: "Tagesplan" };

export default function Page() {
  return <CurrentPlan />;
}

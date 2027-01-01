import type { Metadata } from "next";
import { Today } from "@/features/dashboard/today";

export const metadata: Metadata = { title: "Heute" };

export default function Page() {
  return <Today />;
}

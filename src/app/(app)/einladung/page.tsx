import type { Metadata } from "next";
import { AcceptInvitation } from "@/features/trips/accept-invitation";

export const metadata: Metadata = { title: "Einladung" };

export default function Page() {
  return <AcceptInvitation />;
}

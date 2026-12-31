import type { Metadata } from "next";
import { Consent } from "@/features/assistant/consent";

export const metadata: Metadata = { title: "Claude verbinden" };

export default function Page() {
  return <Consent />;
}

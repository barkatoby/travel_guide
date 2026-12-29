import type { Metadata } from "next";
import { OfflineRouter } from "./offline-router";

export const metadata: Metadata = { title: "Offline" };

export default function Page() {
  return <OfflineRouter />;
}

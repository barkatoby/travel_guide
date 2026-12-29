import type { Metadata } from "next";
import { SyncScreen } from "@/features/offline/sync-screen";

export const metadata: Metadata = { title: "Abgleich" };

export default function Page() {
  return <SyncScreen />;
}

import type { Metadata } from "next";
import { Settings } from "@/features/settings/settings";

export const metadata: Metadata = { title: "Einstellungen" };

export default function Page() {
  return <Settings />;
}

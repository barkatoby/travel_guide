import type { Metadata } from "next";
import { PageHeader } from "@/components/states";
import { PlaceBrowser } from "@/features/places/place-browser";

export const metadata: Metadata = { title: "Orte" };

export default function Page() {
  return (
    <>
      <PageHeader title="Orte" />
      <PlaceBrowser />
    </>
  );
}

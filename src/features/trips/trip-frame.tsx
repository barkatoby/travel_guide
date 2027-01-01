"use client";

import Link from "next/link";
import { EmptyState, ErrorState, Loading } from "@/components/states";
import { useUser } from "@/features/auth/session";
import { formatRange } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { getTrip, type TripWithRole } from "@/services/data/trips";
import { ROLE_LABELS } from "./roles";

const TABS = [
  { key: "overview", path: "", label: "Überblick" },
  { key: "plan", path: "/planung", label: "Tagesplan" },
  { key: "places", path: "/orte", label: "Orte" },
  { key: "sights", path: "/sehenswuerdigkeiten", label: "Sehenswürdigkeiten" },
  { key: "budget", path: "/budget", label: "Budget" },
  { key: "journal", path: "/journal", label: "Journal" },
  { key: "activities", path: "/aktivitaeten", label: "Aktivitäten" },
  { key: "bookings", path: "/buchungen", label: "Buchungen" },
  { key: "packing", path: "/packliste", label: "Packliste" },
  { key: "todo", path: "/offen", label: "Offen" },
] as const;

/** Kopf und Reiter einer Reise; lädt sie samt eigener Rolle. */
export function TripFrame({
  tripId,
  tab,
  children,
}: {
  tripId: string;
  tab: (typeof TABS)[number]["key"];
  children: (trip: TripWithRole, reload: () => void) => React.ReactNode;
}) {
  const user = useUser();
  const trip = useQuery(`trip:${tripId}`, () => getTrip(tripId, user.id));

  if (trip.error) {
    return <ErrorState error={trip.error} onRetry={trip.reload} />;
  }
  if (trip.data === undefined) return <Loading />;
  if (trip.data === null) {
    return (
      <EmptyState title="Reise nicht gefunden">
        <p>Sie wurde gelöscht, oder du bist kein Mitglied.</p>
        <Link href="/reisen" className="underline">
          Zu meinen Reisen
        </Link>
      </EmptyState>
    );
  }

  const { data } = trip;
  return (
    <>
      <header className="border-b">
        <h1 className="break-words">{data.name}</h1>
        <p className="mt-1 text-muted-foreground">
          {formatRange(data.start_date, data.end_date)}. Deine Rolle:{" "}
          {ROLE_LABELS[data.role]}
          {data.role === "viewer" && " (nur ansehen)"}
        </p>
        <nav
          aria-label="Bereiche der Reise"
          className="mt-4 flex gap-2 overflow-x-auto pb-3 md:flex-wrap"
        >
          {TABS.map((item) => (
            <Link
              key={item.key}
              href={`/reisen/${tripId}${item.path}`}
              aria-current={item.key === tab ? "page" : undefined}
              className="flex min-h-11 shrink-0 items-center rounded-full border bg-card px-4 text-sm whitespace-nowrap aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      {children(data, trip.reload)}
    </>
  );
}

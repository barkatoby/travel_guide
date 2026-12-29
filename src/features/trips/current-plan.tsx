"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
} from "@/components/states";
import { localToday, sortTrips } from "@/domain/trips";
import { useUser } from "@/features/auth/session";
import { useQuery } from "@/lib/use-query";
import { listTrips } from "@/services/data/trips";
import { NewTripButton } from "./trip-list";

/** Führt zum Tagesplan der laufenden oder nächsten Reise. */
export function CurrentPlan() {
  const user = useUser();
  const router = useRouter();
  const trips = useQuery(`trips:${user.id}`, () => listTrips(user.id));
  const target = trips.data && sortTrips(trips.data, localToday())[0]?.id;

  useEffect(() => {
    if (target) router.replace(`/reisen/${target}/planung`);
  }, [target, router]);

  if (trips.error) {
    return <ErrorState error={trips.error} onRetry={trips.reload} />;
  }
  if (!trips.data || target) return <Loading />;
  return (
    <>
      <PageHeader title="Tagesplan" />
      <EmptyState title="Noch keine Reise">
        <p>Der Tagesplan gehört zu einer Reise.</p>
        <NewTripButton />
      </EmptyState>
    </>
  );
}

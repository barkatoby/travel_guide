"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormDialog } from "@/components/form-dialog";
import {
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
} from "@/components/states";
import { tripSchema } from "@/domain/forms";
import {
  localToday,
  PHASE_LABELS,
  sortTrips,
  tripPhase,
  TRIP_PHASES,
} from "@/domain/trips";
import { useUser } from "@/features/auth/session";
import { PlanImport } from "@/features/import/plan-import";
import { Proposals } from "@/features/import/proposals";
import { formatRange } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import {
  createTrip,
  listTrips,
  type TripWithRole,
} from "@/services/data/trips";
import { TripFields } from "./trip-fields";
import { ROLE_LABELS } from "./roles";

export function NewTripButton() {
  const router = useRouter();
  return (
    <FormDialog
      title="Neue Reise"
      trigger={
        <>
          <Plus aria-hidden /> Neue Reise
        </>
      }
      schema={tripSchema}
      submitLabel="Reise anlegen"
      onSubmit={async (input) => {
        router.push(`/reisen/${await createTrip(input)}`);
      }}
    >
      {(errors) => <TripFields errors={errors} />}
    </FormDialog>
  );
}

export function TripRows({
  trips,
  today,
}: {
  trips: TripWithRole[];
  today: string;
}) {
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {trips.map((trip) => (
        <li key={trip.id}>
          <Link
            href={`/reisen/${trip.id}`}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 p-4 hover:bg-accent"
          >
            <span className="min-w-0">
              <span className="block font-display text-xl break-words">
                {trip.name}
              </span>
              <span className="text-sm text-muted-foreground">
                {formatRange(trip.start_date, trip.end_date)}
                {trip.country_codes.length > 0 &&
                  `, ${trip.country_codes.join(" ")}`}
              </span>
            </span>
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              {tripPhase(trip, today) === "active" && (
                <span className="rounded-full bg-signal px-2 py-0.5 font-medium text-foreground">
                  Unterwegs
                </span>
              )}
              {ROLE_LABELS[trip.role]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function TripList() {
  const user = useUser();
  const trips = useQuery(`trips:${user.id}`, () => listTrips(user.id));
  const today = localToday();

  return (
    <>
      <PageHeader title="Meine Reisen">
        <NewTripButton />
      </PageHeader>
      <Proposals />
      <PlanImport />
      {trips.error && <ErrorState error={trips.error} onRetry={trips.reload} />}
      {!trips.data && !trips.error && <Loading />}
      {trips.data?.length === 0 && (
        <EmptyState title="Noch keine Reise">
          <p>
            Lege oben deine erste Reise an. Wenn dich jemand eingeladen hat,
            öffne den Einladungslink.
          </p>
        </EmptyState>
      )}
      {TRIP_PHASES.map((phase) => {
        const group = sortTrips(trips.data ?? [], today).filter(
          (trip) => tripPhase(trip, today) === phase,
        );
        return (
          group.length > 0 && (
            <section key={phase} className="flex flex-col gap-3">
              <h2>{PHASE_LABELS[phase]}</h2>
              <TripRows trips={group} today={today} />
            </section>
          )
        );
      })}
    </>
  );
}

"use client";

import { tripBudget } from "@/domain/budget-plan";
import { useRouter } from "next/navigation";
import { ConfirmButton, FormDialog } from "@/components/form-dialog";
import { Field } from "@/components/field";
import { Input } from "@/components/ui/input";
import { duplicateSchema, tripSchema } from "@/domain/forms";
import { canOnTrip } from "@/domain/trip-permissions";
import { formatMoney } from "@/lib/format";
import { deleteTrip, duplicateTrip, updateTrip } from "@/services/data/trips";
import { TripAreaLinks } from "./trip-area-links";
import { TripDashboard } from "./trip-dashboard";
import { TripMembers } from "./trip-members";
import { TripFields } from "./trip-fields";
import { Cover } from "./trip-cover";
import { TripFrame } from "./trip-frame";
import { TripProfileChoice } from "./trip-profile";
import { TripVehicleChoice } from "./trip-vehicle";

export function TripOverview({ tripId }: { tripId: string }) {
  const router = useRouter();
  return (
    <TripFrame tripId={tripId} tab="overview">
      {(trip, reload) => (
        <>
          {trip.cover_path && <Cover trip={trip} />}
          <TripAreaLinks tripId={tripId} />
          <TripDashboard trip={trip} />
          <TripProfileChoice
            trip={trip}
            canEdit={canOnTrip(trip.role, "trip:edit-content")}
            reload={reload}
          />
          <TripVehicleChoice
            trip={trip}
            canEdit={canOnTrip(trip.role, "trip:edit-content")}
            reload={reload}
          />
          <section className="flex flex-col gap-3">
            <h2>Angaben zur Reise</h2>
            {!trip.cover_path && <Cover trip={trip} />}
            <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1">
              <dt className="text-muted-foreground">Reiseart</dt>
              <dd>{trip.travel_type ?? "Nicht angegeben"}</dd>
              <dt className="text-muted-foreground">Länder</dt>
              <dd>{trip.country_codes.join(", ") || "Nicht angegeben"}</dd>
              <dt className="text-muted-foreground">Regionen</dt>
              <dd className="break-words">
                {trip.regions.join(", ") || "Nicht angegeben"}
              </dd>
              <dt className="text-muted-foreground">Budget</dt>
              <dd>
                {tripBudget(trip) === null
                  ? "Nicht angegeben"
                  : formatMoney(tripBudget(trip)!, "EUR")}
              </dd>
            </dl>
            {canOnTrip(trip.role, "trip:edit-content") && (
              <div className="flex flex-wrap gap-2">
                <FormDialog
                  title="Reise bearbeiten"
                  trigger="Reise bearbeiten"
                  triggerProps={{ variant: "outline" }}
                  schema={tripSchema}
                  submitLabel="Änderungen speichern"
                  onSubmit={async (input) => {
                    await updateTrip(trip, input);
                    reload();
                  }}
                >
                  {(errors) => <TripFields trip={trip} errors={errors} />}
                </FormDialog>
                <FormDialog
                  title="Als Vorlage duplizieren"
                  trigger="Duplizieren"
                  triggerProps={{ variant: "outline" }}
                  schema={duplicateSchema}
                  submitLabel="Kopie anlegen"
                  onSubmit={async (input) => {
                    router.push(
                      `/reisen/${await duplicateTrip(trip.id, input)}`,
                    );
                  }}
                >
                  {(errors) => (
                    <>
                      <p className="text-sm text-muted-foreground">
                        Übernommen werden Eckdaten, Regionen, Orte, Tagesplan
                        und Packliste. Mitglieder, Buchungen, Kosten, Journal
                        und Fotos nicht.
                      </p>
                      <Field label="Name" error={errors.name}>
                        <Input
                          name="name"
                          defaultValue={`${trip.name} (Kopie)`}
                        />
                      </Field>
                      <Field
                        label="Neuer Beginn"
                        hint="Leer lassen, um die Daten zu behalten."
                        error={errors.start_date}
                      >
                        <Input name="start_date" type="date" />
                      </Field>
                    </>
                  )}
                </FormDialog>
              </div>
            )}
          </section>
          <TripMembers tripId={tripId} role={trip.role} />
          {canOnTrip(trip.role, "trip:delete") && (
            <section>
              <ConfirmButton
                trigger="Reise löschen"
                triggerProps={{ variant: "destructive" }}
                title={`„${trip.name}“ löschen?`}
                description="Die Reise verschwindet für alle Mitglieder. Die App bietet keine Wiederherstellung an."
                confirmLabel="Endgültig löschen"
                onConfirm={async () => {
                  await deleteTrip(trip.id);
                  router.push("/reisen");
                }}
              />
            </section>
          )}
        </>
      )}
    </TripFrame>
  );
}

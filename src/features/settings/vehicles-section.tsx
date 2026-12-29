"use client";

import { Field } from "@/components/field";
import { ConfirmButton, FormDialog } from "@/components/form-dialog";
import { ErrorState, Loading } from "@/components/states";
import { Input } from "@/components/ui/input";
import { vehicleSchema, type FieldErrors } from "@/domain/forms";
import { tripVehicle } from "@/domain/vehicle";
import { useUser } from "@/features/auth/session";
import { formatMeters } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import {
  deleteVehicle,
  listVehicles,
  saveVehicle,
  type Vehicle,
} from "@/services/data/vehicles";

function VehicleFields({
  vehicle,
  errors,
}: {
  vehicle?: Vehicle;
  errors: FieldErrors;
}) {
  const field = (
    name: keyof Vehicle & string,
    label: string,
    hint?: string,
  ) => (
    <Field label={label} error={errors[name]} hint={hint}>
      <Input
        name={name}
        inputMode="decimal"
        defaultValue={
          vehicle?.[name] ? String(vehicle[name]).replace(".", ",") : ""
        }
      />
    </Field>
  );
  return (
    <>
      <Field label="Name" error={errors.name}>
        <Input name="name" defaultValue={vehicle?.name} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {field("height_m", "Höhe (m)")}
        {field("width_m", "Breite (m)")}
      </div>
      {field("roof_height_m", "Dachaufbau, zusätzliche Höhe (m)")}
      {field(
        "length_m",
        "Länge (m)",
        "Wird gespeichert, ändert aber die Route nicht.",
      )}
      <fieldset className="flex flex-col gap-3 rounded-lg border p-3">
        <legend className="px-1 text-sm font-medium">
          Anhänger (falls vorhanden)
        </legend>
        <div className="grid grid-cols-2 gap-3">
          {field("trailer_height_m", "Anhängerhöhe (m)")}
          {field("trailer_width_m", "Anhängerbreite (m)")}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field("trailer_length_m", "Anhängerlänge (m)")}
          {field("trailer_max_speed_kmh", "Höchsttempo (km/h)", "Sonst 80.")}
        </div>
      </fieldset>
    </>
  );
}

export function VehiclesSection() {
  const user = useUser();
  const vehicles = useQuery(`vehicles:${user.id}`, () => listVehicles(user.id));

  return (
    <section
      aria-label="Fahrzeuge"
      className="flex max-w-sm flex-col items-start gap-3"
    >
      <h2>Fahrzeuge</h2>
      {vehicles.error && (
        <ErrorState error={vehicles.error} onRetry={vehicles.reload} />
      )}
      {!vehicles.data && !vehicles.error && <Loading />}
      {vehicles.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Noch kein Fahrzeug. Mit Maßen kann die App Routen nach deiner
          Durchfahrtshöhe berechnen.
        </p>
      )}
      <ul className="flex w-full flex-col gap-2">
        {vehicles.data?.map((vehicle) => {
          const effective = tripVehicle(vehicle);
          return (
            <li key={vehicle.id} className="rounded-xl border bg-card p-3">
              <p className="font-medium break-words">{vehicle.name}</p>
              <p className="text-sm text-muted-foreground">
                Gerechnet wird mit Höhe {formatMeters(effective.height)} (inkl.
                Reserve), Breite {formatMeters(effective.width)}
                {effective.topSpeed && `, höchstens ${effective.topSpeed} km/h`}
              </p>
              <div className="flex gap-2">
                <FormDialog
                  title="Fahrzeug bearbeiten"
                  trigger="Bearbeiten"
                  triggerLabel={`${vehicle.name} bearbeiten`}
                  triggerProps={{ variant: "ghost" }}
                  schema={vehicleSchema}
                  submitLabel="Fahrzeug speichern"
                  onSubmit={async (input) => {
                    await saveVehicle(user.id, vehicle, input);
                    vehicles.reload();
                  }}
                >
                  {(errors) => (
                    <VehicleFields vehicle={vehicle} errors={errors} />
                  )}
                </FormDialog>
                <ConfirmButton
                  trigger="Löschen"
                  triggerLabel={`${vehicle.name} löschen`}
                  triggerProps={{ variant: "ghost" }}
                  title={`${vehicle.name} löschen?`}
                  description="Reisen mit diesem Fahrzeug rechnen danach ohne Maße."
                  confirmLabel="Fahrzeug löschen"
                  onConfirm={async () => {
                    await deleteVehicle(user.id, vehicle.id);
                    vehicles.reload();
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <FormDialog
        title="Neues Fahrzeug"
        trigger="Fahrzeug hinzufügen"
        triggerProps={{ variant: "outline" }}
        schema={vehicleSchema}
        submitLabel="Fahrzeug speichern"
        onSubmit={async (input) => {
          await saveVehicle(user.id, null, input);
          vehicles.reload();
        }}
      >
        {(errors) => <VehicleFields errors={errors} />}
      </FormDialog>
    </section>
  );
}

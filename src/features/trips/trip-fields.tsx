import { Field } from "@/components/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FieldErrors } from "@/domain/forms";
import type { Trip } from "@/services/data/trips";

export function TripFields({
  trip,
  errors,
  currency = "EUR",
}: {
  trip?: Trip & { regions: string[] };
  errors: FieldErrors;
  currency?: string;
}) {
  return (
    <>
      <Field label="Name" error={errors.name}>
        <Input name="name" defaultValue={trip?.name} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Beginn" error={errors.start_date}>
          <Input
            name="start_date"
            type="date"
            defaultValue={trip?.start_date ?? ""}
          />
        </Field>
        <Field label="Ende" error={errors.end_date}>
          <Input
            name="end_date"
            type="date"
            defaultValue={trip?.end_date ?? ""}
          />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Länder"
          hint="Kürzel, z. B. CH, AT"
          error={errors.country_codes}
        >
          <Input
            name="country_codes"
            defaultValue={trip?.country_codes.join(", ")}
          />
        </Field>
        <Field label="Reiseart" error={errors.travel_type}>
          <Input name="travel_type" defaultValue={trip?.travel_type ?? ""} />
        </Field>
      </div>
      <Field label="Regionen" hint="Mit Komma trennen" error={errors.regions}>
        <Input name="regions" defaultValue={trip?.regions.join(", ")} />
      </Field>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <Field label="Budget" error={errors.budget}>
          <Input
            name="budget"
            inputMode="decimal"
            defaultValue={trip?.budget ?? ""}
          />
        </Field>
        <Field label="Währung" error={errors.currency}>
          <Input
            name="currency"
            maxLength={3}
            defaultValue={trip?.currency ?? currency}
          />
        </Field>
      </div>
      <Field label="Beschreibung" error={errors.description}>
        <Textarea name="description" defaultValue={trip?.description ?? ""} />
      </Field>
    </>
  );
}

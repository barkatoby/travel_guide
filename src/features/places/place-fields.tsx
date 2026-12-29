import { Field, Select } from "@/components/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FieldErrors } from "@/domain/forms";
import {
  formatCoordinates,
  VERIFICATION_LABELS,
  VERIFICATION_STATUSES,
} from "@/domain/places";
import type { Place } from "@/services/data/places";
import { AddressSearch } from "./address-search";

export function PlaceFields({
  place,
  categories,
  errors,
}: {
  place?: Place;
  categories: { id: string; label: string }[];
  errors: FieldErrors;
}) {
  return (
    <>
      <AddressSearch />
      <Field label="Name" error={errors.name}>
        <Input name="name" defaultValue={place?.name} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Kategorie">
          <Select name="category_id" defaultValue={place?.category_id ?? ""}>
            <option value="">Ohne Kategorie</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Prüfstatus">
          <Select
            name="verification_status"
            defaultValue={place?.verification_status ?? "unverified"}
          >
            {VERIFICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {VERIFICATION_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field
        label="Koordinaten"
        hint="Breite, Länge. Leer lassen, wenn unbekannt."
        error={errors.coordinates}
      >
        <Input
          name="coordinates"
          defaultValue={
            place?.coordinates ? formatCoordinates(place.coordinates) : ""
          }
        />
      </Field>
      <div className="grid grid-cols-[1fr_5rem] gap-3">
        <Field label="Adresse" error={errors.address}>
          <Input name="address" defaultValue={place?.address ?? ""} />
        </Field>
        <Field label="Land" error={errors.country_code}>
          <Input
            name="country_code"
            maxLength={2}
            defaultValue={place?.country_code ?? ""}
          />
        </Field>
      </div>
      <Field label="Region" error={errors.region}>
        <Input name="region" defaultValue={place?.region ?? ""} />
      </Field>
      <Field label="Website" error={errors.website}>
        <Input name="website" type="url" defaultValue={place?.website} />
      </Field>
      <Field label="Telefon" error={errors.phone}>
        <Input name="phone" type="tel" defaultValue={place?.phone} />
      </Field>
      <Field label="Preise" error={errors.price_info}>
        <Input name="price_info" defaultValue={place?.price_info ?? ""} />
      </Field>
      <Field label="Öffnungszeiten" error={errors.opening_hours}>
        <Input name="opening_hours" defaultValue={place?.opening_hours ?? ""} />
      </Field>
      <Field label="Saison" error={errors.season}>
        <Input name="season" defaultValue={place?.season ?? ""} />
      </Field>
      <Field label="Beschreibung" error={errors.description}>
        <Textarea name="description" defaultValue={place?.description ?? ""} />
      </Field>
    </>
  );
}

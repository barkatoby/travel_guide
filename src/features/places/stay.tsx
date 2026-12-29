"use client";

import { Field, Select } from "@/components/field";
import { FormDialog } from "@/components/form-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { staySchema, type FieldErrors } from "@/domain/forms";
import { AMENITIES, label, STAY_KINDS } from "@/domain/travel-modules";
import { formatNumber } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import {
  getStay,
  saveStay,
  type Stay as StayData,
} from "@/services/data/modules";

/** Angaben zum Übernachten: Ausstattung, Zufahrt, Beschränkungen. */
export function Stay({
  placeId,
  editable,
  suggested,
}: {
  placeId: string;
  editable: boolean;
  suggested: boolean;
}) {
  const data = useQuery(`stay:${placeId}`, () => getStay(placeId));
  const stay = data.data;
  if (stay === undefined || (!stay && !(editable && suggested))) return null;

  const limits = stay
    ? [
        stay.max_height_m && `Höhe ${formatNumber(stay.max_height_m)} m`,
        stay.max_length_m && `Länge ${formatNumber(stay.max_length_m)} m`,
        stay.max_weight_kg && `Gewicht ${stay.max_weight_kg} kg`,
      ].filter(Boolean)
    : [];
  const facts: [string, string | null][] = stay
    ? [
        ["Art", label(STAY_KINDS, stay.kind)],
        ...Object.entries(AMENITIES).map(
          ([key, text]): [string, string | null] => {
            const value = stay.amenities[key as keyof typeof AMENITIES];
            return [text, value === undefined ? null : value ? "Ja" : "Nein"];
          },
        ),
        ["Zufahrt", stay.access_notes],
        ["Höchstmaße", limits.join(", ") || null],
        ["Reservierung", stay.reservation_info],
        ["Saison", stay.season],
      ]
    : [];

  return (
    <section className="flex flex-col items-start gap-3">
      <h2>Übernachten</h2>
      {stay && (
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1">
          {facts.map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="break-words whitespace-pre-line">
                {value ?? (
                  <span className="text-muted-foreground">Unbekannt</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {editable && (
        <FormDialog
          title="Angaben zum Übernachten"
          trigger={stay ? "Angaben ändern" : "Angaben erfassen"}
          triggerProps={{ variant: "outline" }}
          schema={staySchema}
          submitLabel="Angaben speichern"
          onSubmit={async (input) => {
            await saveStay(placeId, input, stay?.id);
            data.reload();
          }}
        >
          {(errors: FieldErrors) => (
            <StayFields stay={stay ?? undefined} errors={errors} />
          )}
        </FormDialog>
      )}
    </section>
  );
}

function StayFields({
  stay,
  errors,
}: {
  stay?: StayData;
  errors: FieldErrors;
}) {
  return (
    <>
      <Field label="Art">
        <Select name="kind" defaultValue={stay?.kind ?? "campsite"}>
          {Object.entries(STAY_KINDS).map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {Object.entries(AMENITIES).map(([key, text]) => {
          const value = stay?.amenities[key as keyof typeof AMENITIES];
          return (
            <Field key={key} label={text}>
              <Select
                name={key}
                defaultValue={value === undefined ? "" : value ? "yes" : "no"}
              >
                <option value="">Unbekannt</option>
                <option value="yes">Ja</option>
                <option value="no">Nein</option>
              </Select>
            </Field>
          );
        })}
      </div>
      <Field label="Zufahrt">
        <Textarea name="access_notes" defaultValue={stay?.access_notes ?? ""} />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Max. Höhe (m)" error={errors.max_height_m}>
          <Input
            name="max_height_m"
            inputMode="decimal"
            defaultValue={stay?.max_height_m ?? ""}
          />
        </Field>
        <Field label="Max. Länge (m)" error={errors.max_length_m}>
          <Input
            name="max_length_m"
            inputMode="decimal"
            defaultValue={stay?.max_length_m ?? ""}
          />
        </Field>
        <Field label="Max. Gewicht (kg)" error={errors.max_weight_kg}>
          <Input
            name="max_weight_kg"
            inputMode="numeric"
            defaultValue={stay?.max_weight_kg ?? ""}
          />
        </Field>
      </div>
      <Field label="Reservierung und Verfügbarkeit">
        <Textarea
          name="reservation_info"
          defaultValue={stay?.reservation_info ?? ""}
        />
      </Field>
      <Field label="Saison">
        <Input name="season" defaultValue={stay?.season ?? ""} />
      </Field>
    </>
  );
}

import { Field, Select } from "./field";
import { Input } from "./ui/input";

/** Felder, die Aktivitäten und Buchungen teilen. */
export function DayPlaceFields({
  days,
  places,
  value,
}: {
  days: { id: string; label: string }[];
  places: [string, string][];
  value?: { trip_day_id: string | null; place_id: string | null };
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label="Reisetag">
        <Select name="trip_day_id" defaultValue={value?.trip_day_id ?? ""}>
          <option value="">Keiner</option>
          {days.map((day) => (
            <option key={day.id} value={day.id}>
              {day.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Ort der Reise">
        <Select name="place_id" defaultValue={value?.place_id ?? ""}>
          <option value="">Keiner</option>
          {places.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}

/** Zeitpunkt für ein datetime-local-Feld, in der Zeitzone des Geräts. */
const local = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("sv").slice(0, 16).replace(" ", "T") : "";

export function TimeFields({
  value,
  errors,
}: {
  value?: { starts_at: string | null; ends_at: string | null };
  errors: Record<string, string>;
}) {
  return (
    <>
      <Field label="Beginn" error={errors.starts_at}>
        <Input
          name="starts_at"
          type="datetime-local"
          defaultValue={local(value?.starts_at)}
        />
      </Field>
      <Field label="Ende" error={errors.ends_at}>
        <Input
          name="ends_at"
          type="datetime-local"
          defaultValue={local(value?.ends_at)}
        />
      </Field>
    </>
  );
}

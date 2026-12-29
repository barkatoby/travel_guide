"use client";

import { useState } from "react";
import { Field, Select } from "@/components/field";
import { ConfirmButton, FormDialog } from "@/components/form-dialog";
import { ErrorState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { journalSchema, type FieldErrors } from "@/domain/forms";
import { formatCoordinates } from "@/domain/places";
import { canOnTrip } from "@/domain/trip-permissions";
import { useUser } from "@/features/auth/session";
import { PhotoImage } from "@/features/media/photo";
import { formatDate, formatDay } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import { getItinerary } from "@/services/data/itinerary";
import {
  deleteEntry,
  listEntries,
  saveEntry,
  type JournalEntry,
} from "@/services/data/journal";
import { addPhoto, photosOfEntry, removePhoto } from "@/services/data/media";
import { listMembers } from "@/services/data/members";
import type { TripWithRole } from "@/services/data/trips";

type Itinerary = Awaited<ReturnType<typeof getItinerary>>;

const localDate = (iso: string) => new Date(iso).toLocaleDateString("sv");
const localTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
  });

export function Journal({ trip }: { trip: TripWithRole }) {
  const user = useUser();
  const data = useQuery(`journal:${trip.id}`, async () => ({
    entries: await listEntries(trip.id),
    members: await listMembers(trip.id),
    plan: await getItinerary(trip.id),
    photos: new Map(
      await Promise.all(
        (await listEntries(trip.id)).map(
          async (e) => [e.id, await photosOfEntry(e.id)] as const,
        ),
      ),
    ),
  }));

  if (data.error) {
    return <ErrorState error={data.error} onRetry={data.reload} />;
  }
  if (!data.data) return <Loading />;
  const { entries, members, plan, photos } = data.data;
  const canShare = canOnTrip(trip.role, "trip:edit-content");
  const places = new Map(plan.places.map((p) => [p.placeId, p.name]));
  const days = Map.groupBy(entries, (e) => localDate(e.entryAt));

  const fields = (errors: FieldErrors, entry?: JournalEntry) => (
    <EntryFields
      userId={user.id}
      canShare={canShare}
      plan={plan}
      entry={entry}
      errors={errors}
    />
  );
  const submit =
    (entry?: JournalEntry) =>
    async (input: ReturnType<typeof journalSchema.parse>) => {
      // Das Dateifeld steht neben dem Schema, das nur Text prüft.
      const files = [
        ...(document.querySelector<HTMLInputElement>("input[data-photos]")
          ?.files ?? []),
      ];
      const id = await saveEntry(trip.id, user.id, input, entry?.id);
      for (const file of files) {
        await addPhoto(trip.id, user.id, file, {
          entryId: id,
          visibility: input.visibility,
        });
      }
      data.reload();
    };

  return (
    <>
      <div>
        <FormDialog
          title="Neuer Eintrag"
          trigger="Neuer Eintrag"
          schema={journalSchema}
          submitLabel="Eintrag speichern"
          onSubmit={submit()}
        >
          {(errors) => fields(errors)}
        </FormDialog>
      </div>
      {entries.length === 0 && (
        <p className="text-muted-foreground">Noch keine Einträge.</p>
      )}
      {[...days].map(([date, list]) => (
        <section key={date} className="flex flex-col gap-3">
          <h2>{formatDay(date)}</h2>
          {list.map((entry) => {
            const editable =
              entry.visibility === "shared"
                ? canShare
                : entry.createdBy === user.id;
            const author =
              members.find((m) => m.userId === entry.createdBy)?.name ??
              "Ehemaliges Mitglied";
            const when = `${formatDate(date)}, ${localTime(entry.entryAt)}`;
            return (
              <article key={entry.id} className="rounded-xl border bg-card p-4">
                <p className="max-w-prose break-words whitespace-pre-line">
                  {entry.body}
                </p>
                {(photos.get(entry.id)?.length ?? 0) > 0 && (
                  <ul className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3">
                    {photos.get(entry.id)!.map((photo, i) => (
                      <li key={photo.id} className="flex flex-col gap-1">
                        <PhotoImage
                          photo={photo}
                          alt={`Foto ${i + 1} zum Eintrag vom ${when}`}
                          className="aspect-square w-full rounded-lg object-cover"
                        />
                        {photo.created_by === user.id && (
                          <ConfirmButton
                            trigger="Foto entfernen"
                            triggerLabel={`Foto ${i + 1} vom ${when} entfernen`}
                            triggerProps={{ variant: "ghost" }}
                            title="Foto entfernen?"
                            description="Das Foto wird auch vom Server gelöscht."
                            confirmLabel="Foto löschen"
                            onConfirm={async () => {
                              await removePhoto(photo.id);
                              data.reload();
                            }}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-2 text-sm text-muted-foreground">
                  {localTime(entry.entryAt)} Uhr, {author}.{" "}
                  {entry.visibility === "private"
                    ? "Nur für dich."
                    : "Für alle Mitglieder."}
                  {entry.placeId && places.has(entry.placeId)
                    ? ` Ort: ${places.get(entry.placeId)}.`
                    : ""}
                  {entry.coordinates
                    ? ` Standort: ${formatCoordinates(entry.coordinates)}.`
                    : ""}
                </p>
                {editable && (
                  <div className="mt-2 flex gap-2">
                    <FormDialog
                      title="Eintrag bearbeiten"
                      trigger="Bearbeiten"
                      triggerLabel={`Eintrag vom ${when} bearbeiten`}
                      triggerProps={{ variant: "outline" }}
                      schema={journalSchema}
                      submitLabel="Änderungen speichern"
                      onSubmit={submit(entry)}
                    >
                      {(errors) => fields(errors, entry)}
                    </FormDialog>
                    <ConfirmButton
                      trigger="Löschen"
                      triggerLabel={`Eintrag vom ${when} löschen`}
                      triggerProps={{ variant: "ghost" }}
                      title="Eintrag löschen?"
                      description={`Der Eintrag vom ${when} verschwindet aus dem Journal.`}
                      confirmLabel="Eintrag löschen"
                      onConfirm={async () => {
                        await deleteEntry(entry.id);
                        data.reload();
                      }}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </section>
      ))}
    </>
  );
}

function EntryFields({
  userId,
  canShare,
  plan,
  entry,
  errors,
}: {
  userId: string;
  canShare: boolean;
  plan: Itinerary;
  entry?: JournalEntry;
  errors: FieldErrors;
}) {
  const [now] = useState(() => new Date().toISOString());
  const at = entry?.entryAt ?? now;
  const [coordinates, setCoordinates] = useState(
    entry?.coordinates
      ? `${entry.coordinates.lat}, ${entry.coordinates.lng}`
      : "",
  );
  const [positionError, setPositionError] = useState<string | null>(null);
  // Geteiltes bleibt geteilt, die Datenbank lässt kein Zurück zu.
  const mayChangeVisibility =
    canShare &&
    (!entry || (entry.visibility === "private" && entry.createdBy === userId));
  const places = [...new Map(plan.places.map((p) => [p.placeId, p.name]))];
  const today = localDate(at);

  function locate() {
    setPositionError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        setCoordinates(
          `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`,
        ),
      () => setPositionError("Der Standort ist nicht verfügbar."),
      { timeout: 10_000 },
    );
  }

  return (
    <>
      <Field label="Text" error={errors.body}>
        <Textarea name="body" rows={6} defaultValue={entry?.body} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Datum" error={errors.date}>
          <Input name="date" type="date" defaultValue={today} />
        </Field>
        <Field label="Uhrzeit" error={errors.time}>
          <Input name="time" type="time" defaultValue={localTime(at)} />
        </Field>
      </div>
      <Field label="Reisetag">
        <Select
          name="trip_day_id"
          defaultValue={
            entry
              ? (entry.tripDayId ?? "")
              : (plan.days.find((d) => d.date === today)?.id ?? "")
          }
        >
          <option value="">Keiner</option>
          {plan.days.map((day) => (
            <option key={day.id} value={day.id}>
              {formatDay(day.date)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Ort der Reise">
        <Select name="place_id" defaultValue={entry?.placeId ?? ""}>
          <option value="">Keiner</option>
          {places.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label="Standort"
        hint="Breite, Länge"
        error={positionError ?? errors.coordinates}
      >
        <Input
          name="coordinates"
          value={coordinates}
          onChange={(e) => setCoordinates(e.target.value)}
        />
      </Field>
      <Button type="button" variant="outline" onClick={locate}>
        Meinen Standort übernehmen
      </Button>
      <Field label="Fotos" hint="Werden verkleinert gespeichert.">
        <Input type="file" accept="image/*" multiple data-photos />
      </Field>
      {mayChangeVisibility ? (
        <Field label="Sichtbar für">
          <Select
            name="visibility"
            defaultValue={entry?.visibility ?? "private"}
          >
            <option value="private">Nur mich</option>
            <option value="shared">Alle Mitglieder</option>
          </Select>
        </Field>
      ) : (
        <input
          type="hidden"
          name="visibility"
          value={entry?.visibility ?? "private"}
        />
      )}
    </>
  );
}

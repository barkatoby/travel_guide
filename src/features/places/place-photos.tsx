"use client";

import { useState } from "react";
import { ConfirmButton } from "@/components/form-dialog";
import { useUser } from "@/features/auth/session";
import { PhotoImage } from "@/features/media/photo";
import { useQuery } from "@/lib/use-query";
import { addPhoto, photosOfPlace, removePhoto } from "@/services/data/media";
import type { Place } from "@/services/data/places";

/** Fotos liegen in der Reise des Ortes; ohne Reise gibt es noch keine. */
export function PlacePhotos({
  place,
  editable,
}: {
  place: Place;
  editable: boolean;
}) {
  const user = useUser();
  const photos = useQuery(`place-photos:${place.id}`, () =>
    photosOfPlace(place.id),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const trip = place.trips[0];
  const mayAdd = editable && !!trip;

  async function add(files: File[]) {
    setBusy(true);
    setError(null);
    try {
      for (const file of files) {
        await addPhoto(trip.tripId, user.id, file, {
          placeId: place.id,
          visibility: "shared",
        });
      }
    } catch (e) {
      setError((e as Error).message);
    }
    photos.reload();
    setBusy(false);
  }

  if (!photos.data?.length && !editable) return null;
  return (
    <section className="flex flex-col items-start gap-3">
      <h2>Fotos</h2>
      {!!photos.data?.length && (
        <ul className="grid w-full grid-cols-2 gap-2 md:grid-cols-3">
          {photos.data.map((photo, i) => (
            <li key={photo.id} className="flex flex-col items-start gap-1">
              <PhotoImage
                photo={photo}
                alt={`Foto ${i + 1} von ${place.name}`}
                className="aspect-square w-full rounded-lg object-cover"
              />
              {photo.created_by === user.id && (
                <ConfirmButton
                  trigger="Foto entfernen"
                  triggerLabel={`Foto ${i + 1} entfernen`}
                  triggerProps={{ variant: "ghost" }}
                  title="Foto entfernen?"
                  description="Das Foto wird auch vom Server gelöscht."
                  confirmLabel="Foto löschen"
                  onConfirm={async () => {
                    await removePhoto(photo.id);
                    photos.reload();
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {mayAdd ? (
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border bg-card px-3 text-sm font-medium focus-within:ring-3 focus-within:ring-ring/50 md:min-h-9">
          Fotos hinzufügen
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              if (files.length) add(files);
            }}
          />
        </label>
      ) : (
        editable && (
          <p className="text-sm text-muted-foreground">
            Fotos gehen, sobald der Ort zu einer Reise gehört.
          </p>
        )
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}

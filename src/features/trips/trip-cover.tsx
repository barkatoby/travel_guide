"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { canOnTrip } from "@/domain/trip-permissions";
import { useUser } from "@/features/auth/session";
import { PhotoImage } from "@/features/media/photo";
import { useQuery } from "@/lib/use-query";
import { photoByPath } from "@/services/data/media";
import { setCover, type TripWithRole } from "@/services/data/trips";

export function Cover({ trip }: { trip: TripWithRole }) {
  const user = useUser();
  const photo = useQuery(`cover:${trip.id}:${trip.cover_path}`, async () =>
    trip.cover_path ? photoByPath(trip.cover_path) : null,
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const editable = canOnTrip(trip.role, "trip:edit-content");

  async function change(file: File | null) {
    setBusy(true);
    setError(null);
    try {
      await setCover(trip, user.id, file);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  if (!photo.data && !editable) return null;
  return (
    <section className="flex flex-col items-start gap-2">
      {photo.data && (
        <PhotoImage
          photo={photo.data}
          alt={`Titelbild von ${trip.name}`}
          className="aspect-[16/7] w-full rounded-xl object-cover"
        />
      )}
      {editable && (
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border bg-card px-3 text-sm font-medium focus-within:ring-3 focus-within:ring-ring/50 md:min-h-9">
            {photo.data ? "Titelbild ersetzen" : "Titelbild wählen"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) change(file);
              }}
            />
          </label>
          {photo.data && (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => change(null)}
            >
              Titelbild entfernen
            </Button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}

import type { JournalInput } from "@/domain/forms";
import {
  coordinatesToEwkt,
  pointToCoordinates,
  type Coordinates,
} from "@/domain/places";
import type { Row } from "../local-db/db";
import type { Change } from "../sync/engine";
import { photosOfEntry, removePhoto } from "./media";
import { localDb, save } from "../sync/session";

export interface JournalEntry {
  id: string;
  body: string;
  entryAt: string;
  tripDayId: string | null;
  placeId: string | null;
  coordinates: Coordinates | null;
  visibility: "private" | "shared";
  createdBy: string | null;
}

/** Sichtbare Einträge einer Reise, neueste zuerst. */
export async function listEntries(tripId: string): Promise<JournalEntry[]> {
  const db = await localDb();
  const rows = (await db
    .rows("journal_entries")
    .toArray()) as unknown as Row<"journal_entries">[];
  return rows
    .filter((e) => e.trip_id === tripId && !e.deleted_at)
    .sort((a, b) => Date.parse(b.entry_at) - Date.parse(a.entry_at))
    .map((e) => ({
      id: e.id,
      body: e.body,
      entryAt: e.entry_at,
      tripDayId: e.trip_day_id,
      placeId: e.place_id,
      coordinates: pointToCoordinates(e.location),
      visibility: e.visibility,
      createdBy: e.created_by,
    }));
}

export async function saveEntry(
  tripId: string,
  userId: string,
  input: JournalInput,
  existingId?: string,
) {
  const { date, time, coordinates, ...rest } = input;
  // Datum und Uhrzeit gelten in der Zeitzone des Geräts.
  const row = {
    ...rest,
    entry_at: new Date(`${date}T${time}`).toISOString(),
  };
  const fields = {
    ...row,
    location: coordinates ? coordinatesToEwkt(coordinates) : null,
  };
  const local = {
    ...row,
    location: coordinates
      ? { type: "Point", coordinates: [coordinates.lng, coordinates.lat] }
      : null,
  };
  const id = existingId ?? crypto.randomUUID();
  await save([
    // Fotos folgen der Sichtbarkeit ihres Eintrags.
    ...(await photosOfEntry(id))
      .filter((photo) => photo.visibility !== input.visibility)
      .map((photo): Change => ({
        table: "media",
        id: photo.id,
        action: "update",
        fields: { visibility: input.visibility },
      })),
    existingId
      ? {
          table: "journal_entries",
          id: existingId,
          action: "update",
          fields,
          local,
        }
      : {
          table: "journal_entries",
          id,
          action: "insert",
          fields: { ...fields, trip_id: tripId },
          local: { ...local, trip_id: tripId, created_by: userId },
        },
  ]);
  return id;
}

export async function deleteEntry(id: string) {
  for (const photo of await photosOfEntry(id)) await removePhoto(photo.id);
  await save([
    {
      table: "journal_entries",
      id,
      action: "update",
      fields: { deleted_at: new Date().toISOString() },
    },
  ]);
}

import type { Row } from "../local-db/db";
import { MEDIA_BUCKET } from "../sync/files";
import { localDb, putFile, save } from "../sync/session";
import { supabase } from "../supabase/client";

export type Photo = Row<"media">;

const MAX_EDGE = 1600;

/**
 * Verkleinert auf JPEG. Dabei gehen die Aufnahmedaten verloren, auch der
 * Standort, den Kameras in die Datei schreiben.
 */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file, {
    imageOrientation: "from-image",
  }).catch(() => {
    throw new Error(`„${file.name}“ ist kein lesbares Bild.`);
  });
  const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Bild nicht umwandelbar.")),
      "image/jpeg",
      0.85,
    ),
  );
}

async function photos() {
  const db = await localDb();
  const rows = (await db.rows("media").toArray()) as unknown as Photo[];
  return rows
    .filter((m) => m.kind === "photo" && !m.deleted_at)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export const photosOfEntry = async (entryId: string) =>
  (await photos()).filter((m) => m.journal_entry_id === entryId);

export const photosOfPlace = async (placeId: string) =>
  (await photos()).filter((m) => m.place_id === placeId);

/** Wie viele Fotos einer Reise es gibt und welche noch nicht hier liegen. */
export async function tripPhotos(tripId: string) {
  const db = await localDb();
  const all = (await photos()).filter((m) => m.trip_id === tripId);
  const stored = await db.files.bulkGet(all.map((m) => m.id));
  return { total: all.length, missing: all.filter((_, i) => !stored[i]?.blob) };
}

/** Lädt die Fotos einer Reise auf das Gerät (Lastenheft 5.2). */
export async function keepPhotosOffline(tripId: string) {
  let failed = 0;
  for (const photo of (await tripPhotos(tripId)).missing) {
    if (!(await photoBlob(photo))) failed++;
  }
  if (failed) {
    throw new Error(
      failed === 1
        ? "1 Foto ließ sich nicht laden."
        : `${failed} Fotos ließen sich nicht laden.`,
    );
  }
}

export const photoByPath = async (path: string) =>
  (await photos()).find((m) => m.storage_path === path) ?? null;

/** Merkt ein Foto vor. Geht auch ohne Verbindung. */
export async function addPhoto(
  tripId: string,
  userId: string,
  file: File,
  options: {
    entryId?: string;
    placeId?: string;
    visibility: "private" | "shared";
  },
) {
  const blob = await shrink(file);
  const id = crypto.randomUUID();
  const path = `${tripId}/${id}.jpg`;
  const fields = {
    trip_id: tripId,
    journal_entry_id: options.entryId ?? null,
    place_id: options.placeId ?? null,
    kind: "photo",
    storage_path: path,
    mime_type: "image/jpeg",
    size_bytes: blob.size,
    visibility: options.visibility,
    upload_status: "pending",
  };
  // Erst die Datei: Die Zeile zeigt nie ins Leere.
  await putFile({ id, path, blob, state: "upload" });
  await save([
    {
      table: "media",
      id,
      action: "insert",
      fields,
      local: { ...fields, created_by: userId },
    },
  ]);
  return path;
}

export async function removePhoto(id: string) {
  const db = await localDb();
  const row = (await db.rows("media").get(id)) as Photo | undefined;
  if (!row) return;
  if (!(await db.files.get(id))) {
    await putFile({ id, path: row.storage_path, blob: null, state: "stored" });
  }
  await save([
    {
      table: "media",
      id,
      action: "update",
      fields: { deleted_at: new Date().toISOString() },
    },
  ]);
}

/** Bilddaten vom Gerät, sonst vom Server; einmal Geladenes bleibt offline. */
export async function photoBlob(photo: Photo): Promise<Blob | null> {
  const db = await localDb();
  const local = await db.files.get(photo.id);
  if (local?.blob) return local.blob;
  if (!navigator.onLine) return null;
  const { data } = await supabase()
    .storage.from(MEDIA_BUCKET)
    .download(photo.storage_path);
  if (data) {
    await putFile({
      id: photo.id,
      path: photo.storage_path,
      blob: data,
      state: "stored",
    });
  }
  return data;
}

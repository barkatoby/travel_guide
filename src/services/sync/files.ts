import { supabase } from "../supabase/client";
import type { SyncEngine } from "./engine";

export const MEDIA_BUCKET = "media";

/**
 * Läuft nach jedem Abgleich: lädt vorgemerkte Fotos hoch, sobald ihre Zeile
 * auf dem Server steht, und räumt Gelöschtes auf. Was scheitert, bleibt für
 * den nächsten Lauf liegen.
 */
export async function flushFiles(engine: SyncEngine) {
  const { db } = engine;
  let uploaded = false;
  for (const file of await db.files.toArray()) {
    const row = await db.rows("media").get(file.id);
    const waiting = await db.outbox.where("record_id").equals(file.id).count();
    // Noch nicht übertragen: die Datei folgt ihrer Zeile.
    if (waiting) continue;
    const bucket = supabase().storage.from(MEDIA_BUCKET);
    if (!row || row.deleted_at) {
      // Fremde Dateien schützt die Datenbank; dann bleibt nur die Kopie weg.
      if (row) {
        const { error } = await bucket.remove([file.path]);
        if (error) continue;
      }
      await db.files.delete(file.id);
    } else if (file.state === "upload" && file.blob) {
      const { error } = await bucket.upload(file.path, file.blob, {
        contentType: "image/jpeg",
      });
      // Schon vorhanden heißt: ein früherer Versuch war erfolgreich.
      if (error && !/exists|duplicate/i.test(error.message)) continue;
      await db.files.update(file.id, { state: "stored" });
      await engine.write([
        {
          table: "media",
          id: file.id,
          action: "update",
          fields: { upload_status: "uploaded" },
        },
      ]);
      uploaded = true;
    }
  }
  if (uploaded) await engine.sync();
}

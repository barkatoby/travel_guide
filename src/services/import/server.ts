/** Import eines Reiseplans auf dem Server, mit den Rechten des Benutzers. */
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { parsePlanFile } from "@/domain/plan-file";
import {
  buildImport,
  StaleError,
  type Row,
  type Snapshot,
} from "@/domain/plan-import";
import { failure } from "../routing/api";
import type { Database, Json } from "../supabase/database.types";

const day = z.iso.date().refine((d) => d >= "1900" && d < "2200");

export const importRequestSchema = z.object({
  file: z.string(),
  tripId: z.uuid().optional(),
  startDate: day.optional(),
  /** Kennung einer neuen Reise, je geladener Datei gleich. */
  newTripId: z.uuid().optional(),
  /** Heute beim Benutzer; entscheidet, was vergangen ist. */
  today: day,
  /** Ohne Angabe gibt es nur die Vorschau. */
  approved: z.record(z.string(), z.string()).optional(),
});
export type ImportRequest = z.output<typeof importRequestSchema>;

const TABLES = [
  "trips",
  "trip_days",
  "trip_places",
  "places",
  "sources",
  "routes",
] as const;

const stale = () =>
  failure(
    409,
    "stale",
    "Der Stand hat sich seit der Vorschau geändert. Bitte neu prüfen.",
  );

export async function importPlan(
  input: ImportRequest,
  token: string,
  userId: string,
): Promise<Response> {
  let file;
  try {
    file = parsePlanFile(input.file);
  } catch (error) {
    return failure(400, "invalid_file", (error as Error).message);
  }

  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    },
  );
  const [pulled, categories] = await Promise.all([
    supabase.rpc("pull_changes"),
    supabase.from("place_categories").select("id, key"),
  ]);
  if (pulled.error || categories.error) throw pulled.error ?? categories.error;
  const changes = (pulled.data as { changes: Record<string, Row[]> }).changes;
  const snapshot = Object.fromEntries(
    TABLES.map((table) => [table, changes[table] ?? []]),
  ) as unknown as Snapshot;

  const tripId = input.tripId ?? null;
  const trip = snapshot.trips.find((t) => t.id === tripId && !t.deleted_at);
  if (tripId) {
    if (!trip) {
      return failure(404, "trip_not_found", "Die Reise wurde nicht gefunden.");
    }
    const member = changes.trip_members?.find(
      (m) => m.trip_id === tripId && m.user_id === userId,
    );
    if (member?.role !== "owner" && member?.role !== "editor") {
      return failure(403, "forbidden", "Du darfst diese Reise nur lesen.");
    }
  }

  // Schon gespeichert, nur die Antwort ging verloren.
  if (
    !tripId &&
    input.approved &&
    snapshot.trips.some((t) => t.id === input.newTripId)
  ) {
    return Response.json({
      data: { kind: "saved", tripId: input.newTripId },
    });
  }

  const startDate =
    input.startDate ??
    file.trip.start_date ??
    (trip?.start_date as string | null | undefined) ??
    null;
  if (!startDate) {
    if (input.approved) {
      return failure(400, "invalid_input", "Das Startdatum fehlt.");
    }
    return Response.json({
      data: { kind: "preview", startDate, items: [], problems: [] },
    });
  }

  let result;
  try {
    result = buildImport(file, snapshot, {
      tripId,
      startDate,
      today: input.today,
      categories: categories.data,
      approved: input.approved ?? null,
      newId: () => crypto.randomUUID(),
      newTripId: input.newTripId,
    });
  } catch (error) {
    if (error instanceof StaleError) return stale();
    throw error;
  }
  const { items, problems, newTrip, ops } = result;
  if (!input.approved) {
    return Response.json({
      data: { kind: "preview", startDate, items, problems },
    });
  }

  // Zustimmung zu etwas, das es nicht mehr gibt, gilt auch als veraltet.
  const offered = new Set(items.map((i) => i.key));
  if (Object.keys(input.approved).some((key) => !offered.has(key))) {
    return stale();
  }
  const saved = await supabase.rpc("import_trip_plan", {
    p_new_trip: newTrip as unknown as Json,
    p_operations: ops as unknown as Json,
  });
  if (saved.error) {
    if (saved.error.message === "import_conflict") return stale();
    if (saved.error.message === "import_rejected") {
      return failure(
        422,
        "rejected",
        "Die Datenbank hat eine Änderung abgelehnt. Nichts wurde gespeichert.",
      );
    }
    throw saved.error;
  }
  return Response.json({
    data: { kind: "saved", tripId: newTrip?.id ?? tripId },
  });
}

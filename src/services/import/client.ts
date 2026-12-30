/** Vorschau und Speichern eines Reiseplans, aus dem Browser. */
import type { PlanItem } from "@/domain/plan-import";
import { localToday } from "@/domain/trips";
import { call } from "../routing/client";
import { getStatus, syncNow } from "../sync/session";

export type ImportAnswer =
  | {
      kind: "preview";
      startDate: string | null;
      items: PlanItem[];
      problems: string[];
    }
  | { kind: "saved"; tripId: string };

export async function requestImport(input: {
  file: string;
  tripId?: string;
  startDate?: string;
  newTripId?: string;
  approved?: Record<string, string>;
}): Promise<ImportAnswer> {
  // Der Server vergleicht mit seinem Stand: erst Offenes übertragen.
  await syncNow();
  const { pending, problems } = getStatus();
  if (pending + problems > 0) {
    throw new Error(
      "Es gibt noch nicht übertragene oder strittige Änderungen. Kläre sie zuerst.",
    );
  }
  const answer = await call<ImportAnswer>("/api/trips/import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...input, today: localToday() }),
  });
  // Gespeichert ist gespeichert: Ein Fehler beim Abholen zählt hier nicht.
  if (answer.kind === "saved") await syncNow({ full: true }).catch(() => {});
  return answer;
}

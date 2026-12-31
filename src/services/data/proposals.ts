/** Vorschläge von Claude, die auf eine Entscheidung warten (nur online). */
import { supabase } from "../supabase/client";
import { unwrap } from "./errors";

export interface PendingProposal {
  id: string;
  tripId: string | null;
  summary: string;
  tripName: string;
  startDate: string;
  /** Der Plan als Dateiinhalt für die Importvorschau. */
  content: string;
  createdAt: string;
}

export async function listProposals(
  tripId?: string,
): Promise<PendingProposal[]> {
  let query = supabase()
    .from("ai_action_proposals")
    .select("id, trip_id, payload, created_at")
    .eq("status", "pending")
    .eq("tool", "propose_plan")
    .order("created_at");
  if (tripId) query = query.eq("trip_id", tripId);
  // Eine verbundene App kann auch Ungeprüftes ablegen: nur Text anzeigen.
  const text = (value: unknown, fallback: string) =>
    typeof value === "string" && value ? value : fallback;
  return unwrap(await query).map((row) => {
    const payload = row.payload as {
      plan?: { trip?: { name?: string } };
      startDate?: string;
      summary?: string;
    };
    return {
      id: row.id,
      tripId: row.trip_id,
      summary: text(payload.summary, ""),
      tripName: text(payload.plan?.trip?.name, "Reiseplan"),
      startDate: text(payload.startDate, ""),
      content: JSON.stringify(payload.plan ?? null),
      createdAt: row.created_at,
    };
  });
}

async function setStatus(
  id: string,
  status: "confirmed" | "executed" | "rejected",
) {
  unwrap(
    await supabase()
      .from("ai_action_proposals")
      .update({ status, decided_at: new Date().toISOString() })
      .eq("id", id)
      .select("id"),
  );
}

export const rejectProposal = (id: string) => setStatus(id, "rejected");

/** Nach dem Übernehmen; die Zustände folgen nacheinander (guard_proposal). */
export async function closeProposal(id: string) {
  await setStatus(id, "confirmed");
  await setStatus(id, "executed");
}

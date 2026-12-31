/** Zugriff mit dem Token der verbundenen App: RLS begrenzt, was sie sieht. */
import { createClient } from "@supabase/supabase-js";
import type { Row, Snapshot } from "@/domain/plan-import";
import type { Database, Json } from "../supabase/database.types";
import type { TravelData } from "./server";

export function supabaseTravelData(token: string, userId: string): TravelData {
  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    },
  );
  return {
    async load() {
      const [pulled, categories] = await Promise.all([
        supabase.rpc("pull_changes"),
        supabase.from("place_categories").select("id, key"),
      ]);
      if (pulled.error || categories.error) {
        throw pulled.error ?? categories.error;
      }
      const { changes } = pulled.data as { changes: Record<string, Row[]> };
      const table = (name: string) => changes[name] ?? [];
      return {
        snapshot: {
          trips: table("trips"),
          trip_days: table("trip_days"),
          trip_places: table("trip_places"),
          places: table("places"),
          sources: table("sources"),
          routes: table("routes"),
        } satisfies Snapshot,
        categories: categories.data,
        roles: Object.fromEntries(
          table("trip_members")
            .filter((m) => m.user_id === userId)
            .map((m) => [m.trip_id as string, m.role as string]),
        ),
      };
    },
    async pending() {
      const { count, error } = await supabase
        .from("ai_action_proposals")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending");
      if (error) throw error;
      return count ?? 0;
    },
    async save({ tripId, payload }) {
      const { error } = await supabase.from("ai_action_proposals").insert({
        trip_id: tripId,
        tool: "propose_plan",
        payload: payload as unknown as NonNullable<Json>,
      });
      if (error) throw error;
    },
  };
}

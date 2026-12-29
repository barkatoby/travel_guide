import type { Json } from "../supabase/database.types";
import { supabase } from "../supabase/client";
import { unwrap } from "../data/errors";
import type { Changes, ServerResult, Transport } from "./engine";

export const supabaseTransport: Transport = {
  async push(operations) {
    return unwrap(
      await supabase().rpc("apply_sync_operations", {
        p_operations: operations.map((op) => ({
          id: op.id,
          table: op.table,
          record_id: op.record_id,
          action: op.action,
          base_version: op.base_version,
          fields: op.fields,
        })) as Json,
      }),
    ) as unknown as ServerResult[];
  },

  async pull(cursor) {
    const data = unwrap(
      await supabase().rpc("pull_changes", { p_since: cursor ?? undefined }),
    ) as unknown as Changes;
    // Stammdaten ändern sich selten: nur beim vollständigen Abruf.
    if (cursor === null) {
      data.categories = unwrap(
        await supabase()
          .from("place_categories")
          .select("id, key, label")
          .order("label"),
      );
    }
    return data;
  },
};

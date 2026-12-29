import type { ChecklistKind } from "@/domain/checklist";
import type { Row } from "../local-db/db";
import { localDb, save } from "../sync/session";

export type ChecklistItem = Row<"checklist_items">;

export async function listChecklist(tripId: string, kind: ChecklistKind) {
  const db = await localDb();
  const rows = (await db
    .rows("checklist_items")
    .toArray()) as unknown as ChecklistItem[];
  return rows
    .filter((r) => r.trip_id === tripId && r.kind === kind && !r.deleted_at)
    .sort(
      (a, b) =>
        a.created_at.localeCompare(b.created_at) ||
        a.title.localeCompare(b.title, "de"),
    );
}

export async function addChecklistItem(
  tripId: string,
  kind: ChecklistKind,
  title: string,
  category: string | null,
) {
  await save([
    {
      table: "checklist_items",
      id: crypto.randomUUID(),
      action: "insert",
      fields: { trip_id: tripId, kind, title, category, done: false },
    },
  ]);
}

const update = (id: string, fields: Record<string, unknown>) =>
  save([{ table: "checklist_items", id, action: "update", fields }]);

export const setChecklistDone = (id: string, done: boolean) =>
  update(id, { done });

export const deleteChecklistItem = (id: string) =>
  update(id, { deleted_at: new Date().toISOString() });

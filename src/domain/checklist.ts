/** Packliste und offene Punkte einer Reise. */
export type ChecklistKind = "packing" | "todo";

export interface ChecklistEntry {
  id: string;
  category: string | null;
  title: string;
  done: boolean;
}

export const NO_CHECKLIST_CATEGORY = "Sonstiges";

/** Gruppen in der Reihenfolge ihres ersten Eintrags. */
export function groupByCategory<T extends ChecklistEntry>(items: T[]) {
  return [...Map.groupBy(items, (i) => i.category ?? NO_CHECKLIST_CATEGORY)];
}

export const doneCount = (items: ChecklistEntry[]) =>
  items.filter((i) => i.done).length;

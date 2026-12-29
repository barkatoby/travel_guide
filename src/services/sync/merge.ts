import type { AnyRow, Operation } from "../local-db/db";

/** Reine Regeln des Abgleichs (ADR 0004). */

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, v]) => `${JSON.stringify(key)}:${stable(v)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

export const sameValue = (a: unknown, b: unknown) => stable(a) === stable(b);

/**
 * Ein Konflikt lässt sich selbst auflösen, wenn der Server die Felder, die hier
 * geändert wurden, seit dem gemeinsamen Stand nicht angefasst hat.
 */
export function canAutoMerge(op: Operation, server: AnyRow): boolean {
  return Object.keys(op.local).every((key) =>
    sameValue(server[key], op.before[key]),
  );
}

/** Fasst eine neue Änderung mit einer noch nicht gesendeten zusammen. */
export function mergeOperation(old: Operation, next: Operation): Operation {
  return {
    ...old,
    fields: { ...old.fields, ...next.fields },
    local: { ...old.local, ...next.local },
    // Der älteste Ausgangswert zählt.
    before: { ...next.before, ...old.before },
  };
}

/** Legt noch offene Änderungen über den Stand des Servers. */
export function applyPending(
  row: AnyRow | undefined,
  operations: Operation[],
): AnyRow | undefined {
  return operations.reduce<AnyRow | undefined>((current, op) => {
    if (op.status === "failed") return current;
    if (current) return { ...current, ...op.local };
    return op.action === "insert"
      ? { ...op.local, id: op.record_id }
      : undefined;
  }, row);
}

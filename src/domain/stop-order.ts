/** Ablegen eines Zwischenstopps beim Ziehen. */
export interface DropTarget {
  dayId: string;
  /** Stelle unter den Stopps des Tages, ohne den gezogenen gezählt. */
  index: number;
}

/**
 * Die neue Reihenfolge des Zieltags, oder null, wenn sich nichts ändert.
 * `current` sind die Stopps dieses Tages, der gezogene eingeschlossen.
 */
export function dropStop(
  current: string[],
  dragged: string,
  index: number,
): string[] | null {
  const next = current.filter((id) => id !== dragged);
  next.splice(index, 0, dragged);
  const same =
    next.length === current.length && next.every((id, i) => id === current[i]);
  return same ? null : next;
}

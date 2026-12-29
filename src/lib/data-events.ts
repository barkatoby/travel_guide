/** Meldet, dass sich lokale Daten geändert haben. */
const listeners = new Set<() => void>();

export function onDataChanged(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const emitDataChanged = () =>
  listeners.forEach((listener) => listener());

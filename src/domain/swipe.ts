const MIN_DISTANCE = 60;

/** Wischen über den Bildschirm: 1 = weiter, -1 = zurück, 0 = kein Blättern. */
export function swipeStep(dx: number, dy: number): -1 | 0 | 1 {
  // Deutlich waagerecht, sonst ist es Scrollen.
  if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < 2 * Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}

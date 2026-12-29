/**
 * NUL und halbe Zeichen lehnt Postgres schon beim Lesen der Anfrage ab. Damit
 * scheitert der ganze Abgleich, nicht nur die eine Änderung.
 */
export const isStorable = (text: string) =>
  !text.includes("\u0000") && text.isWellFormed();

/** Kürzt und entfernt, was sich nicht speichern lässt. */
export const storable = (text: string, max: number) =>
  text.replaceAll("\u0000", "").slice(0, max).toWellFormed();

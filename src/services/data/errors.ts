/** Fehler mit einer Meldung, die Benutzern gezeigt werden darf. */
export class DataError extends Error {}

const MESSAGES: Record<string, string> = {
  trip_needs_owner: "Eine Reise braucht mindestens einen Owner.",
  only_owner_can_delete_trip: "Nur ein Owner kann die Reise löschen.",
  invitation_invalid:
    "Diese Einladung ist abgelaufen, widerrufen, schon benutzt oder für eine andere E-Mail-Adresse.",
  place_not_in_trip: "Der Ort gehört nicht zu dieser Reise.",
  place_in_other_trip: "Der Ort gehört schon zu einer anderen Reise.",
  "row-level security": "Dafür fehlt dir die Berechtigung.",
  "permission denied": "Dafür fehlt dir die Berechtigung.",
  "duplicate key": "Diesen Eintrag gibt es schon.",
  "Invalid login credentials": "E-Mail-Adresse oder Passwort stimmt nicht.",
  "Email not confirmed":
    "Bitte bestätige zuerst deine E-Mail-Adresse über den Link in der Mail.",
  "User already registered": "Für diese Adresse gibt es schon ein Konto.",
};

export function toDataError(error: {
  message?: string;
  code?: string;
}): DataError {
  const message = error.message ?? "";
  const known = Object.keys(MESSAGES).find((key) => message.includes(key));
  if (known) return new DataError(MESSAGES[known]);
  if (error.code === "42501") {
    return new DataError("Dafür fehlt dir die Berechtigung.");
  }
  if (error.code === "23505") {
    return new DataError("Diesen Eintrag gibt es schon.");
  }
  if (/fetch|network/i.test(message)) {
    return new DataError("Keine Verbindung zum Server.");
  }
  return new DataError(`Das hat nicht geklappt. (${message || "unbekannt"})`);
}

/** Packt die Antwort von supabase-js aus. */
export function unwrap<T>(response: {
  data: T;
  error: { message: string; code?: string } | null;
}): NonNullable<T> {
  if (response.error) throw toDataError(response.error);
  return response.data as NonNullable<T>;
}

/**
 * Änderungen greifen nur auf den Stand, den der Benutzer gesehen hat. Trifft
 * eine Änderung keine Zeile, wurde nichts überschrieben.
 */
export function expectChanged(rows: unknown[]): void {
  if (rows.length === 0) {
    throw new DataError(
      "Nicht gespeichert: Der Eintrag wurde inzwischen geändert, oder dir fehlt die Berechtigung. Bitte lade neu.",
    );
  }
}

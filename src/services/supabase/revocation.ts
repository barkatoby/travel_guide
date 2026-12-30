/**
 * Merkt sich, ob der Anmeldedienst die Sitzung beendet hat, etwa nach „Auf
 * allen Geräten abmelden“ (ADR 0019). supabase-js meldet nur, dass die Sitzung
 * weg ist, nicht warum. Ein gestörter Dienst darf nichts löschen.
 */
const KEY = "session-revoked";

const CODES = [
  "refresh_token_not_found",
  "session_not_found",
  "user_not_found",
  "user_banned",
];

/** Nur hier geht es um die gespeicherte Sitzung, nicht um eine Anmeldung. */
const SESSION_CHECK = /\/auth\/v1\/(token\?grant_type=refresh_token|user\b)/;
const NEW_SESSION = /\/auth\/v1\/token\?/;

export const isRevoked = () => localStorage.getItem(KEY) !== null;

export function watchRevocation(fetcher: typeof fetch): typeof fetch {
  return async (input, init) => {
    const response = await fetcher(input, init);
    const url = input instanceof Request ? input.url : String(input);
    if (response.ok) {
      if (NEW_SESSION.test(url)) localStorage.removeItem(KEY);
    } else if (SESSION_CHECK.test(url)) {
      const body = await response
        .clone()
        .json()
        .catch(() => null);
      if (CODES.includes(body?.error_code ?? body?.code)) {
        localStorage.setItem(KEY, "1");
      }
    }
    return response;
  };
}

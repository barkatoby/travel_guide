/**
 * Verbundene Apps wie Claude melden sich mit einem OAuth-Token an. Es trägt den
 * Anspruch `client_id`, die Anmeldung in der App nicht. Die Unterschrift prüft
 * der Anmeldedienst, hier wird nur gelesen.
 */
export function oauthClientId(token: string): string | null {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { client_id } = JSON.parse(atob(payload)) as { client_id?: unknown };
    return typeof client_id === "string" && client_id ? client_id : null;
  } catch {
    return null;
  }
}

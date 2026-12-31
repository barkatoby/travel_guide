/**
 * Nur Claude darf sich verbinden. Der Anmeldedienst lässt jede App sich selbst
 * anmelden; ohne diese Prüfung könnte ein fremder Link um Zustimmung bitten.
 */
const CALLBACKS = [
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
];

export function isAllowedRedirect(uri: string): boolean {
  try {
    const { origin, pathname, username, password } = new URL(uri);
    return !username && !password && CALLBACKS.includes(origin + pathname);
  } catch {
    return false;
  }
}

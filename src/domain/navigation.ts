/**
 * Verlauf innerhalb der App. Auf dem iPhone fehlt der App auf dem
 * Home-Bildschirm der Zurück-Knopf des Browsers.
 */

const MAX_ENTRIES = 30;

/** Seiten, die nur weiterleiten; „Zurück“ dorthin liefe im Kreis. */
const REDIRECTS = ["/planung", "/reise-orte"];

/** Nimmt eine Seite in den Verlauf auf; ein Rückweg baut ihn wieder ab. */
export function visit(stack: string[], path: string): string[] {
  if (stack.at(-1) === path || REDIRECTS.includes(path)) return stack;
  if (stack.at(-2) === path) return stack.slice(0, -1);
  return [...stack, path].slice(-MAX_ENTRIES);
}

/** Übergeordnete Seite, wenn es keine Vorgeschichte gibt. */
export function parentPath(path: string): string {
  const parts = path.split("?")[0].split("/").filter(Boolean);
  if (parts[0] === "fahrzeug") return "/einstellungen";
  return `/${parts.slice(0, -1).join("/")}`;
}

export function backTarget(stack: string[], path: string): string {
  const known = stack.at(-1) === path ? stack.at(-2) : stack.at(-1);
  return known ?? parentPath(path);
}

/** Welcher Knopf der Leiste zur Seite gehört. */
export function menuEntry(pathname: string): string {
  if (pathname === "/" || pathname === "/heute") return pathname;
  if (pathname.endsWith("/planung")) return "/planung";
  if (pathname === "/karte") return "/karte";
  if (
    pathname === "/reise-orte" ||
    /^\/(reisen\/[^/]+\/)?orte(\/|$)/.test(pathname)
  )
    return "/reise-orte";
  return "/mehr";
}

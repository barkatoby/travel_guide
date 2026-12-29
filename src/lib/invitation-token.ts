/**
 * Merkt sich das Token auf diesem Gerät, bis es eingelöst ist: Wer erst ein
 * Konto anlegt und die E-Mail bestätigt, kommt ohne den Link zurück.
 */
const KEY = "pending-invitation";

export function rememberInvitation() {
  if (location.pathname !== "/einladung") return;
  const token = location.hash.slice(1);
  if (token) localStorage.setItem(KEY, token);
}

export function readInvitation(): string | null {
  return location.hash.slice(1) || localStorage.getItem(KEY);
}

export function forgetInvitation() {
  localStorage.removeItem(KEY);
  history.replaceState(null, "", location.pathname);
}

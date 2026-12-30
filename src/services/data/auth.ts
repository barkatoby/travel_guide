import { supabase } from "../supabase/client";
import { isRevoked } from "../supabase/revocation";
import { toDataError } from "./errors";

export interface SessionUser {
  id: string;
  email: string;
}

const REMEMBERED = "last-user";

const hasSession = () =>
  Object.keys(localStorage).some((key) => /^sb-.+-auth-token$/.test(key));

const remembered = (): SessionUser | null => {
  const value = localStorage.getItem(REMEMBERED);
  return value ? (JSON.parse(value) as SessionUser) : null;
};

/**
 * Wer zuletzt angemeldet war, solange supabase-js dessen Sitzung noch hält.
 * So öffnet die App ihre Daten auch offline mit abgelaufenem Token.
 */
export function rememberedUser(): SessionUser | null {
  return hasSession() ? remembered() : null;
}

/** Konto, dessen Sitzung der Server beendet hat und dessen Daten noch da sind. */
export function revokedUser(): string | null {
  return !hasSession() && isRevoked() ? (remembered()?.id ?? null) : null;
}

/** Nach dem Löschen der Daten; eine neue Anmeldung bleibt gemerkt. */
export function forgetRevokedUser() {
  if (!hasSession()) localStorage.removeItem(REMEMBERED);
}

export function onSessionChange(
  listener: (user: SessionUser | null) => void,
  onRevoked: (userId: string) => void,
) {
  const { data } = supabase().auth.onAuthStateChange((event, session) => {
    if (session) {
      const user = { id: session.user.id, email: session.user.email ?? "" };
      localStorage.setItem(REMEMBERED, JSON.stringify(user));
      listener(user);
      return;
    }
    // Auch beim Start: Die Sitzung kann schon davor verworfen worden sein.
    const revoked = revokedUser();
    if (revoked) {
      onRevoked(revoked);
      listener(null);
    } else if (event === "SIGNED_OUT") {
      localStorage.removeItem(REMEMBERED);
      listener(null);
    } else {
      listener(rememberedUser());
    }
  });
  return () => data.subscription.unsubscribe();
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase().auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw toDataError(error);
}

/** Liefert false, wenn die Adresse erst noch bestätigt werden muss. */
export async function signUp(
  email: string,
  password: string,
  displayName: string,
): Promise<boolean> {
  const { data, error } = await supabase().auth.signUp({
    email,
    password,
    options: {
      data: { display_name: displayName },
      emailRedirectTo: location.origin,
    },
  });
  if (error) throw toDataError(error);
  return data.session !== null;
}

/**
 * „local“ meldet nur dieses Gerät ab und geht auch ohne Verbindung, „global“
 * beendet alle Sitzungen des Kontos.
 */
export async function signOut(scope: "local" | "global" = "local") {
  const { error } = await supabase().auth.signOut({ scope });
  if (error) throw toDataError(error);
}

export async function requestPasswordReset(email: string) {
  const { error } = await supabase().auth.resetPasswordForEmail(email, {
    redirectTo: `${location.origin}/neues-passwort`,
  });
  if (error) throw toDataError(error);
}

/**
 * `current` fehlt nur beim Zurücksetzen per E-Mail. Die Prüfung hier schützt
 * ein offen liegendes Gerät; serverseitig erzwingt sie erst die Einstellung in
 * Supabase.
 */
export async function updatePassword(
  password: string,
  current?: { email: string; password: string },
) {
  if (current) {
    const { error } = await supabase().auth.signInWithPassword(current);
    if (error) {
      throw toDataError(
        error.code === "invalid_credentials"
          ? { message: "Das aktuelle Passwort stimmt nicht." }
          : error,
      );
    }
  }
  const { error } = await supabase().auth.updateUser({
    password,
    ...(current && { current_password: current.password }),
  });
  if (error) throw toDataError(error);
}

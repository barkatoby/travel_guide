import { supabase } from "../supabase/client";
import { toDataError } from "./errors";

export interface SessionUser {
  id: string;
  email: string;
}

export function onSessionChange(listener: (user: SessionUser | null) => void) {
  const { data } = supabase().auth.onAuthStateChange((_event, session) => {
    listener(
      session ? { id: session.user.id, email: session.user.email ?? "" } : null,
    );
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

export async function signOut() {
  const { error } = await supabase().auth.signOut();
  if (error) throw toDataError(error);
}

export async function requestPasswordReset(email: string) {
  const { error } = await supabase().auth.resetPasswordForEmail(email, {
    redirectTo: `${location.origin}/neues-passwort`,
  });
  if (error) throw toDataError(error);
}

export async function updatePassword(password: string) {
  const { error } = await supabase().auth.updateUser({ password });
  if (error) throw toDataError(error);
}

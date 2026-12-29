/** Gemeinsames der Route Handler: Sitzung prüfen und Antworten formen. */
import { createClient } from "@supabase/supabase-js";
import { ServiceError } from "./errors";

export const failure = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status });

/** Prüft das Zugriffstoken beim Anmeldedienst. */
export async function isSignedIn(request: Request): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!url || !key || !token) return false;
  const client = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await client.auth.getUser(token);
  return !error && !!data.user;
}

export async function respond(
  request: Request,
  action: () => Promise<Response>,
): Promise<Response> {
  if (!(await isSignedIn(request))) {
    return failure(401, "not_authenticated", "Bitte melde dich an.");
  }
  try {
    return await action();
  } catch (error) {
    if (error instanceof ServiceError) {
      return failure(error.status, error.code, error.message);
    }
    return failure(503, "unavailable", "Der Dienst ist nicht erreichbar.");
  }
}

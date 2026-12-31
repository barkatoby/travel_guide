/** Gemeinsames der Route Handler: Sitzung prüfen und Antworten formen. */
import { createClient } from "@supabase/supabase-js";
import { oauthClientId } from "../ai/token";
import { ServiceError } from "./errors";

export const failure = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status });

/** Kennung des angemeldeten Kontos, geprüft beim Anmeldedienst. */
export async function signedInUser(request: Request): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  // Diese Endpunkte sind für die App selbst, nicht für verbundene Apps.
  if (!url || !key || !token || oauthClientId(token)) return null;
  const client = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await client.auth.getUser(token);
  return error ? null : (data.user?.id ?? null);
}

const HOUR_MS = 3_600_000;
const calls = new Map<string, number[]>();

/**
 * Höchstzahl je Konto und Stunde, damit nicht einer die Kontingente aller
 * verbraucht. Gilt je Serverinstanz.
 */
export function withinLimit(id: string, perHour: number, now = Date.now()) {
  const recent = (calls.get(id) ?? []).filter((t) => t > now - HOUR_MS);
  if (recent.length >= perHour) return false;
  calls.set(id, [...recent, now]);
  return true;
}

export async function respond(
  request: Request,
  limit: { name: string; perHour: number },
  action: (user: string) => Promise<Response>,
): Promise<Response> {
  const user = await signedInUser(request);
  if (!user) {
    return failure(401, "not_authenticated", "Bitte melde dich an.");
  }
  if (!withinLimit(`${limit.name}:${user}`, limit.perHour)) {
    return failure(429, "rate_limited", "Zu viele Anfragen, bitte später.");
  }
  try {
    return await action(user);
  } catch (error) {
    if (error instanceof ServiceError) {
      return failure(error.status, error.code, error.message);
    }
    return failure(503, "unavailable", "Der Dienst ist nicht erreichbar.");
  }
}

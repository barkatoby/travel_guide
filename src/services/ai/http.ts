/** MCP über HTTP: ohne Sitzung auf dem Server, jede Anfrage trägt ihr Token. */
import { createMcpHandler } from "@modelcontextprotocol/server";
import { createClient } from "@supabase/supabase-js";
import { failure, withinLimit } from "../routing/api";
import { supabaseTravelData } from "./data";
import { createTravelServer } from "./server";
import { oauthClientId } from "./token";

const METADATA = "/.well-known/oauth-protected-resource/api/mcp";
/** Ein Plan von höchstens 1 MB, dazu der Umschlag. */
const MAX_BODY = 1_500_000;

/** Beschreibt Claude, wo es sich anmeldet (RFC 9728). */
export function resourceMetadata(request: Request): Response {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return failure(503, "unavailable", "Nicht eingerichtet.");
  const { origin } = new URL(request.url);
  return Response.json({
    resource: `${origin}/api/mcp`,
    authorization_servers: [`${url.replace(/\/$/, "")}/auth/v1`],
    bearer_methods_supported: ["header"],
    resource_name: "Reise-App",
  });
}

/** Nur Tokens verbundener Apps, geprüft beim Anmeldedienst. */
async function connectedUser(token: string): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !oauthClientId(token)) return null;
  const client = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await client.auth.getUser(token);
  return error ? null : (data.user?.id ?? null);
}

export async function handleMcp(request: Request): Promise<Response> {
  const token = request.headers.get("authorization")?.replace(/^Bearer /i, "");
  const user = token ? await connectedUser(token) : null;
  if (!token || !user) {
    const { origin } = new URL(request.url);
    const response = failure(401, "not_authenticated", "Bitte anmelden.");
    response.headers.set(
      "WWW-Authenticate",
      `Bearer resource_metadata="${origin}${METADATA}"`,
    );
    return response;
  }
  if (!withinLimit(`mcp:${user}`, 300)) {
    return failure(429, "rate_limited", "Zu viele Anfragen, bitte später.");
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) {
    return failure(413, "too_large", "Die Anfrage ist zu groß.");
  }
  const data = supabaseTravelData(token, user);
  return createMcpHandler(() => createTravelServer(data)).fetch(request);
}

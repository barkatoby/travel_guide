import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { watchRevocation } from "./revocation";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(url && key);

let client: SupabaseClient<Database> | null = null;

/**
 * Client für den Browser. Der Publishable Key ist öffentlich; was jemand sehen
 * und ändern darf, entscheidet Row Level Security.
 */
export function supabase(): SupabaseClient<Database> {
  if (!url || !key) throw new Error("Supabase ist nicht eingerichtet.");
  client ??= createClient<Database>(url, key, {
    global: { fetch: watchRevocation((input, init) => fetch(input, init)) },
  });
  return client;
}

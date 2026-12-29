import type { ProfileInput } from "@/domain/forms";
import { supabase } from "../supabase/client";
import { unwrap } from "./errors";

export async function getProfile(userId: string) {
  return unwrap(
    await supabase()
      .from("profiles")
      .select("id, display_name, default_currency")
      .eq("id", userId)
      .single(),
  );
}

export async function updateProfile(userId: string, input: ProfileInput) {
  unwrap(await supabase().from("profiles").update(input).eq("id", userId));
}

import type { ProfileInput } from "@/domain/forms";
import type { Row } from "../local-db/db";
import { localDb, save } from "../sync/session";
import { DataError } from "./errors";

export async function getProfile(userId: string) {
  const db = await localDb();
  const profile = (await db.rows("profiles").get(userId)) as unknown as
    Row<"profiles"> | undefined;
  if (!profile) throw new DataError("Profil nicht gefunden.");
  return profile;
}

export async function updateProfile(userId: string, input: ProfileInput) {
  await save([
    { table: "profiles", id: userId, action: "update", fields: { ...input } },
  ]);
}

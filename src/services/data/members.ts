import type { InviteInput } from "@/domain/forms";
import type { TripRole } from "@/domain/trip-permissions";
import type { Row } from "../local-db/db";
import { localDb, online } from "../sync/session";
import { supabase } from "../supabase/client";
import { expectChanged, unwrap } from "./errors";

export async function listMembers(tripId: string) {
  const db = await localDb();
  const members = (
    (await db
      .rows("trip_members")
      .toArray()) as unknown as Row<"trip_members">[]
  )
    .filter((m) => m.trip_id === tripId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const profiles = await db
    .rows("profiles")
    .bulkGet(members.map((m) => m.user_id));
  return members.map((m, i) => ({
    id: m.id,
    userId: m.user_id,
    role: m.role,
    name: (profiles[i]?.display_name as string) ?? "",
  }));
}

export async function changeRole(memberId: string, role: TripRole) {
  await online(async () => {
    expectChanged(
      unwrap(
        await supabase()
          .from("trip_members")
          .update({ role })
          .eq("id", memberId)
          .select("id"),
      ),
    );
  });
}

export async function removeMember(memberId: string) {
  await online(async () => {
    expectChanged(
      unwrap(
        await supabase()
          .from("trip_members")
          .delete()
          .eq("id", memberId)
          .select("id"),
      ),
    );
  });
}

export async function listOpenInvitations(tripId: string) {
  return unwrap(
    await supabase()
      .from("trip_invitations")
      .select("id, role, email, expires_at")
      .eq("trip_id", tripId)
      .is("revoked_at", null)
      .is("accepted_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("expires_at"),
  );
}

/** Gibt den Einladungslink zurück. Er lässt sich nicht erneut abrufen. */
export async function createInvitation(
  tripId: string,
  input: InviteInput,
): Promise<string> {
  const rows = await online(async () =>
    unwrap(
      await supabase().rpc("create_invitation", {
        p_trip_id: tripId,
        p_role: input.role,
        p_email: input.email ?? undefined,
        p_valid_for: `${input.days} days`,
      }),
    ),
  );
  // Das Token steht im Fragment: Es erreicht so kein Server-Protokoll.
  return `${location.origin}/einladung#${rows[0].token}`;
}

export async function revokeInvitation(invitationId: string) {
  await online(async () => {
    expectChanged(
      unwrap(
        await supabase()
          .from("trip_invitations")
          .update({ revoked_at: new Date().toISOString() })
          .eq("id", invitationId)
          .select("id"),
      ),
    );
  });
}

export async function acceptInvitation(token: string): Promise<string> {
  return online(async () =>
    unwrap(await supabase().rpc("accept_invitation", { p_token: token })),
  );
}

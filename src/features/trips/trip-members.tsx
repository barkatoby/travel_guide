"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, Select } from "@/components/field";
import { ConfirmButton, FormDialog } from "@/components/form-dialog";
import { ErrorState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { inviteSchema } from "@/domain/forms";
import {
  canOnTrip,
  TRIP_ROLES,
  type TripRole,
} from "@/domain/trip-permissions";
import { useUser } from "@/features/auth/session";
import { formatDate } from "@/lib/format";
import { useQuery } from "@/lib/use-query";
import {
  changeRole,
  createInvitation,
  listMembers,
  listOpenInvitations,
  removeMember,
  revokeInvitation,
} from "@/services/data/members";
import { ROLE_LABELS } from "./roles";

export function TripMembers({
  tripId,
  role,
}: {
  tripId: string;
  role: TripRole;
}) {
  const user = useUser();
  const router = useRouter();
  const manage = canOnTrip(role, "trip:manage-members");
  const members = useQuery(`members:${tripId}`, () => listMembers(tripId));
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    members.reload();
  }

  return (
    <section className="flex flex-col gap-3">
      <h2>Mitreisende</h2>
      {members.error && (
        <ErrorState error={members.error} onRetry={members.reload} />
      )}
      {!members.data && !members.error && <Loading />}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <ul className="divide-y rounded-xl border bg-card">
        {members.data?.map((member) => {
          const self = member.userId === user.id;
          const name = member.name || "Ohne Namen";
          return (
            <li
              key={member.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3"
            >
              <span>
                {name}
                {self && " (du)"}
              </span>
              <span className="flex items-center gap-2">
                {manage ? (
                  <Select
                    aria-label={`Rolle von ${name}`}
                    className="w-32"
                    value={member.role}
                    onChange={(event) => {
                      const next = event.target.value as TripRole;
                      run(() => changeRole(member.id, next)).then(() => {
                        if (self) location.reload();
                      });
                    }}
                  >
                    {TRIP_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <span className="text-muted-foreground">
                    {ROLE_LABELS[member.role]}
                  </span>
                )}
                {(manage || self) && (
                  <ConfirmButton
                    trigger={self ? "Verlassen" : "Entfernen"}
                    triggerProps={{ variant: "ghost" }}
                    triggerLabel={
                      self ? "Reise verlassen" : `${name} entfernen`
                    }
                    title={self ? "Reise verlassen?" : `${name} entfernen?`}
                    description={
                      self
                        ? "Du verlierst den Zugriff, auch auf deine privaten Einträge zu dieser Reise."
                        : "Die Person verliert den Zugriff auf diese Reise."
                    }
                    confirmLabel={self ? "Verlassen" : "Entfernen"}
                    onConfirm={async () => {
                      await removeMember(member.id);
                      if (self) router.push("/reisen");
                      else members.reload();
                    }}
                  />
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {manage && <Invitations tripId={tripId} />}
    </section>
  );
}

function Invitations({ tripId }: { tripId: string }) {
  const open = useQuery(`invitations:${tripId}`, () =>
    listOpenInvitations(tripId),
  );
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <div>
        <FormDialog
          title="Jemanden einladen"
          trigger="Jemanden einladen"
          triggerProps={{ variant: "outline" }}
          schema={inviteSchema}
          submitLabel="Link erzeugen"
          onSubmit={async (input) => {
            setLink(await createInvitation(tripId, input));
            setCopied(false);
            open.reload();
          }}
        >
          {(errors) => (
            <>
              <Field label="Rolle" error={errors.role}>
                <Select name="role" defaultValue="editor">
                  <option value="editor">Editor: darf mitplanen</option>
                  <option value="viewer">Viewer: darf nur ansehen</option>
                </Select>
              </Field>
              <Field
                label="E-Mail (freiwillig)"
                hint="Dann kann nur dieses Konto den Link einlösen."
                error={errors.email}
              >
                <Input name="email" type="email" />
              </Field>
              <Field label="Gültig für" error={errors.days}>
                <Select name="days" defaultValue="7">
                  <option value="1">1 Tag</option>
                  <option value="7">7 Tage</option>
                  <option value="30">30 Tage</option>
                </Select>
              </Field>
            </>
          )}
        </FormDialog>
      </div>
      {link && (
        <div className="flex flex-col gap-2 rounded-lg border-l-4 border-signal bg-card p-3">
          <p className="text-sm">
            Schick diesen Link selbst weiter. Er gilt einmal und wird nicht noch
            einmal angezeigt.
          </p>
          <Input
            readOnly
            value={link}
            aria-label="Einladungslink"
            onFocus={(event) => event.target.select()}
          />
          <Button
            variant="secondary"
            onClick={async () => {
              await navigator.clipboard.writeText(link);
              setCopied(true);
            }}
          >
            {copied ? "Kopiert" : "Link kopieren"}
          </Button>
        </div>
      )}
      {open.error && <ErrorState error={open.error} onRetry={open.reload} />}
      {!!open.data?.length && (
        <ul className="divide-y rounded-xl border bg-card">
          {open.data.map((invitation) => (
            <li
              key={invitation.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3"
            >
              <span className="text-sm">
                Offene Einladung als {ROLE_LABELS[invitation.role]}
                {invitation.email && ` für ${invitation.email}`}, gültig bis{" "}
                {formatDate(invitation.expires_at)}
              </span>
              <ConfirmButton
                trigger="Widerrufen"
                triggerProps={{ variant: "ghost" }}
                title="Einladung widerrufen?"
                description="Der Link lässt sich danach nicht mehr einlösen."
                confirmLabel="Widerrufen"
                onConfirm={async () => {
                  await revokeInvitation(invitation.id);
                  setLink(null);
                  open.reload();
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

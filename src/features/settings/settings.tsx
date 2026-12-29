"use client";

import { useState } from "react";
import { z } from "zod";
import { Field } from "@/components/field";
import { Form } from "@/components/form-dialog";
import { ErrorState, Loading, PageHeader } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { profileSchema } from "@/domain/forms";
import { useUser } from "@/features/auth/session";
import { useQuery } from "@/lib/use-query";
import { signOut, updatePassword } from "@/services/data/auth";
import { getProfile, updateProfile } from "@/services/data/profile";

export function Settings() {
  const user = useUser();
  const profile = useQuery(`profile:${user.id}`, () => getProfile(user.id));
  const [saved, setSaved] = useState<string | null>(null);

  return (
    <>
      <PageHeader title="Einstellungen" meta={user.email} />
      {saved && <p role="status">{saved}</p>}
      <section className="flex max-w-sm flex-col gap-3">
        <h2>Profil</h2>
        {profile.error && (
          <ErrorState error={profile.error} onRetry={profile.reload} />
        )}
        {!profile.data && !profile.error && <Loading />}
        {profile.data && (
          <Form
            schema={profileSchema}
            submitLabel="Profil speichern"
            onSubmit={async (input) => {
              await updateProfile(user.id, input);
              setSaved("Profil gespeichert.");
              profile.reload();
            }}
          >
            {(errors) => (
              <>
                <Field label="Anzeigename" error={errors.display_name}>
                  <Input
                    name="display_name"
                    defaultValue={profile.data!.display_name}
                  />
                </Field>
                <Field label="Standardwährung" error={errors.default_currency}>
                  <Input
                    name="default_currency"
                    maxLength={3}
                    defaultValue={profile.data!.default_currency}
                  />
                </Field>
              </>
            )}
          </Form>
        )}
      </section>
      <section className="flex max-w-sm flex-col gap-3">
        <h2>Passwort</h2>
        <NewPasswordForm onDone={() => setSaved("Passwort geändert.")} />
      </section>
      <section>
        <Button variant="outline" onClick={signOut}>
          Abmelden
        </Button>
      </section>
    </>
  );
}

export function NewPasswordForm({ onDone }: { onDone: () => void }) {
  return (
    <Form
      schema={z.object({
        password: z.string().min(8, "Mindestens 8 Zeichen.").max(72),
      })}
      submitLabel="Passwort speichern"
      onSubmit={async ({ password }) => {
        await updatePassword(password);
        onDone();
      }}
    >
      {(errors) => (
        <Field label="Neues Passwort" error={errors.password}>
          <Input name="password" type="password" autoComplete="new-password" />
        </Field>
      )}
    </Form>
  );
}

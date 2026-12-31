"use client";

import Link from "next/link";
import { useState } from "react";
import { z } from "zod";
import { Field } from "@/components/field";
import { Connections } from "@/features/assistant/connections";
import { ConfirmButton, Form } from "@/components/form-dialog";
import { ErrorState, Loading, PageHeader } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { profileSchema } from "@/domain/forms";
import { clearDeviceData } from "@/features/auth/device-data";
import { useUser } from "@/features/auth/session";
import { useSyncStatus } from "@/features/offline/use-sync-status";
import { ErrorLogSection } from "./error-log-section";
import { OfflineMapsSection } from "@/features/offline-maps/settings-section";
import { useQuery } from "@/lib/use-query";
import { VehiclesSection } from "./vehicles-section";
import { signOut, updatePassword } from "@/services/data/auth";
import { getProfile, updateProfile } from "@/services/data/profile";

export function Settings() {
  const user = useUser();
  const profile = useQuery(`profile:${user.id}`, () => getProfile(user.id));
  const [saved, setSaved] = useState<string | null>(null);
  const { pending, problems, uploads } = useSyncStatus();
  const open = pending + problems + uploads;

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
                <input type="hidden" name="default_currency" value="EUR" />
              </>
            )}
          </Form>
        )}
      </section>
      <section className="flex max-w-sm flex-col gap-3">
        <h2>Passwort</h2>
        <p className="text-sm text-muted-foreground">
          Beim Ändern werden andere Geräte abgemeldet und löschen ihre
          Reisedaten.
        </p>
        <NewPasswordForm
          email={user.email}
          onDone={() => setSaved("Passwort geändert.")}
        />
      </section>
      <VehiclesSection />
      <Connections />
      <OfflineMapsSection />
      <ErrorLogSection />
      <section className="flex flex-col items-start gap-2">
        <h2>Gerät</h2>
        <Link href="/abgleich" className="py-2 underline">
          Abgleich und Offline-Daten
        </Link>
        {open > 0 ? (
          <ConfirmButton
            trigger="Abmelden"
            triggerProps={{ variant: "outline" }}
            title="Trotz offener Änderungen abmelden?"
            description={`${open} Änderungen oder Fotos sind noch nicht übertragen. Beim Abmelden werden die Daten auf diesem Gerät gelöscht, diese Änderungen gehen verloren.`}
            confirmLabel="Abmelden und verwerfen"
            onConfirm={() => leave(user.id)}
          />
        ) : (
          <Button variant="outline" onClick={() => leave(user.id)}>
            Abmelden
          </Button>
        )}
        <ConfirmButton
          trigger="Auf allen Geräten abmelden"
          triggerProps={{ variant: "ghost" }}
          title="Alle Sitzungen beenden?"
          description={`Andere Geräte werden spätestens nach einer Stunde abgemeldet, sobald sie online sind, und löschen dann ihre Reisedaten. Dort noch nicht übertragene Änderungen gehen verloren.${
            open > 0
              ? ` ${open} noch nicht übertragene Änderungen auf diesem Gerät gehen verloren.`
              : ""
          }`}
          confirmLabel="Überall abmelden"
          onConfirm={() => leave(user.id, "global")}
        />
        <p className="text-sm text-muted-foreground">
          Beim Abmelden werden die Reisedaten von diesem Gerät gelöscht.
        </p>
      </section>
    </>
  );
}

async function leave(userId: string, scope: "local" | "global" = "local") {
  // Vor dem Löschen prüfen: Ohne Netz lässt sich nichts anderes abmelden.
  if (scope === "global" && !navigator.onLine) {
    throw new Error("Dafür brauchst du eine Verbindung.");
  }
  await clearDeviceData(userId);
  await signOut(scope);
}

/** Mit `email` wird das aktuelle Passwort verlangt. */
export function NewPasswordForm({
  email,
  onDone,
}: {
  email?: string;
  onDone: () => void;
}) {
  return (
    <Form
      schema={z.object({
        current: email
          ? z.string().min(1, "Bitte das aktuelle Passwort eingeben.")
          : z.string().optional(),
        password: z.string().min(8, "Mindestens 8 Zeichen.").max(72),
      })}
      submitLabel="Passwort speichern"
      onSubmit={async ({ current, password }) => {
        await updatePassword(
          password,
          email ? { email, password: current! } : undefined,
        );
        onDone();
      }}
    >
      {(errors) => (
        <>
          {email && (
            <Field label="Aktuelles Passwort" error={errors.current}>
              <Input
                name="current"
                type="password"
                autoComplete="current-password"
              />
            </Field>
          )}
          <Field label="Neues Passwort" error={errors.password}>
            <Input
              name="password"
              type="password"
              autoComplete="new-password"
            />
          </Field>
        </>
      )}
    </Form>
  );
}

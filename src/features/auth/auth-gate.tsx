"use client";

import { useEffect } from "react";
import { SyncBanner } from "@/features/offline/sync-banner";
import { MapPrompt } from "@/features/offline-maps/prompt";
import { AppShell } from "@/components/layout/app-shell";
import { Loading } from "@/components/states";
import { rememberInvitation } from "@/lib/invitation-token";
import { isSupabaseConfigured } from "@/services/supabase/client";
import { LoginForm } from "./login-form";
import { useSession } from "./session";

/**
 * Zeigt ohne Sitzung die Anmeldung unter derselben Adresse. So geht kein Ziel
 * verloren, auch kein Einladungslink. Den Schutz der Daten leistet RLS.
 */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const user = useSession();
  // Sichert ein Einladungstoken schon vor der Anmeldung.
  useEffect(rememberInvitation, []);

  if (!isSupabaseConfigured) {
    return (
      <main className="mx-auto max-w-md p-6">
        <h1>Noch nicht eingerichtet</h1>
        <p className="mt-3">
          Die Verbindung zur Datenbank fehlt. Trage die Werte aus{" "}
          <code>.env.example</code> ein und baue die App neu.
        </p>
      </main>
    );
  }
  if (user === undefined) {
    return (
      <main className="mx-auto w-full max-w-md p-6">
        <Loading />
      </main>
    );
  }
  if (user === null) return <LoginForm />;
  // Bei einem Kontowechsel beginnt jede Ansicht leer.
  return (
    <AppShell
      key={user.id}
      banner={
        <>
          <SyncBanner />
          <MapPrompt userId={user.id} />
        </>
      }
    >
      {children}
    </AppShell>
  );
}

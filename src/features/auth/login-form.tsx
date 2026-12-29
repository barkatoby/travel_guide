"use client";

import { useState } from "react";
import { z } from "zod";
import { Field } from "@/components/field";
import { Form } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { credentialsSchema } from "@/domain/forms";
import { requestPasswordReset, signIn, signUp } from "@/services/data/auth";

type Mode = "signin" | "signup" | "reset";

const TITLES: Record<Mode, string> = {
  signin: "Anmelden",
  signup: "Konto anlegen",
  reset: "Passwort zurücksetzen",
};

export function LoginForm() {
  const [mode, setMode] = useState<Mode>("signin");
  const [notice, setNotice] = useState<string | null>(null);

  function change(next: Mode) {
    setMode(next);
    setNotice(null);
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-5 py-10">
      <div>
        <h1>{TITLES[mode]}</h1>
        <p className="mt-2 text-muted-foreground">
          Reisen planen, gemeinsam organisieren und unterwegs nutzen.
        </p>
      </div>
      {notice && (
        <p role="status" className="rounded-lg border bg-card p-3">
          {notice}
        </p>
      )}
      {mode === "reset" ? (
        <Form
          key="reset"
          schema={z.object({
            email: z.email("Keine gültige E-Mail-Adresse."),
          })}
          submitLabel="Link schicken"
          onSubmit={async ({ email }) => {
            await requestPasswordReset(email);
            setNotice(
              "Wenn es ein Konto zu dieser Adresse gibt, ist eine E-Mail unterwegs.",
            );
          }}
        >
          {(errors) => <EmailField error={errors.email} />}
        </Form>
      ) : (
        <Form
          key={mode}
          schema={credentialsSchema}
          submitLabel={TITLES[mode]}
          onSubmit={async ({ email, password, display_name }) => {
            if (mode === "signin") return signIn(email, password);
            const active = await signUp(email, password, display_name ?? "");
            if (!active) {
              setMode("signin");
              setNotice(
                "Fast fertig: Öffne den Link in der E-Mail, die wir dir geschickt haben.",
              );
            }
          }}
        >
          {(errors) => (
            <>
              {mode === "signup" && (
                <Field
                  label="Anzeigename"
                  hint="So sehen dich Mitreisende."
                  error={errors.display_name}
                >
                  <Input name="display_name" autoComplete="nickname" />
                </Field>
              )}
              <EmailField error={errors.email} />
              <Field label="Passwort" error={errors.password}>
                <Input
                  name="password"
                  type="password"
                  autoComplete={
                    mode === "signup" ? "new-password" : "current-password"
                  }
                />
              </Field>
            </>
          )}
        </Form>
      )}
      <div className="flex flex-col items-start">
        {mode !== "signin" && (
          <Button variant="link" onClick={() => change("signin")}>
            Zur Anmeldung
          </Button>
        )}
        {mode === "signin" && (
          <>
            <Button variant="link" onClick={() => change("signup")}>
              Neues Konto anlegen
            </Button>
            <Button variant="link" onClick={() => change("reset")}>
              Passwort vergessen
            </Button>
          </>
        )}
      </div>
    </main>
  );
}

function EmailField({ error }: { error?: string }) {
  return (
    <Field label="E-Mail" error={error}>
      <Input name="email" type="email" autoComplete="email" />
    </Field>
  );
}

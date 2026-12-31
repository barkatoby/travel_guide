"use client";

import { useEffect, useState } from "react";
import { ErrorState, Loading, PageHeader } from "@/components/states";
import { Button } from "@/components/ui/button";
import { useUser } from "@/features/auth/session";
import { decideConsent, getConsent } from "@/services/data/oauth";

/** Zustimmung, dass Claude auf die Reisen dieses Kontos zugreifen darf. */
export function Consent() {
  const user = useUser();
  const [id, setId] = useState<string | null>(null);
  const [clientName, setClientName] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    const value = new URLSearchParams(window.location.search).get(
      "authorization_id",
    );
    Promise.resolve()
      .then(() => {
        if (!value) throw new Error("Hier gibt es nichts zu bestätigen.");
        return getConsent(value);
      })
      .then(
        (consent) => {
          if (!current) return;
          if (consent.kind === "redirect") {
            window.location.assign(consent.url);
            return;
          }
          setId(value);
          setClientName(consent.clientName);
        },
        (e: Error) => current && setError(e),
      );
    return () => {
      current = false;
    };
  }, []);

  async function decide(approve: boolean) {
    setBusy(true);
    setError(null);
    try {
      window.location.assign(await decideConsent(id!, approve));
    } catch (e) {
      setError(e as Error);
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Claude verbinden" meta={user.email} />
      {error && <ErrorState error={error} />}
      {!error && !clientName && <Loading />}
      {clientName && (
        <section className="flex max-w-md flex-col gap-3">
          <p>
            <strong className="break-words">{clientName}</strong> möchte auf
            deine Reisen zugreifen. Die Antwort geht an claude.ai.
          </p>
          <ul className="list-disc pl-5">
            <li>
              Liest Reisen, Tage samt Tagesnotizen, Orte, Routen mit den
              gefahrenen Etappen, Fahrzeugangaben und geplantes Budget. Diese
              Angaben werden an Claude übertragen.
            </li>
            <li>
              Kann Änderungen nur vorschlagen. Du übernimmst sie hier in der
              App.
            </li>
            <li>
              Sieht keine Buchungen, Ausgaben, Notizeinträge, Fotos oder
              Journaleinträge.
            </li>
          </ul>
          <p className="text-sm text-muted-foreground">
            Bestätige nur, wenn du das Verbinden gerade selbst in Claude
            gestartet hast. Trennen kannst du in den Einstellungen.
          </p>
          <div className="flex gap-2">
            <Button disabled={busy} onClick={() => decide(true)}>
              Zugriff erlauben
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => decide(false)}
            >
              Ablehnen
            </Button>
          </div>
        </section>
      )}
    </>
  );
}

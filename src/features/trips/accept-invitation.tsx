"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { EmptyState, PageHeader } from "@/components/states";
import { Button } from "@/components/ui/button";
import { acceptInvitation } from "@/services/data/members";
import { forgetInvitation, readInvitation } from "@/lib/invitation-token";

const noSubscription = () => () => {};

export function AcceptInvitation() {
  const router = useRouter();
  const token = useSyncExternalStore(
    noSubscription,
    readInvitation,
    () => undefined,
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function accept(value: string) {
    setBusy(true);
    setError(null);
    try {
      const tripId = await acceptInvitation(value);
      forgetInvitation();
      router.push(`/reisen/${tripId}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Einladung" />
      {token === null && (
        <EmptyState title="Kein Einladungslink">
          <p>Öffne den vollständigen Link, den du bekommen hast.</p>
        </EmptyState>
      )}
      {token && (
        <div className="flex flex-col items-start gap-3">
          <p>Du wurdest zu einer Reise eingeladen.</p>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <Button onClick={() => accept(token)} disabled={busy}>
            Einladung annehmen
          </Button>
          <Link href="/reisen" onClick={forgetInvitation} className="underline">
            Nicht annehmen
          </Link>
        </div>
      )}
    </>
  );
}

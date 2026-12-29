"use client";

import Link from "next/link";
import { useOnline, useSyncStatus } from "./use-sync-status";

/** Zeigt nur an, was Aufmerksamkeit braucht. Alles Weitere steht unter /abgleich. */
export function SyncBanner() {
  const online = useOnline();
  const { pending, problems, error } = useSyncStatus();
  const waiting =
    pending === 1
      ? "1 Änderung wartet auf die Übertragung."
      : `${pending} Änderungen warten auf die Übertragung.`;

  let text: string | null = null;
  if (problems) {
    text = `${problems === 1 ? "1 Änderung braucht" : `${problems} Änderungen brauchen`} deine Entscheidung.`;
  } else if (!online) {
    text = `Keine Verbindung. Du siehst den Stand auf diesem Gerät. ${pending ? waiting : ""}`;
  } else if (pending) {
    text = waiting;
  } else if (error) {
    text = `Abgleich nicht möglich: ${error}`;
  }
  if (!text) return null;

  return (
    <p
      role="status"
      className="rounded-lg border-l-4 border-signal bg-card p-3 text-sm"
    >
      {text}{" "}
      <Link href="/abgleich" className="font-medium underline">
        Zum Abgleich
      </Link>
    </p>
  );
}

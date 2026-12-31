"use client";

import { useSyncExternalStore } from "react";
import { ConfirmButton } from "@/components/form-dialog";
import { useQuery } from "@/lib/use-query";
import { listConnections, removeConnection } from "@/services/data/oauth";

const never = () => () => {};

/** Connector-Adresse und verbundene Apps in den Einstellungen. */
export function Connections() {
  const address = useSyncExternalStore(
    never,
    () => `${window.location.origin}/api/mcp`,
    () => "",
  );
  const connections = useQuery("connections", listConnections);

  return (
    <section className="flex max-w-sm flex-col gap-3">
      <h2>Claude</h2>
      <p className="text-sm text-muted-foreground">
        Füge in Claude unter „Connectors“ einen eigenen Connector mit dieser
        Adresse hinzu und melde dich mit deinem App-Konto an.
      </p>
      <p className="rounded-lg border bg-card p-3 text-sm break-all select-all">
        {address}
      </p>
      {connections.error && (
        <p className="text-sm text-muted-foreground">
          Verbindungen lassen sich gerade nicht anzeigen.
        </p>
      )}
      <ul className="divide-y">
        {connections.data?.map((c) => (
          <li key={c.clientId} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1 break-words">{c.name}</span>
            <ConfirmButton
              trigger="Trennen"
              triggerProps={{ variant: "outline" }}
              title={`${c.name} trennen?`}
              description="Danach ist eine neue Anmeldung nötig. Ein laufender Zugriff endet spätestens nach einer Stunde."
              confirmLabel="Trennen"
              onConfirm={async () => {
                await removeConnection(c.clientId);
                connections.reload();
              }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

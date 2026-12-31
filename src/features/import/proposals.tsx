"use client";

import { useState } from "react";
import { ConfirmButton } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { useQuery } from "@/lib/use-query";
import {
  closeProposal,
  listProposals,
  rejectProposal,
} from "@/services/data/proposals";
import { PlanImport } from "./plan-import";

/**
 * Was Claude vorschlägt. Ohne Netz oder ohne Vorschläge erscheint nichts. Mit
 * `tripId` nur die Vorschläge zu dieser Reise.
 */
export function Proposals({ tripId }: { tripId?: string }) {
  const proposals = useQuery(`proposals:${tripId ?? ""}`, () =>
    listProposals(tripId),
  );
  const [open, setOpen] = useState<string | null>(null);

  if (!proposals.data?.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2>Vorschläge von Claude</h2>
      <ul className="divide-y rounded-xl border bg-card">
        {proposals.data.map((p) => (
          <li key={p.id} className="flex flex-col gap-2 p-4">
            <p className="font-medium break-words">
              {p.tripName}
              {!p.tripId && " (neue Reise)"}
            </p>
            <p className="break-words whitespace-pre-line">{p.summary}</p>
            {open === p.id ? (
              <PlanImport
                tripId={p.tripId ?? undefined}
                proposal={p}
                onSaved={async () => {
                  await closeProposal(p.id);
                  proposals.reload();
                }}
                onClose={() => setOpen(null)}
              />
            ) : (
              <div className="flex gap-2">
                <Button onClick={() => setOpen(p.id)}>Ansehen</Button>
                <ConfirmButton
                  trigger="Verwerfen"
                  triggerProps={{ variant: "ghost" }}
                  title="Vorschlag verwerfen?"
                  description="An deinen Reisen ändert sich nichts."
                  confirmLabel="Verwerfen"
                  onConfirm={async () => {
                    await rejectProposal(p.id);
                    proposals.reload();
                  }}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

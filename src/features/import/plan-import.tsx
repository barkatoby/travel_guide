"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Checkbox, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PLAN_MAX_BYTES } from "@/domain/plan-file";
import { preselected, type PlanItem } from "@/domain/plan-import";
import { requestImport } from "@/services/import/client";
import { RequestError } from "@/services/routing/client";

interface Preview {
  startDate: string | null;
  items: PlanItem[];
  problems: string[];
}

function Item({
  item,
  checked,
  onChange,
}: {
  item: PlanItem;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <li className="py-2">
      <Checkbox
        label={item.completed ? `${item.label} (abgeschlossen)` : item.label}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {item.before !== null && (
        <p className="text-sm break-words whitespace-pre-line text-muted-foreground">
          Vorher: {item.before}
        </p>
      )}
      <p className="text-sm break-words whitespace-pre-line">
        {item.before !== null && "Nachher: "}
        {item.after}
      </p>
    </li>
  );
}

/** Ein Vorschlag von Claude; er ersetzt die Dateiauswahl. */
export interface ProposedPlan {
  id: string;
  content: string;
  startDate: string;
}

/** Reiseplan aus Claude übernehmen: in eine neue Reise oder in diese. */
export function PlanImport({
  tripId,
  proposal,
  onSaved,
  onClose,
}: {
  tripId?: string;
  proposal?: ProposedPlan;
  onSaved?: () => Promise<void>;
  onClose?: () => void;
}) {
  const router = useRouter();
  const [file, setFile] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [newTripId, setNewTripId] = useState("");
  const [date, setDate] = useState("");

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  async function load(content: string, startDate?: string) {
    const answer = await requestImport({ file: content, tripId, startDate });
    if (answer.kind !== "preview") return;
    setPreview(answer);
    setDate(answer.startDate ?? "");
    setChosen(answer.items.filter(preselected).map((i) => i.key));
  }

  function close() {
    setFile(null);
    setPreview(null);
    setError(null);
  }

  // Je Vorschlag einmal laden. Seine Kennung ist auch die der neuen Reise, so
  // entsteht sie bei einem zweiten Versuch nicht doppelt.
  const loaded = useRef(false);
  useEffect(() => {
    if (!proposal || loaded.current) return;
    loaded.current = true;
    queueMicrotask(() => {
      setFile(proposal.content);
      setNewTripId(proposal.id);
      run(() => load(proposal.content, proposal.startDate));
    });
  });

  async function read(selected: File) {
    close();
    await run(async () => {
      if (selected.size > PLAN_MAX_BYTES) {
        throw new Error("Die Datei ist größer als 1 MB.");
      }
      const content = await selected.text();
      setFile(content);
      setNewTripId(crypto.randomUUID());
      await load(content);
    });
  }

  const confirm = () =>
    run(async () => {
      const approved = Object.fromEntries(
        preview!.items
          .filter((i) => chosen.includes(i.key))
          .map((i) => [i.key, i.stamp]),
      );
      try {
        const answer = await requestImport({
          file: file!,
          tripId,
          startDate: preview!.startDate!,
          newTripId,
          approved,
        });
        if (answer.kind !== "saved") return;
        await onSaved?.();
        close();
        router.push(`/reisen/${answer.tripId}/planung`);
      } catch (e) {
        // Bei geändertem Stand zeigt eine neue Vorschau, was jetzt gilt.
        // Sonst bleibt die Auswahl stehen.
        if (e instanceof RequestError && e.status === 409) {
          await load(file!, preview!.startDate!);
        }
        throw e;
      }
    });

  const list = (title: string, items: PlanItem[]) =>
    items.length > 0 && (
      <section>
        <h3 className="font-medium">{title}</h3>
        <ul aria-label={title} className="divide-y">
          {items.map((item) => (
            <Item
              key={item.key}
              item={item}
              checked={chosen.includes(item.key)}
              onChange={(checked) =>
                setChosen((old) =>
                  checked
                    ? [...old, item.key]
                    : old.filter((key) => key !== item.key),
                )
              }
            />
          ))}
        </ul>
      </section>
    );

  return (
    <section className="flex flex-col gap-3">
      {!proposal && (
        <Field
          label={tripId ? "Plan importieren" : "Reise importieren"}
          className="max-w-72"
        >
          <Input
            type="file"
            accept=".json,application/json"
            disabled={busy}
            onChange={(event) => {
              const selected = event.target.files?.[0];
              // Dieselbe Datei soll sich erneut wählen lassen.
              event.target.value = "";
              if (selected) read(selected);
            }}
          />
        </Field>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {proposal && !preview && (
        <Button variant="ghost" className="self-start" onClick={onClose}>
          Schließen
        </Button>
      )}
      {preview && (
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-3">
          {/* Erst auf Knopfdruck: Beim Tippen ist das Jahr halb fertig. */}
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Erster Tag der Datei" className="max-w-52">
              <Input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </Field>
            {date !== (preview.startDate ?? "") && (
              <Button
                variant="outline"
                disabled={busy || !(date >= "1900" && date < "2200")}
                onClick={() => run(() => load(file!, date))}
              >
                Vorschau zeigen
              </Button>
            )}
          </div>
          {preview.startDate === null && (
            <p>Wähle das Datum, dann erscheint die Vorschau.</p>
          )}
          {preview.startDate !== null && preview.items.length === 0 && (
            <p>
              {proposal
                ? "Alles aus diesem Vorschlag steht schon in der Reise."
                : "Die Datei enthält nichts Neues."}
            </p>
          )}
          {proposal &&
            preview.startDate !== null &&
            preview.items.length === 0 && (
              <Button
                variant="outline"
                className="self-start"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await onSaved?.();
                    close();
                  })
                }
              >
                Als erledigt ablegen
              </Button>
            )}
          {list(
            "Neu",
            preview.items.filter((i) => i.kind === "new"),
          )}
          {list(
            "Änderungen",
            preview.items.filter((i) => i.kind === "change"),
          )}
          {preview.items.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Ein abgewählter neuer Ort entfällt auch in den Tagen. Routen
              rechnet die App ohne Fahrzeugmaße, bis in der Reise ein Fahrzeug
              gewählt ist.
            </p>
          )}
          {preview.problems.length > 0 && (
            <ul className="text-sm">
              {preview.problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <Button
              disabled={
                busy ||
                chosen.length === 0 ||
                date !== (preview.startDate ?? "")
              }
              onClick={confirm}
            >
              Übernehmen
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                close();
                onClose?.();
              }}
            >
              Abbrechen
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

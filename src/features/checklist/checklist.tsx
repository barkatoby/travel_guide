"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { Checkbox, Field } from "@/components/field";
import { ErrorState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  doneCount,
  groupByCategory,
  type ChecklistKind,
} from "@/domain/checklist";
import { canOnTrip } from "@/domain/trip-permissions";
import { useQuery } from "@/lib/use-query";
import {
  addChecklistItem,
  deleteChecklistItem,
  listChecklist,
  setChecklistDone,
} from "@/services/data/checklist";
import type { TripWithRole } from "@/services/data/trips";

const TEXT = {
  packing: {
    heading: "Packliste",
    done: "gepackt",
    empty: "Die Packliste ist noch leer.",
    field: "Gegenstand",
  },
  todo: {
    heading: "Offene Punkte",
    done: "erledigt",
    empty: "Keine offenen Punkte.",
    field: "Punkt",
  },
} as const;

export function Checklist({
  trip,
  kind,
}: {
  trip: TripWithRole;
  kind: ChecklistKind;
}) {
  const data = useQuery(`checklist:${trip.id}:${kind}`, () =>
    listChecklist(trip.id, kind),
  );
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (data.error) {
    return <ErrorState error={data.error} onRetry={data.reload} />;
  }
  if (!data.data) return <Loading />;
  const items = data.data;
  const text = TEXT[kind];
  const editable = canOnTrip(trip.role, "trip:edit-content");
  const groups = groupByCategory(items);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      data.reload();
    } catch (cause) {
      setError((cause as Error).message);
    }
  };

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2>{text.heading}</h2>
        {items.length > 0 && (
          <p role="status" className="text-muted-foreground">
            {doneCount(items)} von {items.length} {text.done}
          </p>
        )}
      </div>
      {editable && (
        <form
          className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[2fr_1fr_auto] sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            const name = title.trim();
            if (!name) return;
            void run(async () => {
              await addChecklistItem(
                trip.id,
                kind,
                name,
                category.trim() || null,
              );
              setTitle("");
            });
          }}
        >
          <Field label={text.field}>
            <Input
              value={title}
              maxLength={300}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field label="Gruppe (optional)">
            <Input
              value={category}
              maxLength={100}
              list="checklist-categories"
              onChange={(e) => setCategory(e.target.value)}
            />
          </Field>
          <Button type="submit">Hinzufügen</Button>
          <datalist id="checklist-categories">
            {groups.map(([name]) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </form>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {items.length === 0 && (
        <p className="text-muted-foreground">{text.empty}</p>
      )}
      {groups.map(([name, entries]) => (
        <div key={name} className="rounded-xl border bg-card p-4">
          <h3>{name}</h3>
          <ul aria-label={name}>
            {entries.map((item) => (
              <li key={item.id} className="flex items-center gap-2">
                <div className="min-w-0 flex-1 break-words">
                  <Checkbox
                    // Der Haken steht sofort; ein neuer Stand setzt ihn neu.
                    key={String(item.done)}
                    label={item.title}
                    defaultChecked={item.done}
                    disabled={!editable}
                    onChange={(e) => {
                      const done = e.target.checked;
                      void run(() => setChecklistDone(item.id, done));
                    }}
                  />
                </div>
                {editable && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${item.title} löschen`}
                    onClick={() => void run(() => deleteChecklistItem(item.id))}
                  >
                    <X aria-hidden />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

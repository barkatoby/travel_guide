"use client";

import { useState } from "react";
import { Checkbox, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseResearchFile, type Rejected } from "@/domain/research-file";
import { useUser } from "@/features/auth/session";
import { listPlaces, listSources, type Category } from "@/services/data/places";
import type { Place } from "@/services/data/places";
import {
  applyImport,
  exportRequest,
  planImport,
  type ImportItem,
} from "@/services/data/research-import";

interface Preview {
  items: ImportItem[];
  problems: Rejected[];
}

function download(name: string, content: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** Orte für die Recherche ausgeben und deren Ergebnis übernehmen. */
export function ResearchTransfer({
  tripId,
  places,
  categories,
  canEdit,
  onImported,
}: {
  tripId: string;
  /** Orte der Reise. */
  places: Place[];
  categories: Category[];
  canEdit: boolean;
  onImported: () => void;
}) {
  const user = useUser();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [left, setLeft] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // null: keine Auswahl offen. Vorgemerkte Orte sind angehakt.
  const [selected, setSelected] = useState<string[] | null>(null);
  const saved = () =>
    places
      .filter((p) =>
        p.trips.some(
          (t) => t.tripId === tripId && t.planningStatus === "saved",
        ),
      )
      .map((p) => p.id);
  const chosen = preview?.items.filter((i) => !left.includes(i.key)) ?? [];

  async function read(file: File) {
    setError(null);
    setPreview(null);
    setLeft([]);
    try {
      // Vor dem Lesen, damit eine falsch gewählte große Datei nicht hängt.
      if (file.size > 1_000_000) {
        throw new Error("Die Datei ist größer als 1 MB.");
      }
      const { entries, invalid } = parseResearchFile(await file.text());
      const all = await listPlaces(user.id);
      const sources = (
        await Promise.all(all.map((p) => listSources(p.id)))
      ).flat();
      const { items, skipped } = planImport(
        entries,
        all,
        sources,
        tripId,
        user.id,
        categories,
      );
      // Änderungen an Vorhandenem brauchen eine eigene Zustimmung.
      setLeft(items.filter((i) => i.kind === "update").map((i) => i.key));
      setPreview({ items, problems: [...invalid, ...skipped] });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function confirm() {
    setBusy(true);
    try {
      await applyImport(chosen);
      setPreview(null);
      onImported();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <Button
          variant="outline"
          disabled={places.length === 0}
          aria-expanded={selected !== null}
          onClick={() => setSelected(selected ? null : saved())}
        >
          Für Recherche exportieren
        </Button>
        {canEdit && (
          <Field label="Recherche importieren" className="max-w-72">
            <Input
              type="file"
              accept=".json,application/json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                // Dieselbe Datei soll sich erneut wählen lassen.
                event.target.value = "";
                if (file) read(file);
              }}
            />
          </Field>
        )}
      </div>
      {selected && (
        <fieldset className="flex flex-col gap-2 rounded-xl border bg-card p-3">
          <legend className="text-sm font-medium">
            Diese Orte kommen mit Name und Lage in die Datei
          </legend>
          {places.map((place) => (
            <Checkbox
              key={place.id}
              label={place.name}
              checked={selected.includes(place.id)}
              onChange={(e) =>
                setSelected(
                  e.target.checked
                    ? [...selected, place.id]
                    : selected.filter((id) => id !== place.id),
                )
              }
            />
          ))}
          <div>
            <Button
              disabled={selected.length === 0}
              onClick={() => {
                download(
                  "recherche-anfrage.json",
                  exportRequest(
                    places.filter((p) => selected.includes(p.id)),
                    categories,
                  ),
                );
                setSelected(null);
              }}
            >
              Datei laden
            </Button>
          </div>
        </fieldset>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {preview && (
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-3">
          {preview.items.length === 0 && (
            <p>Die Datei enthält nichts, was sich übernehmen lässt.</p>
          )}
          <ul aria-label="Vorschau" className="divide-y">
            {preview.items.map((item) => (
              <li key={item.key} className="py-2">
                <Checkbox
                  label={`${item.name} (${item.kind === "new" ? "Neu" : "Geändert"})`}
                  checked={!left.includes(item.key)}
                  onChange={(e) =>
                    setLeft((old) =>
                      e.target.checked
                        ? old.filter((key) => key !== item.key)
                        : [...old, item.key],
                    )
                  }
                />
                <p className="text-sm whitespace-pre-line">{item.summary}</p>
                <p className="text-sm break-all text-muted-foreground">
                  Quellen: {item.sources.join(", ")}
                </p>
              </li>
            ))}
          </ul>
          {preview.problems.length > 0 && (
            <div className="text-sm">
              <p className="font-medium">Nicht übernommen:</p>
              <ul>
                {preview.problems.map((p, i) => (
                  <li key={i}>
                    {p.name}: {p.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex gap-2">
            <Button disabled={busy || chosen.length === 0} onClick={confirm}>
              {chosen.length} {chosen.length === 1 ? "Ort" : "Orte"} übernehmen
            </Button>
            <Button variant="ghost" onClick={() => setPreview(null)}>
              Abbrechen
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

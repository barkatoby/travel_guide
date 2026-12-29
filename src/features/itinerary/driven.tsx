"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useState } from "react";
import { Checkbox, Select } from "@/components/field";
import { ConfirmButton } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { DrivenDay } from "@/domain/driven";
import { formatDistance } from "@/domain/geo";
import { formatDuration } from "@/domain/gpx";
import type { DayDistance } from "@/domain/routing";
import { moveItem } from "@/domain/trips";
import { useUser } from "@/features/auth/session";
import { AddressSearch } from "@/features/places/address-search";
import { deleteDriven, saveDriven, type Visit } from "@/services/data/driven";
import { routeProblem } from "@/services/data/route-calculation";

interface Props {
  tripId: string;
  dayId: string;
  label: string;
  planned: DayDistance | undefined;
  driven: DrivenDay | undefined;
  /** Vorschlag zum Abhaken, solange der Tag nicht erfasst ist. */
  suggestion: string[];
  places: { placeId: string; name: string }[];
  canEdit: boolean;
  reload: () => void;
}

/** Gefahrene Strecke eines Tages im Vergleich zum Plan. */
export function DrivenSummary(props: Props) {
  const { tripId, dayId, label, planned, driven, places, canEdit } = props;
  const name = (id: string) =>
    places.find((p) => p.placeId === id)?.name ?? "Entfernter Ort";
  const problem = driven && !driven.road ? routeProblem(driven.key) : null;
  const difference =
    driven?.road && planned?.road ? driven.meters - planned.meters : null;

  return (
    <div className="mt-3 flex flex-col gap-1 text-sm">
      {driven && (
        <section
          aria-label={`Gefahren ${label}`}
          className="flex flex-col gap-1 rounded-lg border p-3"
        >
          <p className="font-medium">
            Gefahren: {formatDistance(driven.meters)}
            {driven.meters > 0 && !driven.road && " Luftlinie"}
            {driven.durationS !== null &&
              ` · ca. ${formatDuration(driven.durationS)}`}
          </p>
          {planned && planned.meters > 0 && (
            <p>
              Geplant: {formatDistance(planned.meters)}
              {!planned.road && " Luftlinie"}
              {difference !== null &&
                Math.abs(difference) >= 1000 &&
                ` (${difference > 0 ? "+" : "−"}${formatDistance(Math.abs(difference))} gefahren)`}
            </p>
          )}
          <p className="text-muted-foreground">
            {driven.visited.length
              ? driven.visited.map(name).join(" → ")
              : "Keine Orte besucht"}
          </p>
          {driven.skipped.length > 0 && (
            <p>Ausgelassen: {driven.skipped.map(name).join(", ")}</p>
          )}
          {driven.added.length > 0 && (
            <p>Zusätzlich: {driven.added.map(name).join(", ")}</p>
          )}
          {problem && <p className="text-destructive">{problem}</p>}
        </section>
      )}
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <Record {...props} />
          {driven && (
            <ConfirmButton
              trigger="Aufzeichnung löschen"
              triggerLabel={`Aufzeichnung löschen, ${label}`}
              triggerProps={{ variant: "ghost" }}
              title={`Gefahrenes von ${label} löschen?`}
              description="Der Plan bleibt. Besuchte Orte behalten ihren Status."
              confirmLabel="Löschen"
              onConfirm={async () => {
                await deleteDriven(tripId, dayId);
                props.reload();
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

interface Entry {
  key: string;
  visit: Visit;
  checked: boolean;
}

function Record({
  tripId,
  dayId,
  label,
  driven,
  suggestion,
  places,
  reload,
}: Props) {
  const user = useUser();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const entry = (visit: Visit, checked = true): Entry => ({
    key: crypto.randomUUID(),
    visit,
    checked,
  });
  function open(next: boolean) {
    setError(null);
    if (!next) return setEntries(null);
    // Erfasstes zuerst; Geplantes, das fehlt, steht ohne Haken darunter.
    setEntries(
      driven
        ? [
            ...driven.visited.map((id) => entry(id)),
            ...driven.skipped.map((id) => entry(id, false)),
          ]
        : suggestion.map((id) => entry(id)),
    );
  }
  const nameOf = (visit: Visit) =>
    typeof visit === "string"
      ? (places.find((p) => p.placeId === visit)?.name ?? "Entfernter Ort")
      : visit.name;
  const add = (visit: Visit) => setEntries((list) => [...list!, entry(visit)]);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await saveDriven(
        user.id,
        tripId,
        dayId,
        entries!.filter((e) => e.checked).map((e) => e.visit),
      );
      setEntries(null);
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={entries !== null} onOpenChange={open}>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            aria-label={`${driven ? "Gefahrenes ändern" : "Gefahren erfassen"}, ${label}`}
          />
        }
      >
        {driven ? "Gefahrenes ändern" : "Gefahren erfassen"}
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Wo wart ihr an {label}?</DialogTitle>
        <DialogDescription>
          Haken weg bei allem, was ausfiel. Der oberste Ort ist der Start.
        </DialogDescription>
        <ol className="flex flex-col">
          {entries?.map((item, index) => (
            <li key={item.key} className="flex items-center justify-between">
              <Checkbox
                label={nameOf(item.visit)}
                checked={item.checked}
                onChange={() =>
                  setEntries(
                    entries.map((e) =>
                      e === item ? { ...e, checked: !e.checked } : e,
                    ),
                  )
                }
              />
              <span className="flex">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${nameOf(item.visit)} früher besucht`}
                  disabled={index === 0}
                  onClick={() => setEntries(moveItem(entries, index, -1))}
                >
                  <ArrowUp aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${nameOf(item.visit)} später besucht`}
                  disabled={index === entries.length - 1}
                  onClick={() => setEntries(moveItem(entries, index, 1))}
                >
                  <ArrowDown aria-hidden />
                </Button>
              </span>
            </li>
          ))}
        </ol>
        {places.length > 0 && (
          <Select
            aria-label="Weiteren Ort der Reise ergänzen"
            value=""
            onChange={(event) => add(event.target.value)}
          >
            <option value="">Weiteren Ort der Reise ergänzen …</option>
            {places.map((p) => (
              <option key={p.placeId} value={p.placeId}>
                {p.name}
              </option>
            ))}
          </Select>
        )}
        <AddressSearch onPick={add} />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button disabled={busy} onClick={save}>
          {busy ? "Bitte warten …" : "Gefahrenes speichern"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

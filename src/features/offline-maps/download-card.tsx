"use client";

import { useEffect, useState } from "react";
import { Checkbox } from "@/components/field";
import { Button } from "@/components/ui/button";
import {
  dismissError,
  formatSize,
  startDownload,
  useDownload,
} from "./manager";
import { prepare, type Prepared, type Request } from "./requests";

interface Props {
  request: Request;
  /** Schließen, mit „Später“ oder nach dem Start. */
  onClose: () => void;
  /** Schon berechnet, etwa von der Rückfrage beim Öffnen. */
  initial?: Prepared;
  title?: string;
  closeLabel?: string;
}

/** Zeigt die Größe und lädt erst nach Bestätigung. */
export function DownloadCard({
  request,
  onClose,
  initial,
  title,
  closeLabel = "Abbrechen",
}: Props) {
  const [prepared, setPrepared] = useState<Prepared | null>(initial ?? null);
  const [skipped, setSkipped] = useState<string[] | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(!initial);
  const { running } = useDownload();

  const key = JSON.stringify(request);
  useEffect(() => {
    if (initial && skipped === undefined) return;
    let current = true;
    prepare(request, skipped).then(
      (result) => {
        if (!current) return;
        setPrepared(result);
        setError(null);
        setBusy(false);
      },
      (e: Error) => {
        if (!current) return;
        setError(e.message);
        setBusy(false);
      },
    );
    return () => {
      current = false;
    };
    // `request` entsteht bei jedem Rendern neu; maßgeblich ist sein Inhalt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, skipped]);

  const off = skipped ?? prepared?.map.skipped ?? [];
  const bytes = prepared?.plan.bytes ?? 0;

  return (
    <section
      aria-label="Karte laden"
      className="flex flex-col items-start gap-2 rounded-xl border border-l-4 border-l-signal bg-card p-4 text-sm"
    >
      {title && <p className="font-medium">{title}</p>}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {!error && (busy || !prepared) && (
        <p role="status">Größe wird berechnet …</p>
      )}
      {!busy && prepared && !error && (
        <p role="status">
          {bytes
            ? `${formatSize(bytes)} laden? Am besten im WLAN. Die App muss dabei geöffnet bleiben.`
            : "Alles Nötige ist schon auf dem Gerät."}
        </p>
      )}
      {prepared?.jumps.map((jump) => (
        <Checkbox
          key={jump.key}
          label={jump.label}
          checked={!off.includes(jump.key)}
          onChange={() => {
            setError(null);
            setBusy(true);
            setSkipped(
              off.includes(jump.key)
                ? off.filter((k) => k !== jump.key)
                : [...off, jump.key],
            );
          }}
        />
      ))}
      <div className="flex flex-wrap gap-2">
        {prepared && !error && (
          <Button
            disabled={busy || !!running}
            onClick={() => {
              startDownload(prepared.map, prepared.plan);
              onClose();
            }}
          >
            {bytes ? "Laden" : "Speichern"}
          </Button>
        )}
        <Button variant="outline" onClick={onClose}>
          {closeLabel}
        </Button>
      </div>
    </section>
  );
}

export function DownloadProgress({ onCancel }: { onCancel: () => void }) {
  const { running, error } = useDownload();
  if (error) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border-l-4 border-signal bg-card p-3 text-sm">
        <p role="alert">{error}</p>
        <Button variant="outline" onClick={dismissError}>
          Schließen
        </Button>
      </div>
    );
  }
  if (!running) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border-l-4 border-signal bg-card p-3 text-sm">
      <p role="status">
        {running.name}: {formatSize(running.done)} von{" "}
        {formatSize(running.total)} geladen
      </p>
      <progress
        aria-label="Fortschritt"
        value={running.done}
        max={running.total || 1}
      />
      <Button variant="outline" onClick={onCancel}>
        Laden abbrechen
      </Button>
    </div>
  );
}

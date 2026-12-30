"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  clearErrorLog,
  formatErrorLog,
  readErrorLog,
} from "@/services/error-log";

export function ErrorLogSection() {
  const [text, setText] = useState<string>();

  return (
    <section className="flex max-w-xl flex-col items-start gap-2">
      <h2>Fehlerprotokoll</h2>
      <p className="text-sm text-muted-foreground">
        Die letzten Fehler auf diesem Gerät. Nichts davon wird automatisch
        gesendet.
      </p>
      {text === undefined ? (
        <Button
          variant="outline"
          onClick={() => setText(formatErrorLog(readErrorLog()))}
        >
          Protokoll anzeigen
        </Button>
      ) : text === "" ? (
        <p role="status">Keine Fehler festgehalten.</p>
      ) : (
        <>
          <Textarea
            readOnly
            value={text}
            aria-label="Protokoll"
            className="h-48 w-full font-mono text-xs"
          />
          <Button
            variant="outline"
            onClick={() => {
              clearErrorLog();
              setText("");
            }}
          >
            Protokoll leeren
          </Button>
        </>
      )}
    </section>
  );
}

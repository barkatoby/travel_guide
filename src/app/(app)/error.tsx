"use client"; // Fehlergrenzen müssen Client Components sein.

import { useEffect } from "react";
import { ErrorState } from "@/components/states";
import { recordError } from "@/services/error-log";

/** Fängt unerwartete Fehler einer Ansicht; die Navigation bleibt nutzbar. */
export default function ViewError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
    recordError(error);
  }, [error]);
  return (
    <ErrorState
      error={new Error("Diese Ansicht konnte nicht angezeigt werden.")}
      onRetry={retry}
    />
  );
}

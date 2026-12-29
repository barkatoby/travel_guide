"use client"; // Fehlergrenzen müssen Client Components sein.

import { useEffect } from "react";
import { ErrorState } from "@/components/states";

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
  }, [error]);
  return (
    <ErrorState
      error={new Error("Diese Ansicht konnte nicht angezeigt werden.")}
      onRetry={retry}
    />
  );
}

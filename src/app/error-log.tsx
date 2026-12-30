"use client";

import { useEffect } from "react";
import { recordError } from "@/services/error-log";

/** Schreibt unbehandelte Fehler ins Protokoll dieses Geräts. */
export function ErrorLog() {
  useEffect(() => {
    const failed = (e: ErrorEvent) => recordError(e.error ?? e.message);
    const rejected = (e: PromiseRejectionEvent) => recordError(e.reason);
    window.addEventListener("error", failed);
    window.addEventListener("unhandledrejection", rejected);
    return () => {
      window.removeEventListener("error", failed);
      window.removeEventListener("unhandledrejection", rejected);
    };
  }, []);
  return null;
}

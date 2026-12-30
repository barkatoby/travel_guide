/**
 * Fehlerprotokoll dieses Geräts (Lastenheft 9). Es verlässt das Gerät nur,
 * wenn jemand es selbst kopiert und weitergibt.
 */
export interface LogEntry {
  at: string;
  page: string;
  message: string;
  stack?: string;
}

const KEY = "error-log";
const MAX_ENTRIES = 50;

/** Anfrage und Anker einer Adresse können Token enthalten. */
const withoutSecrets = (text: string) =>
  text.replace(/(https?:\/\/[^\s?#)]*)[?#][^\s):]*/g, "$1");

export function readErrorLog(): LogEntry[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as LogEntry[];
  } catch {
    return [];
  }
}

export function recordError(error: unknown) {
  const { message, stack } =
    error instanceof Error ? error : { message: String(error), stack: "" };
  const entry: LogEntry = {
    at: new Date().toISOString(),
    page: location.pathname,
    message: withoutSecrets(message).slice(0, 500),
    stack: stack ? withoutSecrets(stack).slice(0, 2000) : undefined,
  };
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify([entry, ...readErrorLog()].slice(0, MAX_ENTRIES)),
    );
  } catch {
    // Ein voller Speicher darf nicht den nächsten Fehler auslösen.
  }
}

export const clearErrorLog = () => localStorage.removeItem(KEY);

export const formatErrorLog = (entries: LogEntry[]) =>
  entries
    .map((e) =>
      [`${e.at} ${e.page}`, e.message, e.stack].filter(Boolean).join("\n"),
    )
    .join("\n\n");

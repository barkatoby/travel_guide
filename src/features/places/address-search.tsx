"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Field } from "@/components/field";
import { Input } from "@/components/ui/input";
import { formatCoordinates } from "@/domain/places";
import { requestAddresses } from "@/services/routing/client";
import type { AddressHit } from "@/services/routing/types";

const DELAY_MS = 400;

function subscribe(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

/** Füllt die Felder des umgebenden Formulars aus einem Treffer. */
function apply(form: HTMLFormElement, hit: AddressHit) {
  const field = (name: string) =>
    form.elements.namedItem(name) as HTMLInputElement | null;
  const set = (name: string, value: string) => {
    const input = field(name);
    if (input) input.value = value;
  };
  set("coordinates", formatCoordinates(hit.coordinates));
  set("address", hit.address);
  set("country_code", hit.countryCode);
  if (!field("name")?.value.trim()) set("name", hit.name);
}

/** Ohne `onPick` füllt ein Treffer die Felder des umgebenden Formulars. */
export function AddressSearch({
  onPick,
}: {
  onPick?: (hit: AddressHit) => void;
} = {}) {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  const [text, setText] = useState("");
  const [result, setResult] = useState<{
    text: string;
    hits: AddressHit[];
    error: string | null;
  } | null>(null);
  const [chosen, setChosen] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const query = text.trim();
  const active = online && query.length >= 3 && query !== chosen;

  useEffect(() => {
    if (!active) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      requestAddresses(query, abort.signal).then(
        (hits) => setResult({ text: query, hits, error: null }),
        (error: Error) =>
          !abort.signal.aborted &&
          setResult({ text: query, hits: [], error: error.message }),
      );
    }, DELAY_MS);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [active, query]);

  const shown = active && result?.text === query ? result : null;

  return (
    <div ref={root} className="flex flex-col gap-1.5">
      <Field
        label="Suchen"
        hint={
          online
            ? onPick
              ? "Name oder Adresse. Ein Treffer kommt in die Liste."
              : "Name oder Adresse. Ein Treffer füllt die Felder."
            : "Die Suche braucht eine Verbindung."
        }
      >
        <Input
          type="search"
          value={text}
          disabled={!online}
          autoComplete="off"
          onChange={(event) => setText(event.target.value)}
          // Die Eingabetaste soll nicht den Ort speichern.
          onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
        />
      </Field>
      {shown?.error && (
        <p role="alert" className="text-sm text-destructive">
          {shown.error}
        </p>
      )}
      {shown && !shown.error && shown.hits.length === 0 && (
        <p className="text-sm text-muted-foreground">Keine Treffer.</p>
      )}
      {shown && shown.hits.length > 0 && (
        <ul aria-label="Treffer" className="rounded-lg border">
          {shown.hits.map((hit, i) => (
            <li key={i} className="border-b last:border-b-0">
              <button
                type="button"
                className="block w-full px-3 py-2 text-left text-sm hover:bg-accent"
                onClick={() => {
                  if (onPick) {
                    onPick(hit);
                    setText("");
                  } else {
                    apply(root.current!.closest("form")!, hit);
                    setChosen(query);
                  }
                }}
              >
                <span className="block font-medium">{hit.name}</span>
                <span className="text-muted-foreground">{hit.address}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        <a href="https://www.geoapify.com/" className="underline">
          Powered by Geoapify
        </a>
        , ©{" "}
        <a href="https://www.openstreetmap.org/copyright" className="underline">
          OpenStreetMap
        </a>
      </p>
    </div>
  );
}

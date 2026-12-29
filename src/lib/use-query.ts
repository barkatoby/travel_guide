"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { onDataChanged } from "./data-events";

interface State<T> {
  key: string;
  data: T | undefined;
  error: Error | null;
}

/**
 * Lädt Daten im Browser. Beim erneuten Laden bleibt der alte Stand sichtbar,
 * bei einem anderen Schlüssel nicht.
 */
export function useQuery<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<State<T>>({
    key,
    data: undefined,
    error: null,
  });
  const [round, setRound] = useState(0);
  const loader = useRef(load);
  useEffect(() => {
    loader.current = load;
  });

  useEffect(() => {
    let current = true;
    loader.current().then(
      (data) => current && setState({ key, data, error: null }),
      (error: Error) =>
        current &&
        setState((old) => ({
          key,
          data: old.key === key ? old.data : undefined,
          error,
        })),
    );
    return () => {
      current = false;
    };
  }, [key, round]);

  const reload = useCallback(() => setRound((n) => n + 1), []);
  // Nach einem Abgleich oder einer Änderung neu lesen.
  useEffect(() => onDataChanged(reload), [reload]);
  const fresh = state.key === key;
  return {
    data: fresh ? state.data : undefined,
    error: fresh ? state.error : null,
    reload,
  };
}
